import express from 'express';
import path from 'path';
import fs from 'fs';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';

const app = express();

// Parse command line arguments (e.g. tsx server.ts --port 3000 --host 0.0.0.0)
const argv = process.argv.slice(2);
let portFromArgs: number | null = null;
let hostFromArgs: string | null = null;

for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--port' || argv[i] === '-p') {
    const val = parseInt(argv[i + 1], 10);
    if (!isNaN(val)) portFromArgs = val;
  }
  if (argv[i] === '--host' || argv[i] === '-h') {
    if (argv[i + 1]) hostFromArgs = argv[i + 1];
  }
}

const PORT = portFromArgs || (process.env.PORT ? parseInt(process.env.PORT, 10) : 3000);
const HOST = hostFromArgs || process.env.HOST || '0.0.0.0';

process.on('uncaughtException', (err) => {
  console.error('Server Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Server Unhandled Rejection at:', promise, 'reason:', reason);
});

// Increase body limit for large 4K file chunk uploads
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Cross-Origin Resource Sharing (CORS) for Desktop (Electron/Tauri) & Mobile (Flutter/React Native)
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, X-Client-Platform, X-Client-Id');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Initialize Cloud Database Connection
let dbInstance: any = null;
let dbConfig: any = null;

function getCloudDb() {
  if (!dbInstance) {
    try {
      const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
      if (fs.existsSync(configPath)) {
        dbConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        const apps = getApps();
        const appInstance = apps.length > 0 ? apps[0] : initializeApp(dbConfig);
        dbInstance = getFirestore(appInstance, dbConfig.firestoreDatabaseId);
      }
    } catch (e) {
      console.warn('Backend cloud db initialization deferred:', e);
    }
  }
  return { db: dbInstance, config: dbConfig };
}

// =========================================================================
// 1. SYSTEM HEALTH & MULTI-PLATFORM ECOSYSTEM STATUS
// =========================================================================
app.get('/api/health', (req, res) => {
  const { db, config } = getCloudDb();
  res.json({
    status: 'ok',
    service: 'Prisha Stationery Multi-Platform Sync Core',
    database: {
      type: 'Centralized Cloud Firestore',
      connected: !!db,
      databaseId: config?.firestoreDatabaseId || 'default'
    },
    supportedClients: [
      { platform: 'Desktop App (Electron / Tauri)', storage: 'SQLite 3 Local DB', syncMode: 'Bi-directional Real-time' },
      { platform: 'Mobile App (Flutter / Android Room)', storage: 'SQLite Local DB', syncMode: 'Background Delta Sync' },
      { platform: 'Web Client (PWA)', storage: 'IndexedDB', syncMode: 'Live Snapshot & REST' }
    ],
    storageEngine: 'Distributed Binary Chunk Storage (Up to 5GB per 4K file)',
    serverTimestamp: Date.now()
  });
});

app.get('/api/sync/status', async (req, res) => {
  const { db, config } = getCloudDb();
  try {
    let jobCount = 0;
    if (db) {
      const snap = await getDoc(doc(db, 'store_data', 'printJobs'));
      if (snap.exists()) {
        jobCount = snap.data()?.data?.length || 0;
      }
    }
    res.json({
      online: true,
      databaseId: config?.firestoreDatabaseId || 'local',
      totalJobsInCloud: jobCount,
      realtimeSyncActive: true,
      conflictStrategy: 'Field-Level Non-Destructive Merge (Additive Payments, Status Hierarchy, File Union)',
      serverTime: new Date().toISOString()
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to query sync status', details: err.message });
  }
});

// =========================================================================
// 1B. DEVELOPER-ONLY AUTO PWA ICON EXPORTER
// =========================================================================
app.post('/api/dev/save-icons', (req, res) => {
  try {
    const { icon192, icon512, appleIcon } = req.body;
    const publicDir = path.join(process.cwd(), 'public');
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true });
    }

    if (icon192) {
      const data192 = icon192.split(';base64,').pop();
      fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), Buffer.from(data192, 'base64'));
    }
    if (icon512) {
      const data512 = icon512.split(';base64,').pop();
      fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), Buffer.from(data512, 'base64'));
      fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), Buffer.from(data512, 'base64'));
    }
    if (appleIcon) {
      const appleData = appleIcon.split(';base64,').pop();
      fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), Buffer.from(appleData, 'base64'));
    }
    res.json({ success: true, message: 'PWA icons written to disk' });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to save PWA icons', details: err.message });
  }
});

