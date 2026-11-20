import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { ProductItem, StoreSettings } from '../types';
import { isQuotaExhausted, handleQuotaError } from '../hooks/useFirebaseSync';

const PRODUCT_IMAGES_META_DOC = 'product_images_meta';
const PRODUCT_IMAGE_SHARD_PREFIX = 'product_images_';
const SETTINGS_MEDIA_META_DOC = 'store_settings_media_meta';
const SETTINGS_MEDIA_SHARD_PREFIX = 'store_settings_media_';

// Keep each Firestore shard comfortably under ~550KB (well below Firestore's 1,048,576 byte limit)
const MAX_SHARD_BYTES = 520 * 1024;

let lastUploadedImagesSignature = '';
let isUploadingImages = false;

export interface ProductImageRecord {
  imageUrl?: string;
  galleryImages?: string[];
  updatedAt?: number;
}

export function isValidImageStr(val: any): val is string {
  return (
    typeof val === 'string' &&
    val.length > 20 &&
    !val.includes('[IDB_STORED]') &&
    (val.startsWith('data:image/') || val.startsWith('http://') || val.startsWith('https://') || val.startsWith('/'))
  );
}

/**
 * Downscale a single oversized base64 image (> 350KB) in browser so it never blocks a shard
 */
export async function ensureCompactImage(dataUrl: string, maxDim = 500, quality = 0.78): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/') || dataUrl.length <= 280 * 1024) {
    return dataUrl;
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return dataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, w);
        canvas.height = Math.max(1, h);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Upload all product images to sharded Firestore documents (under 550KB per doc)
 * so Mobile, Desktop, AI Studio Preview, and Vercel all share every product photo!
 */
export async function syncProductImagesToCloud(products: ProductItem[], force = false): Promise<boolean> {
  if (!Array.isArray(products) || products.length === 0) return false;
  if (isQuotaExhausted() || isUploadingImages) return false;

  const imageEntries: Array<[string, ProductImageRecord]> = [];
  for (const p of products) {
    if (!p || !p.id) continue;
    const validMain = isValidImageStr(p.imageUrl) ? p.imageUrl : '';
    const validGallery = Array.isArray(p.galleryImages)
      ? p.galleryImages.filter(isValidImageStr).slice(0, 4)
      : [];

    if (validMain || validGallery.length > 0) {
      imageEntries.push([
        p.id,
        {
          ...(validMain ? { imageUrl: validMain } : {}),
          ...(validGallery.length > 0 ? { galleryImages: validGallery } : {}),
          updatedAt: p.updatedAt || Date.now()
        }
      ]);
    }
  }

  // Never overwrite cloud photos with empty list
  if (imageEntries.length === 0) return false;

  // Quick fingerprint to avoid redundant writes
  const signature = imageEntries
    .map(([id, rec]) => `${id}:${rec.imageUrl?.length || 0}:${rec.galleryImages?.length || 0}`)
    .join('|');

  if (!force && signature === lastUploadedImagesSignature) {
    return true;
  }

  isUploadingImages = true;
  try {
    // Compact any single oversized image before sharding
    const compactEntries: Array<[string, ProductImageRecord]> = [];
    for (const [id, rec] of imageEntries) {
      let mainImg = rec.imageUrl;
      if (mainImg && mainImg.startsWith('data:image/') && mainImg.length > 280 * 1024) {
        mainImg = await ensureCompactImage(mainImg, 450, 0.75);
      }
      const gallery: string[] = [];
      if (rec.galleryImages) {
        for (const g of rec.galleryImages) {
          if (g.startsWith('data:image/') && g.length > 200 * 1024) {
            gallery.push(await ensureCompactImage(g, 450, 0.72));
          } else {
            gallery.push(g);
          }
        }
      }
      compactEntries.push([
        id,
        {
          ...(mainImg ? { imageUrl: mainImg } : {}),
          ...(gallery.length > 0 ? { galleryImages: gallery } : {}),
          updatedAt: rec.updatedAt
        }
      ]);
    }

    // Build shards under MAX_SHARD_BYTES
    const shards: Array<Record<string, ProductImageRecord>> = [];
    let currentShard: Record<string, ProductImageRecord> = {};
    let currentBytes = 2;

    for (const [id, rec] of compactEntries) {
      const entryJson = JSON.stringify({ [id]: rec });
      const entrySize = entryJson.length;

      // If single product's gallery makes it too big, trim gallery to main image only
      let finalRec = rec;
      let finalSize = entrySize;
      if (finalSize > 450 * 1024 && rec.imageUrl) {
        finalRec = { imageUrl: rec.imageUrl, updatedAt: rec.updatedAt };
        finalSize = JSON.stringify({ [id]: finalRec }).length;
      }

      if (finalSize > 850 * 1024) {
        // Still over 850KB for a single item; re-compress harder
        if (finalRec.imageUrl) {
          finalRec.imageUrl = await ensureCompactImage(finalRec.imageUrl, 320, 0.65);
          finalSize = JSON.stringify({ [id]: finalRec }).length;
        }
      }

      if (Object.keys(currentShard).length > 0 && currentBytes + finalSize > MAX_SHARD_BYTES) {
        shards.push(currentShard);
        currentShard = {};
        currentBytes = 2;
      }

      currentShard[id] = finalRec;
      currentBytes += finalSize;
    }

    if (Object.keys(currentShard).length > 0) {
      shards.push(currentShard);
    }

    const now = Date.now();
    // Write shards sequentially or in small batches to avoid network burst
    for (let i = 0; i < shards.length; i++) {
      await setDoc(doc(db, 'store_data', `${PRODUCT_IMAGE_SHARD_PREFIX}${i}`), {
        images: shards[i],
        shardIndex: i,
        updatedAt: now
      });
    }

    await setDoc(doc(db, 'store_data', PRODUCT_IMAGES_META_DOC), {
      shardCount: shards.length,
      totalImages: compactEntries.length,
      updatedAt: now
    });

    lastUploadedImagesSignature = signature;
    console.log(`✅ Cloud Photo Sync complete: ${compactEntries.length} product photos saved across ${shards.length} shards`);
    return true;
  } catch (err) {
    handleQuotaError(err);
    console.warn('Product image shard sync deferred:', err);
    return false;
  } finally {
    isUploadingImages = false;
  }
}

