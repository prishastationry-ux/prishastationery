import { useState, useEffect, useRef } from 'react';
import { doc, setDoc, getDoc, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { idbSet, idbGet } from '../lib/idbStore';
import {
  syncProductImagesToCloud,
  syncStoreSettingsMediaToCloud,
  hydrateStoreSettingsMediaFromCloud,
  isValidImageStr
} from '../lib/productImageSync';

// Global Quota & Resource Exhaustion Backoff Tracker
const QUOTA_EXHAUSTED_KEY = 'prisha_firestore_quota_exhausted_until';
let quotaExhaustedUntil = 0;

if (typeof window !== 'undefined') {
  try {
    const saved = localStorage.getItem(QUOTA_EXHAUSTED_KEY);
    if (saved) {
      const until = parseInt(saved, 10);
      if (Date.now() < until) {
        quotaExhaustedUntil = until;
      }
    }
  } catch (e) {}
}

export function isQuotaExhausted(): boolean {
  if (Date.now() < quotaExhaustedUntil) return true;
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(QUOTA_EXHAUSTED_KEY);
      if (saved) {
        const until = parseInt(saved, 10);
        if (Date.now() < until) {
          quotaExhaustedUntil = until;
          return true;
        } else {
          localStorage.removeItem(QUOTA_EXHAUSTED_KEY);
        }
      }
    } catch (e) {}
  }
  return false;
}

export function handleQuotaError(err: any): void {
  const msg = err?.message || String(err);
  if (
    msg.includes('resource-exhausted') ||
    msg.includes('Quota limit') ||
    msg.includes('Quota exceeded') ||
    msg.includes('429')
  ) {
    // Back off cloud writes/reads for 24 hours when quota is exhausted
    quotaExhaustedUntil = Date.now() + 24 * 60 * 60 * 1000;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(QUOTA_EXHAUSTED_KEY, quotaExhaustedUntil.toString());
      } catch (e) {}
    }
  }
}

// Strictly strip large base64 data URIs from Firestore documents to prevent exceeding
// Firestore's hard 1,048,576 bytes (1 MB) document limit.
export function sanitizeForFirestore(val: any, stripDataUris = false): any {
  if (val === undefined) return null;
  if (typeof val === 'string') {
    if (val.startsWith('data:') && (stripDataUris ? val.length > 500 : val.length > 500000)) {
      return '';
    }
    return val;
  }
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.filter(item => item !== undefined).map(item => sanitizeForFirestore(item, stripDataUris));
  const result: Record<string, any> = {};
  for (const [k, v] of Object.entries(val)) {
    if (v !== undefined) {
      if (typeof v === 'string' && v.startsWith('data:') && (stripDataUris ? v.length > 500 : v.length > 500000)) {
        result[k] = '';
      } else {
        result[k] = sanitizeForFirestore(v, stripDataUris);
      }
    }
  }
  return result;
}

// Compress large PDF / file attachment data URIs for LocalStorage while preserving product photos intact
function compressForStorage(val: any): any {
  if (!val) return val;
  if (typeof val === 'string') {
    if (val.startsWith('data:') && val.length > 300000 && (val.includes('application/pdf') || val.includes('octet-stream'))) {
      return val.slice(0, 50) + '...[IDB_STORED]';
    }
    return val;
  }
  if (Array.isArray(val)) return val.map(compressForStorage);
  if (typeof val === 'object') {
    const copy: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if ((k === 'fileDataUrl' || k === 'paymentScreenshot' || k === 'fileData') && typeof v === 'string' && v.startsWith('data:') && v.length > 300000) {
        copy[k] = v.slice(0, 50) + '...[IDB_STORED]';
        continue;
      }
      copy[k] = compressForStorage(v);
    }
    return copy;
  }
  return val;
}