// =========================================================================
// 2. PRODUCTS & PRINT JOBS REST API (For Desktop & Mobile Clients)
// =========================================================================
// Server-side persistent storage on disk to prevent Firestore quota limits from losing products
const DATA_DIR = path.join(process.cwd(), 'data');
const MASTER_PRODUCTS_FILE = path.join(DATA_DIR, 'master_products.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const STORE_SETTINGS_FILE = path.join(DATA_DIR, 'store_settings.json');

function readMasterProductsFromDisk(): any[] | null {
  try {
    if (fs.existsSync(MASTER_PRODUCTS_FILE)) {
      const content = fs.readFileSync(MASTER_PRODUCTS_FILE, 'utf8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Could not read master products from disk:', e);
  }
  return null;
}

function writeMasterProductsToDisk(products: any[]): void {
  try {
    if (Array.isArray(products) && products.length > 0) {
      fs.writeFileSync(MASTER_PRODUCTS_FILE, JSON.stringify(products, null, 2), 'utf8');
    }
  } catch (e) {
    console.error('Error writing master products to disk:', e);
  }
}

function readStoreSettingsFromDisk(): any | null {
  try {
    if (fs.existsSync(STORE_SETTINGS_FILE)) {
      const content = fs.readFileSync(STORE_SETTINGS_FILE, 'utf8');
      return JSON.parse(content);
    }
  } catch (e) {}
  return null;
}

function writeStoreSettingsToDisk(settings: any): void {
  try {
    if (settings && typeof settings === 'object') {
      fs.writeFileSync(STORE_SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf8');
    }
  } catch (e) {
    console.error('Error writing store settings to disk:', e);
  }
}

app.get('/api/settings', async (req, res) => {
  const diskSettings = readStoreSettingsFromDisk();
  const { db } = getCloudDb();

  if (diskSettings) {
    // If disk settings are missing custom logos, check Firestore once to see if cloud has them
    if (db && (!diskSettings.leftLogoUrl || !diskSettings.rightLogoUrl)) {
      try {
        const snap = await getDoc(doc(db, 'store_data', 'storeSettings'));
        if (snap.exists()) {
          const cloudSettings = snap.data()?.data;
          if (cloudSettings && typeof cloudSettings === 'object') {
            let updated = false;
            if (!diskSettings.leftLogoUrl && cloudSettings.leftLogoUrl) {
              diskSettings.leftLogoUrl = cloudSettings.leftLogoUrl;
              updated = true;
            }
            if (!diskSettings.rightLogoUrl && cloudSettings.rightLogoUrl) {
              diskSettings.rightLogoUrl = cloudSettings.rightLogoUrl;
              updated = true;
            }
            if (!diskSettings.bannerImageUrl && cloudSettings.bannerImageUrl) {
              diskSettings.bannerImageUrl = cloudSettings.bannerImageUrl;
              updated = true;
            }
            if (updated) {
              writeStoreSettingsToDisk(diskSettings);
            }
          }
        }
      } catch (e) {}
    }
    return res.json({ success: true, settings: diskSettings, source: 'server_disk' });
  }

  if (!db) {
    return res.json({ success: false, settings: null, source: 'none' });
  }

  try {
    const snap = await getDoc(doc(db, 'store_data', 'storeSettings'));
    const settings = snap.exists() ? snap.data()?.data || null : null;
    if (settings) {
      writeStoreSettingsToDisk(settings);
    }
    res.json({ success: true, settings, source: 'firestore' });
  } catch (err: any) {
    res.json({ success: false, settings: null, error: err.message });
  }
});

app.post('/api/settings', (req, res) => {
  try {
    const { settings } = req.body || {};
    if (settings && typeof settings === 'object') {
      const existing = readStoreSettingsFromDisk();
      const merged = existing ? { ...existing, ...settings } : { ...settings };
      const clearedAt = Number(merged.logosClearedAt) || 0;
      const existingTs = Number(existing?.updatedAt) || 0;

      // Never wipe valid existing disk logos with empty string unless explicitly cleared
      if (existing && clearedAt <= existingTs) {
        if (existing.leftLogoUrl && !merged.leftLogoUrl) merged.leftLogoUrl = existing.leftLogoUrl;
        if (existing.rightLogoUrl && !merged.rightLogoUrl) merged.rightLogoUrl = existing.rightLogoUrl;
      }

      writeStoreSettingsToDisk(merged);
      const { db } = getCloudDb();
      if (db) {
        const sizeBytes = JSON.stringify(merged).length;
        if (sizeBytes <= 850000) {
          setDoc(doc(db, 'store_data', 'storeSettings'), { data: merged, updatedAt: Date.now() }).catch(() => {});
        }
      }
      return res.json({ success: true, settings: merged, message: 'Settings saved to server disk' });
    }
    res.status(400).json({ error: 'Invalid settings object' });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to save settings', details: err.message });
  }
});

async function attachCloudShardedImages(db: any, products: any[]): Promise<{ products: any[]; hydrated: number }> {
  if (!db || !Array.isArray(products) || products.length === 0) {
    return { products, hydrated: 0 };
  }
  try {
    const metaSnap = await getDoc(doc(db, 'store_data', 'product_images_meta'));
    if (!metaSnap.exists()) return { products, hydrated: 0 };
    const shardCount = Number(metaSnap.data()?.shardCount) || 0;
    if (shardCount <= 0) return { products, hydrated: 0 };

    const shardSnaps = await Promise.all(
      Array.from({ length: shardCount }, (_, idx) =>
        getDoc(doc(db, 'store_data', `product_images_${idx}`))
      )
    );

    const imageMap: Record<string, any> = {};
    for (const s of shardSnaps) {
      if (s.exists() && s.data()?.images) {
        Object.assign(imageMap, s.data()!.images);
      }
    }

    let hydrated = 0;
    const updated = products.map((p: any) => {
      if (!p || !p.id) return p;
      const rec = imageMap[p.id];
      if (!rec) return p;
      const hasLocalImg = typeof p.imageUrl === 'string' && p.imageUrl.length > 20 && !p.imageUrl.includes('[IDB_STORED]');
      if (!hasLocalImg && rec.imageUrl) {
        hydrated++;
        return {
          ...p,
          imageUrl: rec.imageUrl,
          ...(rec.galleryImages ? { galleryImages: rec.galleryImages } : {})
        };
      }
      return p;
    });
    return { products: updated, hydrated };
  } catch (e) {
    return { products, hydrated: 0 };
  }
}

function stripLargeDataUrisForMainDoc(products: any[]): any[] {
  return products.map((p: any) => {
    if (!p || typeof p !== 'object') return p;
    const copy = { ...p };
    if (typeof copy.imageUrl === 'string' && copy.imageUrl.startsWith('data:') && copy.imageUrl.length > 500) {
      copy.imageUrl = '';
    }
    if (Array.isArray(copy.galleryImages)) {
      copy.galleryImages = copy.galleryImages.filter((g: any) => typeof g === 'string' && !g.startsWith('data:'));
    }
    return copy;
  });
}

app.get('/api/products', async (req, res) => {
  const { db } = getCloudDb();
  const diskProducts = readMasterProductsFromDisk() || [];
  let cloudProducts: any[] = [];

  if (db) {
    try {
      const snap = await getDoc(doc(db, 'store_data', 'products'));
      if (snap.exists() && Array.isArray(snap.data()?.data)) {
        cloudProducts = snap.data()!.data;
      }
    } catch (err: any) {
      console.warn('Firestore products read notice:', err?.message || err);
    }
  }

  // NEVER return a stale smaller disk snapshot when Firestore has more products!
  if (cloudProducts.length > diskProducts.length) {
    const { products: withImages } = await attachCloudShardedImages(db, cloudProducts);
    writeMasterProductsToDisk(withImages);
    return res.json({ success: true, count: withImages.length, products: withImages, source: 'firestore' });
  }

  if (diskProducts.length > 0) {
    const missingImgs = diskProducts.every((p: any) => !p?.imageUrl || p.imageUrl.length < 20);
    if (missingImgs && db) {
      const { products: withImages, hydrated } = await attachCloudShardedImages(db, diskProducts);
      if (hydrated > 0) {
        writeMasterProductsToDisk(withImages);
        return res.json({ success: true, count: withImages.length, products: withImages, source: 'server_disk_hydrated' });
      }
    }
    return res.json({ success: true, count: diskProducts.length, products: diskProducts, source: 'server_disk' });
  }

  return res.json({ success: true, count: 0, products: [], source: 'empty' });
});

// Bulk update endpoint for saving all imported items directly to server disk
app.post('/api/products/bulk', (req, res) => {
  try {
    const { products } = req.body || {};
    if (Array.isArray(products) && products.length > 0) {
      const existingDisk = readMasterProductsFromDisk() || [];
      const existingMap = new Map<string, any>();
      existingDisk.forEach((ep: any) => {
        if (ep && ep.id) existingMap.set(ep.id, ep);
      });

      // Merge per item by updatedAt so stale clients never revert newer stock/prices,
      // while ALWAYS preserving valid existing disk photos when incoming item is lean/stripped.
      const finalToDisk = products.map((p: any) => {
        if (!p || !p.id) return p;
        const diskItem = existingMap.get(p.id);
        if (!diskItem) return p;

        const diskTs = Number(diskItem.updatedAt) || 0;
        const incomingTs = Number(p.updatedAt) || 0;
        const incomingImgValid = typeof p.imageUrl === 'string' && p.imageUrl.length > 20 && !p.imageUrl.includes('[IDB_STORED]');
        const diskImgValid = typeof diskItem.imageUrl === 'string' && diskItem.imageUrl.length > 20 && !diskItem.imageUrl.includes('[IDB_STORED]');

        const winner = diskTs > incomingTs ? diskItem : p;
        const loser = diskTs > incomingTs ? p : diskItem;

        const finalImg = incomingImgValid && diskTs <= incomingTs
          ? p.imageUrl
          : (diskImgValid ? diskItem.imageUrl : (winner.imageUrl || loser.imageUrl || ''));
        const finalGallery = Array.isArray(winner.galleryImages) && winner.galleryImages.length > 0
          ? winner.galleryImages
          : (Array.isArray(loser.galleryImages) && loser.galleryImages.length > 0 ? loser.galleryImages : undefined);

        return {
          ...loser,
          ...winner,
          imageUrl: finalImg,
          ...(finalGallery ? { galleryImages: finalGallery } : {})
        };
      });

      // 1. Save FULL products WITH images to server disk
      writeMasterProductsToDisk(finalToDisk);
      console.log(`✅ Saved ${finalToDisk.length} master products to server disk (${MASTER_PRODUCTS_FILE})`);
      
      // 2. Keep Firestore main products doc lean (<1MB) by stripping inline base64 URIs (client syncProductImagesToCloud handles sharded image docs)
      const { db } = getCloudDb();
      if (db) {
        const firestoreCleanProducts = stripLargeDataUrisForMainDoc(finalToDisk);
        setDoc(doc(db, 'store_data', 'products'), { data: firestoreCleanProducts, updatedAt: Date.now() }, { merge: true }).catch(() => {});
      }

      return res.json({ success: true, count: finalToDisk.length, message: 'Products saved permanently to server disk' });
    }
    res.status(400).json({ error: 'Invalid products array' });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to save master products', details: err.message });
  }
});

app.post('/api/products', async (req, res) => {
  const newProduct = req.body;
  if (!newProduct || !newProduct.nameGu) {
    return res.status(400).json({ error: 'Product name is required' });
  }

  let currentProducts = readMasterProductsFromDisk() || [];

  const existingIdx = currentProducts.findIndex((p: any) => p.id === newProduct.id);
  if (existingIdx >= 0) {
    currentProducts[existingIdx] = { ...currentProducts[existingIdx], ...newProduct };
  } else {
    currentProducts.unshift(newProduct);
  }

  writeMasterProductsToDisk(currentProducts);

  // Background cloud write keeping main products doc under 1MB
  const { db } = getCloudDb();
  if (db) {
    const leanProducts = stripLargeDataUrisForMainDoc(currentProducts);
    setDoc(doc(db, 'store_data', 'products'), { data: leanProducts, updatedAt: Date.now() }, { merge: true }).catch(() => {});
  }

  res.json({ success: true, product: newProduct, count: currentProducts.length });
});

app.get('/api/jobs', async (req, res) => {
  const { db } = getCloudDb();
  if (!db) return res.status(503).json({ error: 'Cloud database not initialized' });

  try {
    const snap = await getDoc(doc(db, 'store_data', 'printJobs'));
    let jobs = snap.exists() ? snap.data()?.data || [] : [];

    const since = req.query.since ? parseInt(req.query.since as string, 10) : 0;
    if (since > 0) {
      jobs = jobs.filter((j: any) => (j.updatedAt || j.createdAt || 0) > since);
    }

    const statusFilter = req.query.status as string;
    if (statusFilter && statusFilter !== 'all') {
      jobs = jobs.filter((j: any) => j.status === statusFilter);
    }

    res.json({
      success: true,
      count: jobs.length,
      serverTimestamp: Date.now(),
      jobs
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch jobs', details: err.message });
  }
});

app.get('/api/jobs/:id', async (req, res) => {
  const { db } = getCloudDb();
  if (!db) return res.status(503).json({ error: 'Cloud database not initialized' });

  try {
    const snap = await getDoc(doc(db, 'store_data', 'printJobs'));
    const jobs = snap.exists() ? snap.data()?.data || [] : [];
    const job = jobs.find((j: any) => j.id === req.params.id);

    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    res.json({ success: true, job });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch job', details: err.message });
  }
});

// =========================================================================
// 3. OFFLINE SYNC PUSH & PULL WITH CONFLICT RESOLUTION
// =========================================================================
app.post('/api/sync/pull', async (req, res) => {
  const { db } = getCloudDb();
  if (!db) return res.status(503).json({ error: 'Cloud database unavailable' });

  const { lastSyncTimestamp = 0 } = req.body || {};

  try {
    const pjSnap = await getDoc(doc(db, 'store_data', 'printJobs'));
    const allJobs = pjSnap.exists() ? pjSnap.data()?.data || [] : [];
    const modifiedJobs = allJobs.filter((j: any) => (j.updatedAt || j.createdAt || 0) > lastSyncTimestamp);

    const ordSnap = await getDoc(doc(db, 'store_data', 'orders'));
    const allOrders = ordSnap.exists() ? ordSnap.data()?.data || [] : [];
    const modifiedOrders = allOrders.filter((o: any) => (o.date || o.createdAt || 0) > lastSyncTimestamp);

    const setSnap = await getDoc(doc(db, 'store_data', 'storeSettings'));
    const settings = setSnap.exists() ? setSnap.data()?.data || null : null;

    const prodSnap = await getDoc(doc(db, 'store_data', 'products'));
    const allProducts = prodSnap.exists() ? prodSnap.data()?.data || [] : [];

    res.json({
      serverTimestamp: Date.now(),
      hasMore: false,
      changes: {
        printJobs: modifiedJobs,
        orders: modifiedOrders,
        products: allProducts,
        storeSettings: settings
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Sync pull failed', details: err.message });
  }
});

app.post('/api/sync/push', async (req, res) => {
  const { db } = getCloudDb();
  if (!db) return res.status(503).json({ error: 'Cloud database unavailable' });

  const { mutations = [], clientId = 'unknown', clientPlatform = 'desktop_sqlite' } = req.body || {};

  try {
    let processed = 0;
    let conflictsResolved = 0;
    const recordedConflicts: any[] = [];

    const pjRef = doc(db, 'store_data', 'printJobs');
    const pjSnap = await getDoc(pjRef);
    const jobsList: any[] = pjSnap.exists() ? pjSnap.data()?.data || [] : [];

    for (const m of mutations) {
      if (m.entity === 'printJobs') {
        const existingIdx = jobsList.findIndex((j: any) => j.id === m.id);

        if (existingIdx >= 0) {
          const serverJob = jobsList[existingIdx];
          const clientJob = m.data;

          // Conflict resolution:
          // 1. Status precedence
          const statusRank: Record<string, number> = {
            cancelled: 10,
            delivered: 5,
            completed: 4,
            ready: 3,
            processing: 2,
            pending: 1
          };
          if ((statusRank[clientJob.status] || 0) > (statusRank[serverJob.status] || 0)) {
            serverJob.status = clientJob.status;
          }

          // 2. Additive payment merge
          if (clientJob.paidAmount > serverJob.paidAmount) {
            serverJob.paidAmount = clientJob.paidAmount;
            serverJob.paymentStatus = clientJob.paymentStatus;
          }

          // 3. Union files by file id
          const filesMap = new Map();
          (serverJob.files || []).forEach((f: any) => filesMap.set(f.id, f));
          (clientJob.files || []).forEach((f: any) => {
            if (!filesMap.has(f.id)) {
              filesMap.set(f.id, f);
            }
          });
          serverJob.files = Array.from(filesMap.values());

          // 4. Notes merge
          if (clientJob.notes && clientJob.notes !== serverJob.notes && !serverJob.notes?.includes(clientJob.notes)) {
            serverJob.notes = serverJob.notes ? `${serverJob.notes} | [${clientPlatform}: ${clientJob.notes}]` : clientJob.notes;
          }

          serverJob.updatedAt = Date.now();
          jobsList[existingIdx] = serverJob;
          conflictsResolved++;
          recordedConflicts.push({
            entityId: m.id,
            entity: 'printJobs',
            reason: 'Concurrent edit merged gracefully via field-level logic',
            resolution: 'merged',
            finalData: serverJob
          });
        } else {
          // New record created offline on desktop/mobile
          const newJob = {
            ...m.data,
            updatedAt: Date.now(),
            syncVersion: 1
          };
          jobsList.unshift(newJob);
        }
        processed++;
        await setDoc(pjRef, { data: jobsList });
        processed++;
      } else if (m.entity === 'orders') {
        const ordRef = doc(db, 'store_data', 'orders');
        const ordSnap = await getDoc(ordRef);
        const ordList: any[] = ordSnap.exists() ? ordSnap.data()?.data || [] : [];
        const existingOrdIdx = ordList.findIndex((o: any) => o.id === m.id || o.invoiceNo === m.id);

        if (existingOrdIdx >= 0) {
          ordList[existingOrdIdx] = { ...ordList[existingOrdIdx], ...m.data };
        } else {
          ordList.unshift(m.data);
        }
        await setDoc(ordRef, { data: ordList });
        processed++;
      }
    }

    // Ensure we preserve deletedIds if they were sent in the payload or exist in the cloud
    // This is handled by the client-side batched writes primarily, 
    // but the REST API should ideally be aware of them.
    // For now, we focus on ensuring the main data array is updated.

    await setDoc(pjRef, { data: jobsList });

    res.json({
      success: true,
      processedCount: processed,
      conflictsResolved,
      serverTimestamp: Date.now(),
      conflicts: recordedConflicts
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Sync push processing failed', details: err.message });
  }
});

// =========================================================================
// 4. CLOUD STORAGE: 4K IMAGES & PDF SECURE STREAMING (AWS S3 / Cloud Chunks)
// =========================================================================
app.get('/api/files/:fileId', async (req, res) => {
  const { db } = getCloudDb();
  if (!db) return res.status(503).json({ error: 'Cloud database unavailable' });

  const fileId = req.params.fileId;
  try {
    const metaDoc = await getDoc(doc(db, 'print_files', fileId));
    if (!metaDoc.exists()) {
      return res.status(404).json({ error: 'File metadata not found in cloud storage' });
    }
    res.json({ success: true, metadata: metaDoc.data() });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to retrieve file metadata', details: err.message });
  }
});

app.get(['/api/files/:fileId/stream', '/api/files/:fileId/download'], async (req, res) => {
  const { db } = getCloudDb();
  if (!db) return res.status(503).json({ error: 'Cloud database unavailable' });

  const fileId = req.params.fileId;

  try {
    const metaDoc = await getDoc(doc(db, 'print_files', fileId));
    if (!metaDoc.exists()) {
      return res.status(404).json({ error: 'File not found in cloud storage' });
    }

    const meta = metaDoc.data();
    const totalChunks = meta.totalChunks || 0;
    const fileName = meta.fileName || `document_${fileId}.pdf`;
    const mimeType = meta.fileType || 'application/octet-stream';

    // Retrieve and concatenate all binary chunks
    const chunkBuffers: Buffer[] = [];
    for (let i = 0; i < totalChunks; i++) {
      const chunkDoc = await getDoc(doc(db, 'print_file_chunks', `${fileId}_chunk_${i}`));
      if (chunkDoc.exists()) {
        const chunkData = chunkDoc.data();
        if (chunkData.chunkBytes) {
          const u8 = chunkData.chunkBytes.toUint8Array();
          chunkBuffers.push(Buffer.from(u8));
        }
      }
    }

    if (chunkBuffers.length === 0) {
      return res.status(404).json({ error: 'No binary chunks available for this file' });
    }

    const fullBuffer = Buffer.concat(chunkBuffers);

    // Set standard binary download & streaming headers
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Length', fullBuffer.length);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    res.setHeader('Accept-Ranges', 'bytes');

    res.send(fullBuffer);
  } catch (err: any) {
    console.error('File stream error:', err);
    res.status(500).json({ error: 'Failed to stream cloud file', details: err.message });
  }
});

// =========================================================================
// 5. READY-TO-USE SQLITE DDL SCHEMA FOR DESKTOP & MOBILE APPS
// =========================================================================
app.get('/api/sqlite/schema', (req, res) => {
  const schemaPath = path.join(process.cwd(), 'src/types/sync.ts');
  let ddl = '-- SQLite 3 DDL for Prisha Stationery Printing Manager';
  try {
    if (fs.existsSync(schemaPath)) {
      const content = fs.readFileSync(schemaPath, 'utf8');
      const match = content.match(/SQLITE_SCHEMA_DDL = `([\s\S]*?)`;/);
      if (match) ddl = match[1];
    }
  } catch (e) {}

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(ddl);
});

// =========================================================================
// 6. VITE MIDDLEWARE (DEV) & STATIC SERVING (PROD)
// =========================================================================
async function start() {
  const distPath = path.join(process.cwd(), 'dist');
  const isProduction = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: false
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`Prisha Stationery Multi-Platform Server active on http://${HOST}:${PORT}`);
  });

  process.on('SIGTERM', () => {
    console.log('SIGTERM signal received: closing HTTP server');
    server.close(() => {
      console.log('HTTP server closed');
      process.exit(0);
    });
  });
}

start();