/**
 * Fetch all sharded product images from Firestore
 */
export async function fetchProductImagesFromCloud(): Promise<{
  imageMap: Record<string, ProductImageRecord>;
  totalImages: number;
  updatedAt: number;
}> {
  if (isQuotaExhausted()) {
    return { imageMap: {}, totalImages: 0, updatedAt: 0 };
  }

  try {
    const metaSnap = await getDoc(doc(db, 'store_data', PRODUCT_IMAGES_META_DOC));
    if (!metaSnap.exists()) {
      return { imageMap: {}, totalImages: 0, updatedAt: 0 };
    }
    const meta = metaSnap.data();
    const shardCount = Number(meta?.shardCount) || 0;
    if (shardCount <= 0) {
      return { imageMap: {}, totalImages: 0, updatedAt: meta?.updatedAt || 0 };
    }

    const shardPromises = Array.from({ length: shardCount }, (_, idx) =>
      getDoc(doc(db, 'store_data', `${PRODUCT_IMAGE_SHARD_PREFIX}${idx}`))
    );
    const shardSnaps = await Promise.all(shardPromises);

    const imageMap: Record<string, ProductImageRecord> = {};
    for (const snap of shardSnaps) {
      if (snap.exists()) {
        const imgs = snap.data()?.images;
        if (imgs && typeof imgs === 'object') {
          Object.assign(imageMap, imgs);
        }
      }
    }

    return {
      imageMap,
      totalImages: Object.keys(imageMap).length,
      updatedAt: meta?.updatedAt || 0
    };
  } catch (err) {
    handleQuotaError(err);
    return { imageMap: {}, totalImages: 0, updatedAt: 0 };
  }
}

/**
 * Merge cloud/backup images onto a product array without overwriting valid existing images
 */
export function mergeProductImagesIntoList(
  products: ProductItem[],
  imageMap: Record<string, ProductImageRecord>,
  preferMapWhenNewer = false
): { updatedProducts: ProductItem[]; changedCount: number } {
  if (!Array.isArray(products) || !imageMap) {
    return { updatedProducts: products, changedCount: 0 };
  }

  let changedCount = 0;
  const updatedProducts = products.map((p) => {
    if (!p || !p.id) return p;
    const rec = imageMap[p.id];
    if (!rec) return p;

    const currentValid = isValidImageStr(p.imageUrl);
    const mapValid = isValidImageStr(rec.imageUrl);
    const currentGalleryValid = Array.isArray(p.galleryImages) && p.galleryImages.some(isValidImageStr);
    const mapGalleryValid = Array.isArray(rec.galleryImages) && rec.galleryImages.some(isValidImageStr);

    let nextImg = p.imageUrl;
    let nextGallery = p.galleryImages;
    let changed = false;

    if (mapValid && (!currentValid || (preferMapWhenNewer && (rec.updatedAt || 0) > (p.updatedAt || 0)))) {
      nextImg = rec.imageUrl;
      changed = true;
    }
    if (mapGalleryValid && (!currentGalleryValid || (preferMapWhenNewer && (rec.updatedAt || 0) > (p.updatedAt || 0)))) {
      nextGallery = rec.galleryImages;
      changed = true;
    }

    if (changed) {
      changedCount++;
      return {
        ...p,
        imageUrl: nextImg,
        ...(nextGallery ? { galleryImages: nextGallery } : {})
      };
    }
    return p;
  });

  return { updatedProducts, changedCount };
}

/**
 * Prepare StoreSettings for Firestore so logos (leftLogoUrl, rightLogoUrl, bannerImageUrl, customQrUrl, signatureUrl)
 * are ALWAYS preserved inside Firestore, offloading only heavy slide/poster arrays if needed to stay < 750KB.
 */
