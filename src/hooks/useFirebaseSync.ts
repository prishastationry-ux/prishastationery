import { useState, useEffect, useRef } from 'react';
import { doc, setDoc, getDoc, writeBatch, onSnapshot } from 'firebase/firestore';
import { db, auth, isAdminAuthUser } from '../lib/firebase';
import { idbSet, idbGet } from '../lib/idbStore';
import {
  syncProductImagesToCloud,
  syncStoreSettingsMediaToCloud,
  hydrateStoreSettingsMediaFromCloud,
  isValidImageStr
} from '../lib/productImageSync';

// Exact mirror of firestore.rules isPublicStoreDoc() — everything else is STRICTLY Admin-Only!
export function isPublicStoreDocName(docName: string): boolean {
  return (
    docName === 'products' ||
    docName === 'storeSettings' ||
    docName === 'product_images_meta' ||
    /^product_images_\d+$/.test(docName) ||
    docName === 'store_settings_media_meta' ||
    /^store_settings_media_\d+$/.test(docName)
  );
}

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

// Compress large PDF / file attachment data URIs for LocalStorage while keeping logos intact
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

// Strip heavy base64 product images ONLY for localStorage so 142+ products stay ~46 KB
// and never hit the browser's 5 MB QuotaExceededError (full images live safely in IndexedDB & Firestore shards).
export function stripBase64ForLocalStorage(val: any): any {
  if (!Array.isArray(val)) return compressForStorage(val);
  return val.map(item => {
    if (!item || typeof item !== 'object') return item;
    const copy: Record<string, any> = { ...item };
    if (typeof copy.imageUrl === 'string' && copy.imageUrl.startsWith('data:image/') && copy.imageUrl.length > 500) {
      copy.imageUrl = '';
    }
    if (Array.isArray(copy.galleryImages)) {
      copy.galleryImages = copy.galleryImages.filter(
        (g: any) => typeof g === 'string' && (!g.startsWith('data:image/') || g.length <= 500)
      );
    }
    return copy;
  });
}

function pickBestImage(primary: any, secondary: any): string {
  if (isValidImageStr(primary)) return primary;
  if (isValidImageStr(secondary)) return secondary;
  return typeof primary === 'string' ? primary : (typeof secondary === 'string' ? secondary : '');
}

function pickBestGallery(primary: any, secondary: any): string[] | undefined {
  if (Array.isArray(primary) && primary.some(isValidImageStr)) return primary;
  if (Array.isArray(secondary) && secondary.some(isValidImageStr)) return secondary;
  return undefined;
}

// Timestamp-wins merge for product arrays: newer updatedAt ALWAYS wins stock/price/metadata
// while NEVER discarding a valid imageUrl or galleryImages.
export function mergeProductsByTimestamp(
  localList: any[],
  remoteList: any[],
  deletedIds?: Set<string>
): { merged: any[]; changed: boolean } {
  const safeLocal = Array.isArray(localList)
    ? localList.filter(p => p && (!p.id || !deletedIds || !deletedIds.has(p.id)))
    : [];
  const safeRemote = Array.isArray(remoteList)
    ? remoteList.filter(p => p && (!p.id || !deletedIds || !deletedIds.has(p.id)))
    : [];

  if (safeLocal.length === 0) {
    return { merged: safeRemote, changed: safeRemote.length > 0 };
  }
  if (safeRemote.length === 0) {
    return { merged: safeLocal, changed: false };
  }

  const remoteMap = new Map<string, any>();
  safeRemote.forEach(r => { if (r && r.id) remoteMap.set(r.id, r); });

  const localIdSet = new Set<string>();
  let changed = false;

  const mergedExisting = safeLocal.map(lp => {
    if (!lp || !lp.id) return lp;
    localIdSet.add(lp.id);
    const rp = remoteMap.get(lp.id);
    if (!rp) return lp;

    const localTs = Number(lp.updatedAt) || 0;
    const remoteTs = Number(rp.updatedAt) || 0;

    const winner = remoteTs > localTs ? rp : lp;
    const loser = remoteTs > localTs ? lp : rp;

    const finalImg = pickBestImage(winner.imageUrl, loser.imageUrl);
    const finalGallery = pickBestGallery(winner.galleryImages, loser.galleryImages);

    const nextItem: any = {
      ...loser,
      ...winner,
      imageUrl: finalImg,
      ...(finalGallery ? { galleryImages: finalGallery } : {})
    };

    if (
      remoteTs > localTs ||
      nextItem.stock !== lp.stock ||
      nextItem.price !== lp.price ||
      nextItem.mrp !== lp.mrp ||
      nextItem.discountPercent !== lp.discountPercent ||
      nextItem.costPrice !== lp.costPrice ||
      nextItem.unit !== lp.unit ||
      nextItem.nameGu !== lp.nameGu ||
      nextItem.nameEn !== lp.nameEn ||
      nextItem.category !== lp.category ||
      nextItem.isHidden !== lp.isHidden ||
      nextItem.orderIdx !== lp.orderIdx ||
      (isValidImageStr(finalImg) && !isValidImageStr(lp.imageUrl))
    ) {
      changed = true;
    }

    return nextItem;
  });

  const missingFromLocal = safeRemote.filter(r => r && r.id && !localIdSet.has(r.id));
  if (missingFromLocal.length > 0) changed = true;

  return { merged: [...mergedExisting, ...missingFromLocal], changed };
}