// Dual storage: saves compressed data to LocalStorage + full high-capacity uncompressed data to IndexedDB
export function safeLocalStorageSet(key: string, value: any): void {
  // 1. Asynchronously persist full uncompressed data to IndexedDB (virtually unlimited capacity)
  if (typeof window !== 'undefined') {
    idbSet(key, value).catch(() => {});
  }

  // 2. Save compressed data to LocalStorage for instant synchronous reload
  try {
    const str = JSON.stringify(compressForStorage(value));
    localStorage.setItem(key, str);
  } catch (err: any) {
    if (err?.name === 'QuotaExceededError' || String(err).includes('quota')) {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && (k.endsWith('_backup') || k.includes('temp') || k.includes('preview'))) {
            localStorage.removeItem(k);
          }
        }
        const str = JSON.stringify(compressForStorage(value));
        localStorage.setItem(key, str);
      } catch (e) {}
    }
  }
}


export function getDeletedIds(localKey: string): Set<string> {
  try {
    const raw = localStorage.getItem(localKey + '_deleted_ids');
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr);
    }
  } catch (e) {}
  return new Set();
}

export function saveDeletedIds(localKey: string, input: Set<string> | string): void {
  try {
    const existing = getDeletedIds(localKey);
    if (typeof input === 'string') {
      existing.add(input);
    } else if (input && typeof input === 'object' && 'forEach' in input) {
      (input as Set<string>).forEach(id => existing.add(id));
    }
    localStorage.setItem(localKey + '_deleted_ids', JSON.stringify(Array.from(existing)));
  } catch (e) {}
}

const pendingWrites: Record<string, { data: any; deletedIds?: string[] }> = {};
const writeDebounceTimers: Record<string, any> = {};
const lastWrittenPayloads: Record<string, string> = {};

// Global tracker for currently active write operations to provide UI feedback
const activeWriteOperations: Record<string, boolean> = {};

export async function executeBatchedFirestoreWrites(onSyncStatusChange?: (docName: string, isWriting: boolean) => void): Promise<void> {
  if (isQuotaExhausted()) return;

  const docsToCommit = Object.entries(pendingWrites);
  if (docsToCommit.length === 0) return;

  for (const [docName] of docsToCommit) {
    if (writeDebounceTimers[docName]) {
      clearTimeout(writeDebounceTimers[docName]);
      delete writeDebounceTimers[docName];
    }
  }

  const validWrites: { docName: string; payload: any; deletedIds?: string[]; payloadStr: string }[] = [];
  for (const [docName, item] of docsToCommit) {
    delete pendingWrites[docName];
    try {
      let sanitized: any;

      if (docName === 'storeSettings' && item.data && typeof item.data === 'object') {
        // Keep core logos (leftLogoUrl, rightLogoUrl, bannerImageUrl, customQrUrl, signatureUrl) intact in Firestore!
        // Only offload heavy slide/poster arrays if total size exceeds 700KB.
        const preparedSettings = await syncStoreSettingsMediaToCloud(item.data);
        sanitized = sanitizeForFirestore(preparedSettings, false);
      } else {
        // For products & other docs, keep text/metadata lean (<1MB) and sync product images to sharded docs
        if ((docName === 'products' || docName === 'prof_products') && Array.isArray(item.data)) {
          syncProductImagesToCloud(item.data).catch(() => {});
        }
        sanitized = sanitizeForFirestore(compressForStorage(item.data), true);
      }

      let payloadStr = JSON.stringify(sanitized);

      // Strict Firestore 1MB (1,048,576 bytes) document size guard
      if (payloadStr.length > 800000) {
        console.warn(`[Firestore Safe Guard] Payload for ${docName} is ${payloadStr.length} bytes, pruning extra fields`);
        if (Array.isArray(sanitized)) {
          sanitized = sanitized.map((elem: any) => {
            if (typeof elem === 'object' && elem !== null) {
              const { galleryImages, details, extraFields, ...rest } = elem;
              return rest;
            }
            return elem;
          });
          payloadStr = JSON.stringify(sanitized);
        } else if (docName === 'storeSettings') {
          sanitized = sanitizeForFirestore(sanitized, true);
          payloadStr = JSON.stringify(sanitized);
        }
      }

      if (payloadStr.length > 950000) {
        console.warn(`[Firestore Safe Guard] Payload for ${docName} still exceeds 950KB (${payloadStr.length} bytes). Skipping Firestore doc write to avoid 1MB error.`);
        continue;
      }

      if (lastWrittenPayloads[docName] === payloadStr) continue;
      validWrites.push({ docName, payload: sanitized, deletedIds: item.deletedIds, payloadStr });
      
      // Start tracking write
      activeWriteOperations[docName] = true;
      if (onSyncStatusChange) onSyncStatusChange(docName, true);
    } catch (e) {}
  }

  if (validWrites.length === 0) return;

  try {
    if (validWrites.length === 1) {
      const { docName, payload, deletedIds, payloadStr } = validWrites[0];
      await setDoc(doc(db, "store_data", docName), { 
        data: payload, 
        deletedIds: deletedIds || [], 
        updatedAt: Date.now() 
      });
      lastWrittenPayloads[docName] = payloadStr;
    } else {
      const batch = writeBatch(db);
      for (const { docName, payload, deletedIds } of validWrites) {
        batch.set(doc(db, "store_data", docName), { 
          data: payload, 
          deletedIds: deletedIds || [], 
          updatedAt: Date.now() 
        });
      }
      await batch.commit();
      for (const { docName, payloadStr } of validWrites) {
        lastWrittenPayloads[docName] = payloadStr;
      }
    }
    console.log('✅ Firestore sync successful for:', validWrites.map(w => w.docName).join(', '));
  } catch (err: any) {
    handleQuotaError(err);
    console.warn('⚡ Firestore sync deferred (data safely persisted in local storage):', err?.message || err);
  } finally {
    for (const { docName } of validWrites) {
      delete activeWriteOperations[docName];
      if (onSyncStatusChange) onSyncStatusChange(docName, false);
    }
  }
}