export async function syncStoreSettingsMediaToCloud(settings: StoreSettings): Promise<StoreSettings> {
  if (!settings || typeof settings !== 'object') return settings;

  const clone: any = { ...settings };

  // Compact core logos/banners ONLY if an individual logo is huge (> 350KB)
  const coreImageFields: Array<keyof StoreSettings> = [
    'leftLogoUrl',
    'rightLogoUrl',
    'bannerImageUrl',
    'customQrUrl',
    'signatureUrl'
  ];

  for (const field of coreImageFields) {
    const val = clone[field];
    if (typeof val === 'string' && val.startsWith('data:image/') && val.length > 350 * 1024) {
      clone[field] = await ensureCompactImage(val, field === 'bannerImageUrl' ? 760 : 320, 0.76);
    }
  }

  // Check if entire storeSettings is already safely under 700KB
  const fullSize = JSON.stringify(clone).length;
  if (fullSize <= 700 * 1024) {
    return clone;
  }

  // Offload heavy media arrays (mobilePosters, newsBoxPosters, storeStories, bannerSlides) into separate docs
  // while keeping core logos & metadata inside main storeSettings doc!
  const heavyFields = ['mobilePosters', 'newsBoxPosters', 'storeStories', 'bannerSlides'] as const;
  const mediaBundle: Record<string, any> = {};

  for (const hf of heavyFields) {
    if (Array.isArray(clone[hf]) && clone[hf].length > 0) {
      mediaBundle[hf] = clone[hf];
      // Keep skeleton metadata in main doc so count/titles stay intact
      clone[hf] = clone[hf].map((item: any) => {
        if (!item || typeof item !== 'object') return item;
        const copy = { ...item };
        if (typeof copy.imageUrl === 'string' && copy.imageUrl.startsWith('data:')) {
          copy.imageUrl = '__MEDIA_SHARDED__';
        }
        if (typeof copy.mediaUrl === 'string' && copy.mediaUrl.startsWith('data:')) {
          copy.mediaUrl = '__MEDIA_SHARDED__';
        }
        return copy;
      });
    }
  }

  // Write heavy media bundle shards in background
  if (!isQuotaExhausted() && Object.keys(mediaBundle).length > 0) {
    try {
      const shards: Array<Record<string, any>> = [];
      let curr: Record<string, any> = {};
      let currSize = 2;

      for (const [k, arr] of Object.entries(mediaBundle)) {
        if (!Array.isArray(arr)) continue;
        for (let idx = 0; idx < arr.length; idx++) {
          const itemKey = `${k}__${idx}`;
          const itemStr = JSON.stringify(arr[idx]);
          if (Object.keys(curr).length > 0 && currSize + itemStr.length > MAX_SHARD_BYTES) {
            shards.push(curr);
            curr = {};
            currSize = 2;
          }
          curr[itemKey] = arr[idx];
          currSize += itemStr.length + itemKey.length + 6;
        }
      }
      if (Object.keys(curr).length > 0) {
        shards.push(curr);
      }

      const now = Date.now();
      for (let i = 0; i < shards.length; i++) {
        await setDoc(doc(db, 'store_data', `${SETTINGS_MEDIA_SHARD_PREFIX}${i}`), {
          items: shards[i],
          updatedAt: now
        });
      }
      await setDoc(doc(db, 'store_data', SETTINGS_MEDIA_META_DOC), {
        shardCount: shards.length,
        updatedAt: now
      });
    } catch (e) {
      handleQuotaError(e);
    }
  }

  return clone;
}

/**
 * Rehydrate any __MEDIA_SHARDED__ items in StoreSettings fetched from Firestore
 */
export async function hydrateStoreSettingsMediaFromCloud(settings: StoreSettings): Promise<StoreSettings> {
  if (!settings || typeof settings !== 'object') return settings;
  const serialized = JSON.stringify(settings);
  if (!serialized.includes('__MEDIA_SHARDED__')) {
    return settings;
  }
  if (isQuotaExhausted()) return settings;

  try {
    const metaSnap = await getDoc(doc(db, 'store_data', SETTINGS_MEDIA_META_DOC));
    if (!metaSnap.exists()) return settings;
    const shardCount = Number(metaSnap.data()?.shardCount) || 0;
    if (shardCount <= 0) return settings;

    const shardSnaps = await Promise.all(
      Array.from({ length: shardCount }, (_, idx) =>
        getDoc(doc(db, 'store_data', `${SETTINGS_MEDIA_SHARD_PREFIX}${idx}`))
      )
    );

    const allItems: Record<string, any> = {};
    for (const s of shardSnaps) {
      if (s.exists() && s.data()?.items) {
        Object.assign(allItems, s.data()!.items);
      }
    }

    const hydrated: any = { ...settings };
    const heavyFields = ['mobilePosters', 'newsBoxPosters', 'storeStories', 'bannerSlides'] as const;
    for (const hf of heavyFields) {
      if (Array.isArray(hydrated[hf])) {
        hydrated[hf] = hydrated[hf].map((item: any, idx: number) => {
          const restored = allItems[`${hf}__${idx}`];
          return restored ? restored : item;
        });
      }
    }
    return hydrated;
  } catch (e) {
    handleQuotaError(e);
    return settings;
  }
}