// Dual storage: saves lean JSON to LocalStorage (no QuotaExceededError!) + FULL uncompressed data with all photos to IndexedDB
export function safeLocalStorageSet(key: string, value: any): void {
  // 1. Asynchronously persist full uncompressed data to IndexedDB (virtually unlimited capacity)
  if (typeof window !== 'undefined') {
    idbSet(key, value).catch(() => {});
  }

  // 2. Save lean data to LocalStorage for instant synchronous reload
  const isProductKey = key.includes('product');
  try {
    const prepared = isProductKey ? stripBase64ForLocalStorage(value) : compressForStorage(value);
    const str = JSON.stringify(prepared);
    localStorage.setItem(key, str);
  } catch (err: any) {
    if (err?.name === 'QuotaExceededError' || String(err).includes('quota')) {
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && (k.endsWith('_backup') || k.includes('temp') || k.includes('preview'))) {
            localStorage.removeItem(k);
          }
        }
        const prepared = isProductKey ? stripBase64ForLocalStorage(value) : compressForStorage(value);
        const str = JSON.stringify(prepared);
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

export function removeDeletedId(localKey: string, id: string): void {
  if (!id) return;
  try {
    const existing = getDeletedIds(localKey);
    if (existing.delete(id)) {
      localStorage.setItem(localKey + '_deleted_ids', JSON.stringify(Array.from(existing)));
    }
  } catch (e) {}
}

const pendingWrites: Record<string, { data: any; deletedIds?: string[] }> = {};
const writeDebounceTimers: Record<string, any> = {};
const lastWrittenPayloads: Record<string, string> = {};
const inFlightDocs = new Set<string>();

// Global tracker for currently active write operations to provide UI feedback
const activeWriteOperations: Record<string, boolean> = {};

export async function executeBatchedFirestoreWrites(onSyncStatusChange?: (docName: string, isWriting: boolean) => void): Promise<void> {
  if (isQuotaExhausted()) return;
  // Zero-Trust guard: never attempt Firestore writes to store_data unless verified owner is signed in
  if (!isAdminAuthUser(auth.currentUser)) {
    return;
  }

  // Only pick documents that are NOT currently in flight so rapid clicks serialize cleanly
  // and an older setDoc can NEVER finish after and overwrite a newer stock value.
  const docsToCommit = Object.entries(pendingWrites).filter(([docName]) => !inFlightDocs.has(docName));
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
    inFlightDocs.add(docName);
    activeWriteOperations[docName] = true;
    if (onSyncStatusChange) onSyncStatusChange(docName, true);

    try {
      let sanitized: any;

      if (docName === 'storeSettings' && item.data && typeof item.data === 'object') {
        const preparedSettings = await syncStoreSettingsMediaToCloud(item.data);
        // Strip private passwords BEFORE saving public store_data/storeSettings!
        const { adminPassword, secondaryPasswords, ...publicSettingsOnly } = preparedSettings;
        if (adminPassword !== undefined || secondaryPasswords !== undefined) {
          setDoc(
            doc(db, 'store_private', 'security'),
            {
              ...(adminPassword !== undefined ? { adminPassword } : {}),
              ...(secondaryPasswords !== undefined ? { secondaryPasswords } : {}),
              updatedAt: Date.now()
            },
            { merge: true }
          ).catch(() => {});
        }
        sanitized = sanitizeForFirestore(publicSettingsOnly, false);
      } else {
        // Only the main General store owns the shared sharded product_images_* docs so other stores cannot overwrite them
        if (docName === 'products' && Array.isArray(item.data)) {
          syncProductImagesToCloud(item.data, false).catch(() => {});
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
        inFlightDocs.delete(docName);
        delete activeWriteOperations[docName];
        if (onSyncStatusChange) onSyncStatusChange(docName, false);
        continue;
      }

      if (lastWrittenPayloads[docName] === payloadStr) {
        inFlightDocs.delete(docName);
        delete activeWriteOperations[docName];
        if (onSyncStatusChange) onSyncStatusChange(docName, false);
        continue;
      }
      validWrites.push({ docName, payload: sanitized, deletedIds: item.deletedIds, payloadStr });
    } catch (e) {
      inFlightDocs.delete(docName);
      delete activeWriteOperations[docName];
      if (onSyncStatusChange) onSyncStatusChange(docName, false);
    }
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
  } catch (err: any) {
    handleQuotaError(err);
    console.warn('⚡ Firestore sync deferred (data safely persisted in local storage):', err?.message || err);
  } finally {
    let hasMoreQueued = false;
    for (const { docName } of validWrites) {
      inFlightDocs.delete(docName);
      if (pendingWrites[docName]) {
        hasMoreQueued = true;
      } else {
        delete activeWriteOperations[docName];
        if (onSyncStatusChange) onSyncStatusChange(docName, false);
      }
    }
    // Immediately flush the latest queued value after the in-flight write completes
    if (hasMoreQueued) {
      executeBatchedFirestoreWrites(onSyncStatusChange);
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

  const delay = 1500;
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
  const lockedKey = `${localKey}_locked`;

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

    // 2. For products, merge localKey and locked master list by updatedAt (never blindly preferring longer/older copy!)
    if (isProducts && typeof window !== 'undefined') {
      const deletedIds = getDeletedIds(localKey);
      let parsedLocked: any = null;
      try {
        // Strictly read THIS store's own locked key; only General store falls back to legacy 'prisha_products_locked'
        const lockedRaw =
          localStorage.getItem(lockedKey) ||
          (localKey === 'prisha_products_v4' ? localStorage.getItem('prisha_products_locked') : null);
        if (lockedRaw) {
          const pl = JSON.parse(lockedRaw);
          if (Array.isArray(pl) && pl.length > 0) parsedLocked = pl;
        }
      } catch (e) {}

      if (Array.isArray(parsedSaved) && parsedSaved.length > 0 && parsedLocked) {
        const { merged } = mergeProductsByTimestamp(parsedSaved, parsedLocked, deletedIds);
        isUsingInitialFallbackRef.current = false;
        return merged as unknown as T;
      }
      if (parsedLocked && (!Array.isArray(parsedSaved) || parsedSaved.length === 0)) {
        const filteredLocked = parsedLocked.filter((item: any) => item && (!item.id || !deletedIds.has(item.id)));
        if (filteredLocked.length > 0) {
          isUsingInitialFallbackRef.current = false;
          return filteredLocked as unknown as T;
        }
      }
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

  const dataRef = useRef<T>(data);
  dataRef.current = data;

  const [isSyncing, setIsSyncing] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<number>(Date.now());

  // Asynchronous IndexedDB Recovery on Mount (supports >5MB storage without browser limits)
  // For products: restores missing photos AND newer stock/fields, NEVER reverting newer stock to older IDB data!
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
              if (wasFallback) {
                safeLocalStorageSet(localKey, cleanedIdb);
                dataRef.current = cleanedIdb as unknown as T;
                return cleanedIdb as unknown as T;
              }

              if (isProducts) {
                const { merged, changed } = mergeProductsByTimestamp(prev, cleanedIdb, deletedIds);
                if (changed) {
                  safeLocalStorageSet(localKey, merged);
                  safeLocalStorageSet(lockedKey, merged);
                  dataRef.current = merged as unknown as T;
                  return merged as unknown as T;
                }
                return prev;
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
                safeLocalStorageSet(localKey, restored);
                dataRef.current = restored as unknown as T;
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
            if (changed) dataRef.current = merged as T;
            return changed ? (merged as T) : prev;
          });
        }
      }).catch(() => {});
    }
    return () => { isMounted = false; };
  }, [localKey, docName, isProducts, isSettings]);

  useEffect(() => {
    const docRef = doc(db, "store_data", docName);

    const applyCloudSnapshot = async (snapData: any) => {
      if (!snapData) return;
      let rawData = snapData?.data;
      const cloudUpdatedAt = snapData?.updatedAt || 0;
      const cloudDeletedIds: string[] = Array.isArray(snapData?.deletedIds) ? snapData.deletedIds : [];

      if (cloudDeletedIds.length > 0) {
        saveDeletedIds(localKey, new Set(cloudDeletedIds));
      }

      if (isSettings && rawData && typeof rawData === 'object') {
        rawData = await hydrateStoreSettingsMediaFromCloud(rawData);
      }

      if (rawData === undefined || rawData === null) return;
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

          // 1. PRODUCT SYNC: Timestamp-wins merge! Stock/price/metadata updates from ANY device ALWAYS apply immediately
          // while preserving valid product images and never re-adding deleted items.
          if (isProducts) {
            if (isUsingInitialFallbackRef.current && filteredCloud.length > 0) {
              isUsingInitialFallbackRef.current = false;
              safeLocalStorageSet(localKey, filteredCloud);
              safeLocalStorageSet(localKey + '_backup', filteredCloud);
              safeLocalStorageSet(lockedKey, filteredCloud);
              dataRef.current = filteredCloud as unknown as T;
              return filteredCloud as unknown as T;
            }

            if (cleanedPrev.length > 0) {
              const { merged: safeResult, changed } = mergeProductsByTimestamp(cleanedPrev, filteredCloud, deletedIds);
              if (!changed) return prevData;
              safeLocalStorageSet(localKey, safeResult);
              safeLocalStorageSet(localKey + '_backup', safeResult);
              safeLocalStorageSet(lockedKey, safeResult);
              dataRef.current = safeResult as unknown as T;
              return safeResult as unknown as T;
            }

            isUsingInitialFallbackRef.current = false;
            safeLocalStorageSet(localKey, filteredCloud);
            safeLocalStorageSet(localKey + '_backup', filteredCloud);
            safeLocalStorageSet(lockedKey, filteredCloud);
            dataRef.current = filteredCloud as unknown as T;
            return filteredCloud as unknown as T;
          }

          // 2. ORDER HANDLING: Respect deleted order IDs and skip no-op updates (safe for live onSnapshot!)
          if (isOrders) {
            const cloudIds = new Set(filteredCloud.map((c: any) => c.id || c.invoiceNo));
            const localUnsynced = cleanedPrev.filter((l: any) => l && !cloudIds.has(l.id || l.invoiceNo));
            const merged = [...filteredCloud, ...localUnsynced];

            const orderSig = (arr: any[]) =>
              arr
                .map(o => `${o?.id || o?.invoiceNo}:${o?.orderStatus || ''}:${o?.paymentStatus || ''}:${o?.total || 0}:${o?.timestamp || o?.updatedAt || 0}`)
                .join('|');
            if (orderSig(merged) === orderSig(cleanedPrev)) {
              return prevData;
            }

            safeLocalStorageSet(localKey, merged);
            safeLocalStorageSet(localKey + '_backup', merged);
            dataRef.current = merged as unknown as T;
            return merged as unknown as T;
          }

          // 3. OTHER COLLECTIONS: General safe merge (respects deletedIds strictly!)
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

          const itemSig = (arr: any[]) =>
            arr
              .map(x => `${x?.id || ''}:${x?.updatedAt || x?.createdAt || 0}:${x?.amount ?? ''}:${x?.balance ?? ''}:${x?.totalAmount ?? ''}`)
              .join('|');
          if (itemSig(merged) === itemSig(cleanedPrev) && merged.length === prevData.length) {
            return prevData;
          }

          safeLocalStorageSet(localKey, merged);
          safeLocalStorageSet(localKey + '_backup', merged);
          dataRef.current = merged as unknown as T;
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
          dataRef.current = base as T;
          return base as T;
        }

        isUsingInitialFallbackRef.current = false;
        safeLocalStorageSet(localKey, rawCleaned);
        safeLocalStorageSet(localKey + '_backup', rawCleaned);
        dataRef.current = rawCleaned as T;
        return rawCleaned as T;
      });
    };

    const isPublicDoc = isPublicStoreDocName(docName);

    const syncDocFromCloud = async () => {
      if (isQuotaExhausted()) return;
      if (!isPublicDoc && !isAdminAuthUser(auth.currentUser)) return;
      if (activeWriteOperations[docName] || pendingWrites[docName]) return;

      setIsSyncing(true);
      try {
        const snapshot = await getDoc(docRef);
        setLastSyncTime(Date.now());
        if (snapshot.exists()) {
          await applyCloudSnapshot(snapshot.data());
        }
      } catch (e) {
        handleQuotaError(e);
      } finally {
        setIsSyncing(false);
      }
    };

    // Real-time live listener for BOTH products & orders so stock and new online orders appear instantly (~1s) across PC, Mobile, Vercel & Netlify
    const useLiveListener = isProducts || isOrders;
    let unsubscribeLive: (() => void) | null = null;

    const attachOrRefreshListener = () => {
      if (unsubscribeLive) {
        unsubscribeLive();
        unsubscribeLive = null;
      }
      if (!isPublicDoc && !isAdminAuthUser(auth.currentUser)) return;
      if (useLiveListener && !isQuotaExhausted()) {
        unsubscribeLive = onSnapshot(
          docRef,
          (snapshot) => {
            setLastSyncTime(Date.now());
            if (!snapshot.exists()) return;
            if (activeWriteOperations[docName] || pendingWrites[docName]) return;
            if (snapshot.metadata.hasPendingWrites) return;
            applyCloudSnapshot(snapshot.data()).catch(() => {});
          },
          (err) => {
            handleQuotaError(err);
          }
        );
      } else {
        syncDocFromCloud();
      }
    };

    attachOrRefreshListener();

    // Other collections poll every 120s; products & orders rely on live onSnapshot + manual/focus sync
    const pollInterval = useLiveListener ? null : setInterval(syncDocFromCloud, 120 * 1000);
    const handleFocusOrVisible = () => syncDocFromCloud();
    const handleAdminAuthChanged = () => {
      attachOrRefreshListener();
      if (isAdminAuthUser(auth.currentUser)) {
        executeBatchedFirestoreWrites();
      }
    };
    window.addEventListener('focus', handleFocusOrVisible);
    window.addEventListener('prisha_force_cloud_sync', handleFocusOrVisible);
    window.addEventListener('prisha_admin_auth_changed', handleAdminAuthChanged);

    return () => {
      if (unsubscribeLive) unsubscribeLive();
      if (pollInterval) clearInterval(pollInterval);
      window.removeEventListener('focus', handleFocusOrVisible);
      window.removeEventListener('prisha_force_cloud_sync', handleFocusOrVisible);
      window.removeEventListener('prisha_admin_auth_changed', handleAdminAuthChanged);
    };
  }, [docName, localKey, isProducts, isOrders, isSettings]);

  const setSyncData = (value: T | ((val: T) => T)) => {
    isUsingInitialFallbackRef.current = false;
    const prev = dataRef.current;
    const nextRaw = typeof value === 'function' ? (value as (val: T) => T)(prev) : value;
    const next = (isSettings && nextRaw && typeof nextRaw === 'object' && !Array.isArray(nextRaw))
      ? { ...nextRaw, updatedAt: Date.now() }
      : nextRaw;

    dataRef.current = next;
    setData(next);

    // Side effects strictly outside React's state updater (safe under StrictMode!)
    safeLocalStorageSet(localKey, next);
    safeLocalStorageSet(localKey + '_backup', next);

    if (isProducts && Array.isArray(next)) {
      safeLocalStorageSet(lockedKey, next);
    }

    const onStatusChange = (dName: string, writing: boolean) => {
      if (dName === docName) setIsWriting(writing);
    };

    registerPendingWrite(docName, next, localKey, true, onStatusChange);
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