export function registerPendingWrite(docName: string, data: any, localKey?: string, immediate = false, onSyncStatusChange?: (docName: string, isWriting: boolean) => void) {
  const deletedIds = localKey ? Array.from(getDeletedIds(localKey)) : [];
  pendingWrites[docName] = { data, deletedIds };
  if (writeDebounceTimers[docName]) {
    clearTimeout(writeDebounceTimers[docName]);
    delete writeDebounceTimers[docName];
  }
  
  if (immediate) {
    executeBatchedFirestoreWrites(onSyncStatusChange);
    return;
  }

  // Fast 2-second debounce for quick cloud synchronization
  const delay = 2000; 
  
  writeDebounceTimers[docName] = setTimeout(() => {
    delete writeDebounceTimers[docName];
    executeBatchedFirestoreWrites(onSyncStatusChange);
  }, delay);
}

if (typeof window !== 'undefined') {
  const flushAll = () => {
    executeBatchedFirestoreWrites();
  };
  window.addEventListener('beforeunload', flushAll);
  window.addEventListener('pagehide', flushAll);
}

export function forceCloudSyncAll(): void {
  if (typeof window !== 'undefined') {
    executeBatchedFirestoreWrites();
    window.dispatchEvent(new CustomEvent('prisha_force_cloud_sync'));
  }
}

export function clearAllDeletedIds(): void {
  if (typeof window !== 'undefined') {
    // Clear all local deleted IDs
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.endsWith('_deleted_ids')) {
        localStorage.removeItem(key);
      }
    }
    window.dispatchEvent(new CustomEvent('prisha_rescue_deleted_ids'));
    forceCloudSyncAll();
  }
}

export function useFirebaseSync<T>(docName: string, localKey: string, initialData: T) {
  const initialDataRef = useRef(initialData);
  initialDataRef.current = initialData;

  const isProducts = docName.includes('product') || docName === 'products';
  const isOrders = docName.includes('order');
  const isSettings = docName === 'storeSettings';

  // Track whether current state is ONLY an unedited initialData placeholder (e.g. fresh mobile device)
  const isUsingInitialFallbackRef = useRef<boolean>(false);

  const [data, setData] = useState<T>(() => {
    // 1. Check localStorage / backup first
    let saved = typeof window !== 'undefined' ? (localStorage.getItem(localKey) || localStorage.getItem(localKey + '_backup')) : null;
    let parsedSaved: any = null;
    if (saved) {
      try {
        parsedSaved = JSON.parse(saved);
      } catch (e) {}
    }

    // 2. For products, also check locked master list and pick the richer/newer valid copy
    if (isProducts && typeof window !== 'undefined') {
      try {
        const lockedRaw = localStorage.getItem('prisha_products_locked');
        if (lockedRaw) {
          const parsedLocked = JSON.parse(lockedRaw);
          if (Array.isArray(parsedLocked) && parsedLocked.length > 0) {
            const deletedIds = getDeletedIds(localKey);
            const filteredLocked = parsedLocked.filter((item: any) => item && (!item.id || !deletedIds.has(item.id)));
            if (!Array.isArray(parsedSaved) || filteredLocked.length > parsedSaved.length) {
              isUsingInitialFallbackRef.current = false;
              return filteredLocked as unknown as T;
            }
          }
        }
      } catch (e) {}
    }

    let initialVal = initialData;
    if (parsedSaved !== null && parsedSaved !== undefined) {
      const cleaned = filterMockData(parsedSaved, docName);
      if (Array.isArray(cleaned)) {
        const deletedIds = getDeletedIds(localKey);
        if (isOrders) {
          initialVal = cleaned.filter((item: any) => {
            if (!item) return false;
            if (item.id && deletedIds.has(item.id)) return false;
            if (item.invoiceNo && deletedIds.has(item.invoiceNo)) return false;
            return true;
          }) as unknown as T;
        } else if (isProducts) {
          initialVal = cleaned.filter((item: any) => item && (!item.id || !deletedIds.has(item.id))) as unknown as T;
        } else {
          initialVal = cleaned as unknown as T;
        }
        isUsingInitialFallbackRef.current = false;
      } else if (cleaned !== undefined && cleaned !== null) {
        initialVal = cleaned as T;
        isUsingInitialFallbackRef.current = false;
      }
    } else {
      isUsingInitialFallbackRef.current = true;
      if (Array.isArray(initialData)) {
        initialVal = initialData as unknown as T;
      }
    }
    return initialVal;
  });

  const [isSyncing, setIsSyncing] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<number>(Date.now());

  // Asynchronous IndexedDB Recovery on Mount (supports >5MB storage without browser limits)
  useEffect(() => {
    let isMounted = true;
    if (typeof window !== 'undefined') {
      idbGet<any>(localKey).then((idbVal) => {
        if (!isMounted || !idbVal) return;
        if (Array.isArray(idbVal)) {
          const deletedIds = getDeletedIds(localKey);
          const cleanedIdb = filterMockData(idbVal, docName).filter(
            (item: any) => item && (!item.id || !deletedIds.has(item.id))
          );
          if (cleanedIdb.length === 0) return;

          const wasFallback = isUsingInitialFallbackRef.current;
          isUsingInitialFallbackRef.current = false;

          setData((prev) => {
            if (Array.isArray(prev)) {
              // If prev was only initialData fallback, replace cleanly with IndexedDB saved list
              if (wasFallback) {
                safeLocalStorageSet(localKey, cleanedIdb);
                return cleanedIdb as unknown as T;
              }

              const prevIdMap = new Map();
              prev.forEach((p: any) => { if (p && p.id) prevIdMap.set(p.id, p); });

              let updated = false;
              const restored = cleanedIdb.map((idbItem: any) => {
                if (!idbItem || !idbItem.id) return idbItem;
                const currentItem = prevIdMap.get(idbItem.id);
                if (!currentItem) {
                  updated = true;
                  return idbItem;
                }

                const curImg = currentItem.imageUrl || '';
                const idbImg = idbItem.imageUrl || '';

                if ((curImg.includes('[IDB_STORED]') || !curImg) && idbImg && !idbImg.includes('[IDB_STORED]')) {
                  updated = true;
                  return {
                    ...currentItem,
                    imageUrl: idbImg,
                    galleryImages: (idbItem.galleryImages && idbItem.galleryImages.length > 0)
                      ? idbItem.galleryImages
                      : currentItem.galleryImages
                  };
                }
                return currentItem;
              });

              if (updated || cleanedIdb.length > prev.length) {
                console.log(`📦 Restored master photos from IndexedDB for ${localKey}`);
                safeLocalStorageSet(localKey, restored);
                if (isProducts) {
                  try {
                    localStorage.setItem('prisha_products_locked', JSON.stringify(compressForStorage(restored)));
                  } catch (e) {}
                }
                return restored as unknown as T;
              }
            }
            return prev;
          });
        } else if (isSettings && typeof idbVal === 'object' && idbVal !== null) {
          isUsingInitialFallbackRef.current = false;
          setData((prev: any) => {
            if (!prev || typeof prev !== 'object') return idbVal as T;
            const merged: any = { ...prev };
            const logoFields = ['leftLogoUrl', 'rightLogoUrl', 'bannerImageUrl', 'customQrUrl', 'signatureUrl'];
            let changed = false;

            if ((idbVal.updatedAt || 0) > (prev.updatedAt || 0)) {
              Object.assign(merged, idbVal);
              changed = true;
            }
            for (const f of logoFields) {
              if (!isValidImageStr(merged[f]) && isValidImageStr(idbVal[f])) {
                merged[f] = idbVal[f];
                changed = true;
              }
            }
            return changed ? (merged as T) : prev;
          });
        }
      }).catch(() => {});
    }
    return () => { isMounted = false; };
  }, [localKey, docName, isProducts, isSettings]);

  useEffect(() => {
    const docRef = doc(db, "store_data", docName);
    
    const syncDocFromCloud = async () => {
      if (isQuotaExhausted()) return;
      
      // If we are currently writing THIS document, don't fetch and overwrite
      if (activeWriteOperations[docName]) return;

      setIsSyncing(true);
      try {
        const snapshot = await getDoc(docRef);
        setLastSyncTime(Date.now());
        if (snapshot.exists()) {
          const snapData = snapshot.data();
          let rawData = snapData?.data;
          const cloudUpdatedAt = snapData?.updatedAt || 0;
          const cloudDeletedIds: string[] = Array.isArray(snapData?.deletedIds) ? snapData.deletedIds : [];

          if (cloudDeletedIds.length > 0) {
            saveDeletedIds(localKey, new Set(cloudDeletedIds));
          }

          if (isSettings && rawData && typeof rawData === 'object') {
            rawData = await hydrateStoreSettingsMediaFromCloud(rawData);
          }

          if (rawData !== undefined && rawData !== null) {
            const rawCleaned = filterMockData(rawData, docName);
            setData((prevData) => {
              if (Array.isArray(rawCleaned) && Array.isArray(prevData)) {
                const deletedIds = getDeletedIds(localKey);
                const filteredCloud = rawCleaned.filter((item: any) => {
                  if (!item) return false;
                  if (item.id && deletedIds.has(item.id)) return false;
                  if (isOrders && item.invoiceNo && deletedIds.has(item.invoiceNo)) return false;
                  return true;
                });
                const cleanedPrev = filterMockData(prevData, docName).filter((item: any) => {
                  if (!item) return false;
                  if (item.id && deletedIds.has(item.id)) return false;
                  if (isOrders && item.invoiceNo && deletedIds.has(item.invoiceNo)) return false;
                  return true;
                });

                // 1. ABSOLUTE PRODUCT SAFETY: Never wipe real products, but NEVER re-add deleted INITIAL_PRODUCTS on fresh mobile devices!
                if (isProducts) {
                  // If device only had initialData fallback and cloud has real products, adopt cloud cleanly!
                  if (isUsingInitialFallbackRef.current && filteredCloud.length > 0) {
                    isUsingInitialFallbackRef.current = false;
                    safeLocalStorageSet(localKey, filteredCloud);
                    safeLocalStorageSet(localKey + '_backup', filteredCloud);
                    try {
                      localStorage.setItem('prisha_products_locked', JSON.stringify(compressForStorage(filteredCloud)));
                    } catch (e) {}
                    idbSet(localKey, filteredCloud).catch(() => {});
                    return filteredCloud as unknown as T;
                  }

                  if (cleanedPrev.length > 0) {
                    const cloudIdMap = new Map();
                    filteredCloud.forEach((c: any) => { if (c && c.id) cloudIdMap.set(c.id, c); });

                    const localIdMap = new Map();
                    const mergedLocal = cleanedPrev.map((lp: any) => {
                      if (!lp || !lp.id) return lp;
                      localIdMap.set(lp.id, lp);
                      const cp = cloudIdMap.get(lp.id);
                      if (!cp) return lp;

                      // Preserve local image if valid; otherwise adopt cloud image if valid
                      const finalImg = isValidImageStr(lp.imageUrl)
                        ? lp.imageUrl
                        : (isValidImageStr(cp.imageUrl) ? cp.imageUrl : lp.imageUrl);
                      const finalGallery = (Array.isArray(lp.galleryImages) && lp.galleryImages.some(isValidImageStr))
                        ? lp.galleryImages
                        : ((Array.isArray(cp.galleryImages) && cp.galleryImages.some(isValidImageStr)) ? cp.galleryImages : lp.galleryImages);

                      return {
                        ...lp,
                        imageUrl: finalImg,
                        ...(finalGallery ? { galleryImages: finalGallery } : {})
                      };
                    });

                    // Add genuinely new items from cloud if they do not exist locally:
                    const missingFromLocal = filteredCloud.filter((c: any) => c && c.id && !localIdMap.has(c.id));
                    const safeResult = [...mergedLocal, ...missingFromLocal];

                    safeLocalStorageSet(localKey, safeResult);
                    safeLocalStorageSet(localKey + '_backup', safeResult);
                    idbSet(localKey, safeResult).catch(() => {});
                    return safeResult as unknown as T;
                  }

                  // If local was completely empty, accept cloud data:
                  isUsingInitialFallbackRef.current = false;
                  safeLocalStorageSet(localKey, filteredCloud);
                  safeLocalStorageSet(localKey + '_backup', filteredCloud);
                  idbSet(localKey, filteredCloud).catch(() => {});
                  return filteredCloud as unknown as T;
                }

                // 2. ORDER HANDLING: Respect deleted order IDs so deleted orders NEVER return
                if (isOrders) {
                  const cloudIds = new Set(filteredCloud.map((c: any) => c.id || c.invoiceNo));
                  const localUnsynced = cleanedPrev.filter((l: any) => l && !cloudIds.has(l.id || l.invoiceNo));
                  const merged = [...filteredCloud, ...localUnsynced];
                  safeLocalStorageSet(localKey, merged);
                  safeLocalStorageSet(localKey + '_backup', merged);
                  idbSet(localKey, merged).catch(() => {});
                  return merged as unknown as T;
                }

                // 3. OTHER COLLECTIONS: General safe merge
                const localMap = new Map();
                cleanedPrev.forEach((item: any) => {
                  if (item && item.id) localMap.set(item.id, item);
                });
                const cloudIds = new Set(filteredCloud.map((c: any) => c && c.id));
                const localUnsynced = cleanedPrev.filter((l: any) => l && l.id && !cloudIds.has(l.id));

                const merged = [
                  ...filteredCloud.map((c: any) => {
                    if (!c || !c.id) return c;
                    const local = localMap.get(c.id);
                    if (!local) return c;
                    const localTs = local.updatedAt || 0;
                    const cloudTs = c.updatedAt || cloudUpdatedAt || 0;
                    return localTs >= cloudTs ? local : c;
                  }),
                  ...localUnsynced
                ];

                if (cleanedPrev.length > merged.length) {
                  return cleanedPrev;
                }

                safeLocalStorageSet(localKey, merged);
                safeLocalStorageSet(localKey + '_backup', merged);
                idbSet(localKey, merged).catch(() => {});
                return merged as unknown as T;
              }
              
              // For non-array objects (like storeSettings): Protect logos & banners from accidental blank overwrites!
              if (typeof rawCleaned === 'object' && typeof prevData === 'object' && rawCleaned && prevData) {
                const localObj: any = prevData;
                const cloudObj: any = rawCleaned;
                const localTs = localObj.updatedAt || 0;
                const cloudTs = cloudObj.updatedAt || cloudUpdatedAt || 0;

                const base = (isUsingInitialFallbackRef.current || cloudTs >= localTs)
                  ? { ...localObj, ...cloudObj }
                  : { ...cloudObj, ...localObj };

                if (isSettings) {
                  const mediaFields = ['leftLogoUrl', 'rightLogoUrl', 'bannerImageUrl', 'customQrUrl', 'signatureUrl'];
                  for (const field of mediaFields) {
                    const localHas = isValidImageStr(localObj[field]);
                    const cloudHas = isValidImageStr(cloudObj[field]);
                    if (cloudHas && (!localHas || isUsingInitialFallbackRef.current || cloudTs >= localTs)) {
                      base[field] = cloudObj[field];
                    } else if (localHas && !cloudHas) {
                      // Never wipe a valid local logo with an empty string from cloud unless explicitly cleared later!
                      const clearedAt = Number(cloudObj.logosClearedAt) || 0;
                      if (clearedAt <= localTs) {
                        base[field] = localObj[field];
                      }
                    }
                  }
                }

                isUsingInitialFallbackRef.current = false;
                safeLocalStorageSet(localKey, base);
                safeLocalStorageSet(localKey + '_backup', base);
                idbSet(localKey, base).catch(() => {});
                return base as T;
              }

              isUsingInitialFallbackRef.current = false;
              safeLocalStorageSet(localKey, rawCleaned);
              safeLocalStorageSet(localKey + '_backup', rawCleaned);
              idbSet(localKey, rawCleaned).catch(() => {});
              return rawCleaned as T;
            });
          }
        }
      } catch (e) {
        handleQuotaError(e);
      } finally {
        setIsSyncing(false);
      }
    };

    syncDocFromCloud();

    const pollInterval = setInterval(syncDocFromCloud, 120 * 1000);
    const handleFocusOrVisible = () => syncDocFromCloud();
    window.addEventListener('focus', handleFocusOrVisible);
    window.addEventListener('prisha_force_cloud_sync', handleFocusOrVisible);
    
    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('focus', handleFocusOrVisible);
      window.removeEventListener('prisha_force_cloud_sync', handleFocusOrVisible);
    };
  }, [docName, localKey, isProducts, isOrders, isSettings]);

  const setSyncData = (value: T | ((val: T) => T)) => {
    isUsingInitialFallbackRef.current = false;
    setData((prev) => {
      const nextRaw = typeof value === 'function' ? (value as any)(prev) : value;
      const next = (isSettings && nextRaw && typeof nextRaw === 'object' && !Array.isArray(nextRaw))
        ? { ...nextRaw, updatedAt: Date.now() }
        : nextRaw;

      // Force persistence to localStorage immediately with backup and IndexedDB
      safeLocalStorageSet(localKey, next);
      safeLocalStorageSet(localKey + '_backup', next);
      idbSet(localKey, next).catch(() => {});

      if (isProducts && Array.isArray(next)) {
        try {
          localStorage.setItem('prisha_products_locked', JSON.stringify(compressForStorage(next)));
        } catch (e) {}
      }
      
      const onStatusChange = (dName: string, writing: boolean) => {
        if (dName === docName) setIsWriting(writing);
      };

      registerPendingWrite(docName, next, localKey, true, onStatusChange);
      return next;
    });
  };

  return [data, setSyncData, isSyncing, lastSyncTime, isWriting] as const;
}

// Helper to filter out mock/test data from production collections
function filterMockData(val: any, docName: string): any {
  if (!Array.isArray(val)) return val;
  if (docName === 'printJobs') {
    return val.filter((j: any) => j && j.id !== 'prn-demo-1' && j.jobNo !== 'PRN-8821' && j.jobNo !== 'PRN-6065');
  }
  if (docName === 'orders') {
    return val.filter((o: any) => o && o.id !== 'ord-demo-test');
  }
  if (docName === 'trash') {
    return val.filter((t: any) => t && t.id !== 'trash-demo-1');
  }
  if (docName === 'expenses') {
    return val.filter((e: any) => {
      if (!e) return false;
      if (
        e.title === 'દુકાન ચા-નાસ્તો' ||
        e.title === 'લાઈટ બિલ / ઇન્ટરનેટ' ||
        e.title?.includes('ચા-નાસ્તો') ||
        e.title?.includes('લાઈટ બિલ') ||
        (e.amount === 120 && e.category === 'દૈનિક ખર્ચ') ||
        (e.amount === 450 && e.category === 'યુટિલિટી')
      ) {
        return false;
      }
      return true;
    });
  }
  if (docName === 'purchases') {
    return val.filter((p: any) => {
      if (!p) return false;
      if (p.billNo === 'PUR-1' || !p.supplierName || p.totalAmount <= 0 || p.supplierName === 'ટેસ્ટ સપ્લાયર') return false;
      return true;
    });
  }
  return val;
}