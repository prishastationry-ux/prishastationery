import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import {
  ShoppingCart,
  Trash2,
  Phone,
  Lock,
  Unlock,
  Printer,
  Search,
  FileText,
  Sparkles,
  LogOut,
  Image as ImageIcon,
  Settings,
  Bell,
  Edit3,
  X,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Package,
  Layers,
  MapPin,
  Clock,
  User,
  Users,
  Plus,
  Minus,
  Check,
  Zap,
  ArrowRight,
  TrendingUp,
  Tag,
  Store,
  ChevronRight,
  Camera,
  Upload,
  BarChart3,
  Download,
  Receipt,
  Truck,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Filter,
  Server,
  Share2,
  Newspaper,
  Heart,
  ArrowDownUp,
  ArrowUp,
  ArrowDown,
  Calculator,
  Smartphone,
  Building,
  Building2,
  RefreshCw,
  ShoppingBag,
  Landmark,
  Database,
  Globe
} from 'lucide-react';

import { ProductItem, CartItem, OrderRecord, StoreSettings, BusinessStats, ExpenseRecord, PurchaseRecord, TrashRecord, PrintJobRecord, PrintJobFile, BillItem, BankAccountEntry, ShopBillRecord, OnlineServiceJob, OnlineServiceExpense } from './types';
import { DEFAULT_STORE_SETTINGS, INITIAL_PRODUCTS, INITIAL_STATS, INITIAL_ORDERS, INITIAL_PRINT_JOBS } from './data';
import { InvoiceModal } from './components/InvoiceModal';
import { CartDrawer } from './components/CartDrawer';
import { ImageCropModal } from './components/ImageCropModal';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { OrderTrackingModal } from './components/OrderTrackingModal';
import { TrashModal } from './components/TrashModal';
import { BillSettingsModal } from './components/BillSettingsModal';
import { ConfirmDeleteModal, DeleteTargetInfo } from './components/ConfirmDeleteModal';
import { MultiPlatformSyncModal } from './components/MultiPlatformSyncModal';
import { RojmelKhataModal } from './components/RojmelKhataModal';
import { CaAuditModal } from './components/CaAuditModal';
import { DailyCashClosingModal } from './components/DailyCashClosingModal';
import { StoreSettingsModal } from './components/StoreSettingsModal';
import { XeroxOrderWidget } from './components/XeroxOrderWidget';
import { AdminPrintJobsModal } from './components/AdminPrintJobsModal';
import { OnlineOrdersModal } from './components/OnlineOrdersModal';
import { OnlineServicesPortal } from './components/OnlineServicesPortal';
import { BankCurrentAccountModal } from './components/BankCurrentAccountModal';
import { ShopRentAndBillsModal } from './components/ShopRentAndBillsModal';
import { CustomerUploadQrModal } from './components/CustomerUploadQrModal';
import GemBillGeneratorModal from './components/GemBillGeneratorModal';
import MultiQuotationModal from './components/MultiQuotationModal';
import { BannerSlider } from './components/BannerSlider';
import { StoryWidget } from './components/StoryWidget';
import { ProductDetailModal } from './components/ProductDetailModal';
import { StockPopupModal } from './components/StockPopupModal';
import { AddStockBatchModal } from './components/AddStockBatchModal';
import { PosProductPickerModal } from './components/PosProductPickerModal';
import { BusinessReportsModal, ReportTab } from './components/BusinessReportsModal';
import { CustomerHistoryModal } from './components/CustomerHistoryModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { getItemReviewStats } from './utils/reviewHelper';
import { RojmelEntry, KhataAccount, KhataTransaction } from './types';
import { useFirebaseSync, isQuotaExhausted, handleQuotaError, getDeletedIds, saveDeletedIds, removeDeletedId, executeBatchedFirestoreWrites, forceCloudSyncAll, clearAllDeletedIds, safeLocalStorageSet, mergeProductsByTimestamp } from './hooks/useFirebaseSync';
import { idbSet } from './lib/idbStore';
import { fmtCurrencyClean, fmtFixed, safeNum } from './lib/numberUtils';
import { recordStockChanges } from './lib/stockLedger';
import {
  deleteFileFromCloudStorage,
  downloadFileSafely,
  saveFileToCloudStorage,
  getFileFromCloudStorage,
  isCorruptedOrNeedsFetch,
  formatFileSize,
  markCloudFileAsDeleted,
  getDeletedCloudFileIds,
  isPurgedOrDeletedCloudFile
} from './lib/fileStorage';
import { collection, onSnapshot, doc, setDoc, getDoc, deleteDoc } from 'firebase/firestore';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { db, auth, ADMIN_EMAIL, isAdminAuthUser, signInAdminWithGoogle, signOutAdmin } from './lib/firebase';
import { getDefaultLeftLogoSvg, getDefaultRightLogoSvg } from './lib/invoiceUtils';
import { detectHsnAndGst, HSN_SAC_DIRECTORY } from './lib/gstHsnMaster';
import {
  syncProductImagesToCloud,
  fetchProductImagesFromCloud,
  mergeProductImagesIntoList,
  isValidImageStr
} from './lib/productImageSync';

export const STANDARD_PRODUCT_UNITS = [
  { id: 'નંગ', label: '📦 નંગ (Pcs)', short: 'નંગ' },
  { id: 'પેકેટ', label: '🛍️ પેકેટ (Pkt)', short: 'પેકેટ' },
  { id: 'સેટ', label: '🎁 સેટ (Set)', short: 'સેટ' },
  { id: 'રીમ', label: '📄 રીમ (Ream)', short: 'રીમ' },
  { id: 'બોક્સ', label: '📦 બોક્સ (Box)', short: 'બોક્સ' },
  { id: 'કિલો', label: '⚖️ કિલો (Kg)', short: 'કિલો' },
  { id: 'ગ્રામ', label: '⚖️ ગ્રામ (Gm)', short: 'ગ્રામ' },
  { id: 'ડઝન', label: '📏 ડઝન (Doz)', short: 'ડઝન' },
  { id: 'લીટર', label: '💧 લીટર (Ltr)', short: 'લીટર' },
  { id: 'મીટર', label: '📐 મીટર (Mtr)', short: 'મીટર' },
  { id: 'પેજ', label: '📄 પેજ (Page)', short: 'પેજ' },
  { id: 'સેવા', label: '⚡ સેવા (Job)', short: 'સેવા' }
];

export default function App() {
  // Global cloud print files uploaded by mobile/remote customers
  const [cloudPrintFiles, setCloudPrintFiles] = useState<any[]>([]);

  // Order file viewer state
  const [viewingOrderFile, setViewingOrderFile] = useState<{
    id?: string;
    fileName: string;
    fileDataUrl?: string;
    fileSize?: number;
    customerName?: string;
    invoiceNo?: string;
  } | null>(null);
  const [orderFileLoading, setOrderFileLoading] = useState(false);
  const [orderFileProgress, setOrderFileProgress] = useState(0);
  const [orderFileBlobUrl, setOrderFileBlobUrl] = useState<string | null>(null);
  // Navigation View: Default to 'customer' for all visitors
  const [activeTab, setActiveTab] = useState<'customer' | 'admin' | 'gst_bill' | 'purchase' | 'expenses' | 'settings' | 'portal'>('customer');
  
  // Admin Password & Lock State (Default: Bharat@1994)
  const [isAdminUnlocked, setIsAdminUnlocked] = useState<boolean>(false);
  const [firebaseAdminUser, setFirebaseAdminUser] = useState<FirebaseUser | null>(null);
  const [isGoogleLoginBusy, setIsGoogleLoginBusy] = useState<boolean>(false);
  const isFirebaseAdmin = isAdminAuthUser(firebaseAdminUser);
  const [showPasswordModal, setShowPasswordModal] = useState<boolean>(false);
  const [enteredPassword, setEnteredPassword] = useState<string>('');
  const [showPasswordText, setShowPasswordText] = useState<boolean>(false);
  const [passwordError, setPasswordError] = useState<string>('');
  const [showCostPrices, setShowCostPrices] = useState<boolean>(false);
  const [pendingImportData, setPendingImportData] = useState<any | null>(null);

  // Store Settings (Full editable from Admin)
  const [storeSettings, setStoreSettings] = useFirebaseSync<StoreSettings>('storeSettings', 'prisha_store_settings_v4', DEFAULT_STORE_SETTINGS);

  const saveSettingsToServer = (updated: StoreSettings) => {
    fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings: updated })
    }).catch(() => {});
  };

  const updateStoreSettings = (updater: Partial<StoreSettings> | ((prev: StoreSettings) => StoreSettings)) => {
    setStoreSettings(prev => {
      const rawNext = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
      const now = Date.now();
      const logoFields: Array<keyof StoreSettings> = ['leftLogoUrl', 'rightLogoUrl', 'bannerImageUrl', 'customQrUrl', 'signatureUrl'];
      let explicitlyCleared = false;
      for (const f of logoFields) {
        if (isValidImageStr(prev[f]) && rawNext[f] === '') {
          explicitlyCleared = true;
        }
      }
      const next: StoreSettings = {
        ...rawNext,
        updatedAt: now,
        ...(explicitlyCleared ? { logosClearedAt: now } : {})
      };
      saveSettingsToServer(next);
      return next;
    });
  };

  // Sync store settings with Server Disk Storage (only update when server actually has newer data or missing logos)
  useEffect(() => {
    const fetchSettings = () => {
      fetch('/api/settings')
        .then(res => res.json())
        .then(result => {
          if (result?.success && result.settings && typeof result.settings === 'object') {
            const srv = result.settings as StoreSettings;
            setStoreSettings(prev => {
              const prevTs = prev.updatedAt || 0;
              const srvTs = srv.updatedAt || 0;
              const logoFields: Array<keyof StoreSettings> = ['leftLogoUrl', 'rightLogoUrl', 'bannerImageUrl', 'customQrUrl', 'signatureUrl'];

              let hasMissingMediaFromServer = false;
              for (const f of logoFields) {
                if (!isValidImageStr(prev[f]) && isValidImageStr(srv[f])) {
                  hasMissingMediaFromServer = true;
                }
              }

              // Skip updating (and avoid triggering a redundant Firestore write!) if nothing meaningful is newer
              if (!hasMissingMediaFromServer && srvTs <= prevTs) {
                return prev;
              }

              const merged: StoreSettings = srvTs > prevTs ? { ...prev, ...srv } : { ...prev };
              for (const f of logoFields) {
                if (isValidImageStr(prev[f]) && !isValidImageStr(srv[f])) {
                  if ((srv.logosClearedAt || 0) <= prevTs) {
                    (merged as any)[f] = prev[f];
                  }
                } else if (!isValidImageStr(merged[f]) && isValidImageStr(srv[f])) {
                  (merged as any)[f] = srv[f];
                }
              }
              return merged;
            });
          }
        })
        .catch(() => {});
    };
    fetchSettings();
    const settingsInterval = setInterval(fetchSettings, 60000);
    return () => clearInterval(settingsInterval);
  }, []);

  // Dedicated In-App Secondary Password Security Verification Modal
  const [securityModalState, setSecurityModalState] = useState<{
    isOpen: boolean;
    title: string;
    subtitle?: string;
    onSuccess: () => void;
  } | null>(null);
  const [securityPasswordInput, setSecurityPasswordInput] = useState<string>('');
  const [securityPasswordShow, setSecurityPasswordShow] = useState<boolean>(false);
  const [securityPasswordError, setSecurityPasswordError] = useState<string>('');

  const verifySecondaryPassword = (input: string) => {
    if (!input) return false;
    const trimmed = input.trim();
    const mainPass = (storeSettings.adminPassword || 'Bharat@1994').trim();
    // Passwords requested by user: main login password, 0123, 2626, Prisha@2024, plus custom
    const defaultAllowed = ['0123', '2626', 'Prisha@2024'];
    const customAllowed = (storeSettings.secondaryPasswords || []).map(p => String(p).trim());
    const allowed = [mainPass, ...defaultAllowed, ...customAllowed];
    return allowed.includes(trimmed);
  };

  const promptSecurityPassword = (title: string, subtitle: string, onSuccess: () => void) => {
    setSecurityPasswordInput('');
    setSecurityPasswordShow(false);
    setSecurityPasswordError('');
    setSecurityModalState({
      isOpen: true,
      title,
      subtitle,
      onSuccess
    });
  };

  const handleSecurityPasswordSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (verifySecondaryPassword(securityPasswordInput)) {
      const callback = securityModalState?.onSuccess;
      setSecurityModalState(null);
      setSecurityPasswordInput('');
      setSecurityPasswordError('');
      if (callback) callback();
    } else {
      setSecurityPasswordError('❌ ખોટો પાસવર્ડ! કૃપા કરીને સાચો પાસવર્ડ દાખલ કરો (દા.ત. 0123, 2626, Prisha@2024).');
    }
  };

  const handleToggleCostPrices = () => {
    if (showCostPrices) {
      setShowCostPrices(false);
      showToast('🔒 ખરીદ ભાવ છુપાવ્યા');
    } else {
      promptSecurityPassword(
        'ખરીદ ભાવ જોવા માટે પાસવર્ડ',
        'દરેક પ્રોડક્ટના ખરીદ ભાવ (Cost Price) અનલૉક કરવા પાસવર્ડ દાખલ કરો',
        () => {
          setShowCostPrices(true);
          showToast('🔓 ખરીદ ભાવ હવે દેખાય છે');
        }
      );
    }
  };

  // Multi-Platform Sync State
  const [showMultiPlatformSyncModal, setShowMultiPlatformSyncModal] = useState<boolean>(false);

  // Order Tracking & Admin Order Management States
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [viewingScreenshot, setViewingScreenshot] = useState<string | null>(null);
  const [adminOrderFilter, setAdminOrderFilter] = useState<'pending' | 'completed' | 'online' | 'counter' | 'all'>('pending');

  // Trash / Recycle Bin State (100% separate per shop!)
  const [showTrashModal, setShowTrashModal] = useState<boolean>(false);
  const [trashList, setTrashList] = useFirebaseSync<TrashRecord[]>('trash', 'prisha_trash_v4', []);
  const [professionalTrashList, setProfessionalTrashList] = useFirebaseSync<TrashRecord[]>('mishwa_v1_trash', 'prisha_mishwa_v1_trash', []);

  // Business Reports & Bazaar Market Print Sheet Modal State
  const [showBusinessReportsModal, setShowBusinessReportsModal] = useState<boolean>(false);
  const [businessReportsInitialTab, setBusinessReportsInitialTab] = useState<ReportTab>('sales');
  const [showCustomerHistoryModal, setShowCustomerHistoryModal] = useState<boolean>(false);
  const [customerHistoryInitialQuery, setCustomerHistoryInitialQuery] = useState<string>('');
  const [selectedStatsYear, setSelectedStatsYear] = useState<string>(() => {
    return `cal:${new Date().getFullYear()}`;
  });

  // Bill Settings & Customization Modal State
  const [showBillSettingsModal, setShowBillSettingsModal] = useState<boolean>(false);

  // In-App Confirm Delete Modal State (Works 100% reliably in all browsers/iframes)
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<DeleteTargetInfo | null>(null);


  // SHOP & STORE MODE: 'general' (General Store) vs 'professional' ('Prisha' Professional Shop - 100% independent clean v2 store starting at 0!)
  const [activeShopMode, setActiveShopMode] = useState<'general' | 'professional'>('general');
  const [showPrishaLoginModal, setShowPrishaLoginModal] = useState<boolean>(false);
  const [prishaLoginPassword, setPrishaLoginPassword] = useState<string>('');
  const [prishaLoginError, setPrishaLoginError] = useState<string>('');

  const [activeStoreMode, setActiveStoreMode] = useState<'regular' | 'gst'>('regular');

  // General Store Products & GST Store Products (UNTOUCHED!)
  const [posItems, setPosItems, isPosSyncing, lastPosSync, isPosWriting] = useFirebaseSync<ProductItem[]>('products', 'prisha_products_v4', INITIAL_PRODUCTS);
  const [gstPosItems, setGstPosItems] = useFirebaseSync<ProductItem[]>('gst_products', 'prisha_gst_products_v1', []);

  // Mishwa Stationery (2nd Shop) Independent Store Products & Inventory (FRESH mishwa_v1 KEYS, ALWAYS STARTS AT 0!)
  const [professionalPosItems, setProfessionalPosItems] = useFirebaseSync<ProductItem[]>('mishwa_v1_products', 'prisha_mishwa_v1_products', []);
  const [professionalGstPosItems, setProfessionalGstPosItems] = useFirebaseSync<ProductItem[]>('mishwa_v1_gst_products', 'prisha_mishwa_v1_gst_products', []);

  // Business Statistics State (100% separate per shop)
  const [stats, setStats] = useFirebaseSync<BusinessStats>('stats', 'prisha_stats_v4', INITIAL_STATS);
  const [professionalStats, setProfessionalStats] = useFirebaseSync<BusinessStats>('mishwa_v1_stats', 'prisha_mishwa_v1_stats', INITIAL_STATS);
  const currentStats = (activeShopMode === 'professional' ? professionalStats : stats) || INITIAL_STATS;
  const getActiveStatsSetter = () => activeShopMode === 'professional' ? setProfessionalStats : setStats;

  // Orders & Invoices State (Prisha vs Mishwa vs GST - 100% isolated, Mishwa starts at 0!)
  const [orders, setOrders] = useFirebaseSync<OrderRecord[]>('orders', 'prisha_orders_v4', INITIAL_ORDERS);
  const [gstOrders, setGstOrders] = useFirebaseSync<OrderRecord[]>('gst_orders', 'prisha_gst_orders_v1', []);
  const [professionalOrders, setProfessionalOrders] = useFirebaseSync<OrderRecord[]>('mishwa_v1_orders', 'prisha_mishwa_v1_orders', []);
  const [professionalGstOrders, setProfessionalGstOrders] = useFirebaseSync<OrderRecord[]>('mishwa_v1_gst_orders', 'prisha_mishwa_v1_gst_orders', []);

  // Active Getters & Setters for Admin & POS Actions
  const currentPosItems = (activeShopMode === 'professional'
    ? (activeStoreMode === 'gst' ? professionalGstPosItems : professionalPosItems)
    : (activeStoreMode === 'gst' ? gstPosItems : posItems)) || [];

  const currentOrders = (activeShopMode === 'professional'
    ? (activeStoreMode === 'gst' ? professionalGstOrders : professionalOrders)
    : (activeStoreMode === 'gst' ? gstOrders : orders)) || [];

  const currentTrashList = (activeShopMode === 'professional' ? professionalTrashList : trashList) || [];
  const currentTrashLocalKey = activeShopMode === 'professional' ? 'prisha_mishwa_v1_trash' : 'prisha_trash_v4';
  const getActiveTrashSetter = () => activeShopMode === 'professional' ? setProfessionalTrashList : setTrashList;

  const currentOrderCollection = activeShopMode === 'professional'
    ? (activeStoreMode === 'gst' ? 'mishwa_v1_gst_orders' : 'mishwa_v1_orders')
    : (activeStoreMode === 'gst' ? 'gst_orders' : 'prisha_orders_v4');

  const currentOrderLocalKey = activeShopMode === 'professional'
    ? (activeStoreMode === 'gst' ? 'prisha_mishwa_v1_gst_orders' : 'prisha_mishwa_v1_orders')
    : (activeStoreMode === 'gst' ? 'prisha_gst_orders_v1' : 'prisha_orders_v4');

  const currentProductCollection = activeShopMode === 'professional'
    ? (activeStoreMode === 'gst' ? 'mishwa_v1_gst_products' : 'mishwa_v1_products')
    : (activeStoreMode === 'gst' ? 'gst_products' : 'prisha_products_v4');

  const currentProductLocalKey = activeShopMode === 'professional'
    ? (activeStoreMode === 'gst' ? 'prisha_mishwa_v1_gst_products' : 'prisha_mishwa_v1_products')
    : (activeStoreMode === 'gst' ? 'prisha_gst_products_v1' : 'prisha_products_v4');

  const currentExpensesLocalKey = activeShopMode === 'professional' ? 'prisha_mishwa_v1_expenses' : 'prisha_expenses_v5';
  const currentPurchasesLocalKey = activeShopMode === 'professional' ? 'prisha_mishwa_v1_purchases' : 'prisha_purchases_v5';
  const currentRojmelLocalKey = activeShopMode === 'professional' ? 'prisha_mishwa_v1_rojmel' : 'prisha_rojmel_v1';
  const currentKhataAccountsLocalKey = activeShopMode === 'professional' ? 'prisha_mishwa_v1_khata_accounts' : 'prisha_khata_accounts_v2';
  const currentKhataTxLocalKey = activeShopMode === 'professional' ? 'prisha_mishwa_v1_khata_tx' : 'prisha_khata_tx_v1';
  const currentBankEntriesLocalKey = activeShopMode === 'professional' ? 'prisha_mishwa_v1_bank_entries' : 'prisha_bank_entries_v1';
  const currentShopBillsLocalKey = activeShopMode === 'professional' ? 'prisha_mishwa_v1_shop_bills' : 'prisha_shop_bills_v1';

  const currentStoreLabel = activeShopMode === 'professional'
    ? (activeStoreMode === 'gst' ? '🏢 Prisha GST' : '🏢 Prisha')
    : (activeStoreMode === 'gst' ? '🏛️ Prisha GST (મેઈન)' : '🏪 Prisha સ્ટેશનરી (મેઈન)');

  const storeFileSlug = activeShopMode === 'professional'
    ? (activeStoreMode === 'gst' ? 'Prisha_GST' : 'Prisha')
    : (activeStoreMode === 'gst' ? 'Prisha_Main_GST' : 'Prisha_Main');

  const activeStoreSettings: StoreSettings = storeSettings;

  const isMainGeneralRegularStore = activeShopMode === 'general' && activeStoreMode === 'regular';

  const getActivePosSetter = () => {
    if (activeShopMode === 'professional') {
      return activeStoreMode === 'gst' ? setProfessionalGstPosItems : setProfessionalPosItems;
    }
    return activeStoreMode === 'gst' ? setGstPosItems : setPosItems;
  };

  const getActiveOrdersSetter = () => {
    if (activeShopMode === 'professional') {
      return activeStoreMode === 'gst' ? setProfessionalGstOrders : setProfessionalOrders;
    }
    return activeStoreMode === 'gst' ? setGstOrders : setOrders;
  };

  // Safely POST product list to local/AI-Studio server disk (silently ignored on static hosts like Netlify/Vercel)
  const safeJsonPostProductsBulk = (products: ProductItem[]) => {
    fetch('/api/products/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ products })
    }).catch(() => {});
  };

  // Master Persistence Engine: STRICTLY isolated to the ACTIVE store (General / General GST / Professional / Professional GST)
  const persistProductChanges = (updatedProducts: ProductItem[], deletedId?: string, forceSyncImages = false) => {
    const finalProducts = deletedId ? updatedProducts.filter(p => p && p.id !== deletedId) : updatedProducts;

    if (deletedId) {
      saveDeletedIds(currentProductLocalKey, deletedId);
    }

    getActivePosSetter()(finalProducts);
    safeLocalStorageSet(currentProductLocalKey, finalProducts);
    safeLocalStorageSet(`${currentProductLocalKey}_backup`, finalProducts);
    safeLocalStorageSet(`${currentProductLocalKey}_locked`, finalProducts);
    idbSet(currentProductLocalKey, finalProducts).catch(() => {});

    // Only the main General Regular store owns the shared cloud photo shards and master_products.json on disk
    if (isMainGeneralRegularStore) {
      syncProductImagesToCloud(finalProducts, forceSyncImages).catch(() => {});
      safeJsonPostProductsBulk(finalProducts);
    }
  };

  // Unified Inventory Update Helper: ALWAYS stamps updatedAt, logs stock changes per store, and updates ONLY the active store
  const applyInventoryUpdate = (
    updaterFn: (prev: ProductItem[]) => ProductItem[],
    auditMeta?: { reason: string; refNo?: string }
  ) => {
    const nowTs = Date.now();
    const prevSnapshot = currentPosItems;
    const prevById = new Map(prevSnapshot.map(p => [p.id, p]));

    const rawNext = updaterFn(prevSnapshot);
    const changes: Array<{ productId: string; productName: string; oldStock: number | string; newStock: number | string; delta: number; reason: string; refNo?: string }> = [];

    const nextList = rawNext.map(item => {
      if (!item || !item.id) return item;
      const old = prevById.get(item.id);
      if (!old) return item;

      const stockChanged = old.stock !== item.stock;
      const anyChanged =
        stockChanged ||
        old.price !== item.price ||
        old.mrp !== item.mrp ||
        old.discountPercent !== item.discountPercent ||
        old.costPrice !== item.costPrice ||
        old.unit !== item.unit ||
        old.bulkPricing !== item.bulkPricing;

      if (stockChanged && auditMeta) {
        const oldNum = typeof old.stock === 'number' ? old.stock : (Number(old.stock) || 0);
        const newNum = typeof item.stock === 'number' ? item.stock : (Number(item.stock) || 0);
        changes.push({
          productId: item.id,
          productName: item.nameGu || item.nameEn || item.id,
          oldStock: old.stock,
          newStock: item.stock,
          delta: newNum - oldNum,
          reason: auditMeta.reason,
          refNo: auditMeta.refNo
        });
      }

      if (anyChanged) {
        return { ...item, updatedAt: nowTs };
      }
      return item;
    });

    if (changes.length > 0) {
      recordStockChanges(changes, currentProductLocalKey);
    }

    getActivePosSetter()(nextList);

    if (isMainGeneralRegularStore) {
      safeJsonPostProductsBulk(nextList);
    }
  };

  // Automatically fetch master products from server disk & hydrate sharded cloud product photos on mount
  useEffect(() => {
    const INITIAL_IDS = new Set(INITIAL_PRODUCTS.map(p => p.id));

    const hydrateAllPhotos = async () => {
      try {
        const { imageMap, totalImages } = await fetchProductImagesFromCloud();
        if (totalImages > 0 && Object.keys(imageMap).length > 0) {
          setPosItems(prev => {
            const { updatedProducts, changedCount } = mergeProductImagesIntoList(prev, imageMap);
            if (changedCount === 0) return prev;
            safeLocalStorageSet('prisha_products_v4', updatedProducts);
            safeLocalStorageSet('prisha_products_v4_backup', updatedProducts);
            safeLocalStorageSet('prisha_products_locked', updatedProducts);
            idbSet('prisha_products_v4', updatedProducts).catch(() => {});
            return updatedProducts;
          });
        } else {
          // If cloud shards have 0 images yet, but local storage/IndexedDB HAS images, push them to cloud automatically!
          setPosItems(prev => {
            const localWithImgs = prev.filter(p => p && isValidImageStr(p.imageUrl));
            if (localWithImgs.length > 0) {
              syncProductImagesToCloud(prev).catch(() => {});
            }
            return prev;
          });
        }
      } catch (e) {}
    };

    fetch('/api/products')
      .then(res => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) return null;
        return res.json();
      })
      .then(result => {
        if (result?.success && Array.isArray(result.products) && result.products.length > 0) {
          const serverProds: ProductItem[] = result.products;
          const deletedIds = getDeletedIds('prisha_products_v4');

          setPosItems(prev => {
            // NEVER shrink or delete items from a larger live catalog using server disk fallback!
            if (Array.isArray(prev) && prev.length >= serverProds.length && serverProds.every(sp => prev.some(lp => lp.id === sp.id))) {
              return prev;
            }
            const { merged, changed } = mergeProductsByTimestamp(prev, serverProds, deletedIds);
            if (!changed) return prev;
            safeLocalStorageSet('prisha_products_v4', merged);
            safeLocalStorageSet('prisha_products_v4_backup', merged);
            safeLocalStorageSet('prisha_products_v4_locked', merged);
            return merged as ProductItem[];
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        hydrateAllPhotos();
      });
  }, []);

  // Online Print Jobs & Customer Uploaded Documents (100% separate per shop)
  const [printJobs, setPrintJobs] = useFirebaseSync<PrintJobRecord[]>('printJobs', 'prisha_print_jobs_v1', INITIAL_PRINT_JOBS);
  const [professionalPrintJobs, setProfessionalPrintJobs] = useFirebaseSync<PrintJobRecord[]>('mishwa_v1_print_jobs', 'prisha_mishwa_v1_print_jobs', []);
  const currentPrintJobs = (activeShopMode === 'professional' ? professionalPrintJobs : printJobs) || [];
  const getActivePrintJobsSetter = () => activeShopMode === 'professional' ? setProfessionalPrintJobs : setPrintJobs;

  const [showPrintJobsModal, setShowPrintJobsModal] = useState<boolean>(false);
  const [showOnlineOrdersModal, setShowOnlineOrdersModal] = useState<boolean>(false);
  const [showCustomerUploadQrModal, setShowCustomerUploadQrModal] = useState<boolean>(false);
  const [showBankCurrentAccountModal, setShowBankCurrentAccountModal] = useState<boolean>(false);

  // Shop Rent, Light Bill, Staff Salary & Overhead Ledger (100% separate per shop)
  const [shopBills, setShopBills] = useFirebaseSync<ShopBillRecord[]>('shop_bills', 'prisha_shop_bills_v1', []);
  const [professionalShopBills, setProfessionalShopBills] = useFirebaseSync<ShopBillRecord[]>('mishwa_v1_shop_bills', 'prisha_mishwa_v1_shop_bills', []);
  const currentShopBills = (activeShopMode === 'professional' ? professionalShopBills : shopBills) || [];
  const getActiveShopBillsSetter = () => activeShopMode === 'professional' ? setProfessionalShopBills : setShopBills;
  const [showShopRentModal, setShowShopRentModal] = useState<boolean>(false);

  // Bank & Current Account Ledger (100% separate per shop)
  const [bankEntries, setBankEntries] = useFirebaseSync<BankAccountEntry[]>('bank_entries', 'prisha_bank_entries_v1', []);
  const [professionalBankEntries, setProfessionalBankEntries] = useFirebaseSync<BankAccountEntry[]>('mishwa_v1_bank_entries', 'prisha_mishwa_v1_bank_entries', []);

  // Expenses & Purchases (Prisha vs Mishwa - 100% separate!)
  const [expenses, setExpenses] = useFirebaseSync<ExpenseRecord[]>('expenses', 'prisha_expenses_v5', []);
  const [professionalExpenses, setProfessionalExpenses] = useFirebaseSync<ExpenseRecord[]>('mishwa_v1_expenses', 'prisha_mishwa_v1_expenses', []);
  const currentExpenses = (activeShopMode === 'professional' ? professionalExpenses : expenses) || [];
  const getActiveExpensesSetter = () => activeShopMode === 'professional' ? setProfessionalExpenses : setExpenses;

  const [purchases, setPurchases] = useFirebaseSync<PurchaseRecord[]>('purchases', 'prisha_purchases_v5', []);
  const [professionalPurchases, setProfessionalPurchases] = useFirebaseSync<PurchaseRecord[]>('mishwa_v1_purchases', 'prisha_mishwa_v1_purchases', []);
  const currentPurchases = (activeShopMode === 'professional' ? professionalPurchases : purchases) || [];
  const getActivePurchasesSetter = () => activeShopMode === 'professional' ? setProfessionalPurchases : setPurchases;

  // Rojmel (Daily Income/Expense) & Khata (Customer & Supplier Ledger) ERP States (100% separate!)
  const [showRojmelModal, setShowRojmelModal] = useState<boolean>(false);
  const [showCaAuditModal, setShowCaAuditModal] = useState<boolean>(false);
  const [showDailyCashClosingModal, setShowDailyCashClosingModal] = useState<boolean>(false);
  const [showStoreSettingsModal, setShowStoreSettingsModal] = useState<boolean>(false);
  const [showGemBillModal, setShowGemBillModal] = useState<boolean>(false);
  const [showMultiQuotationModal, setShowMultiQuotationModal] = useState<boolean>(false);
  const [showStockPopupModal, setShowStockPopupModal] = useState<boolean>(false);
  const [stockBatchProduct, setStockBatchProduct] = useState<ProductItem | null>(null);
  const [selectedProductForModal, setSelectedProductForModal] = useState<ProductItem | null>(null);

  const [rojmelEntries, setRojmelEntries] = useFirebaseSync<RojmelEntry[]>('rojmel', 'prisha_rojmel_v1', []);
  const [professionalRojmelEntries, setProfessionalRojmelEntries] = useFirebaseSync<RojmelEntry[]>('mishwa_v1_rojmel', 'prisha_mishwa_v1_rojmel', []);
  const currentRojmel = (activeShopMode === 'professional' ? professionalRojmelEntries : rojmelEntries) || [];
  const getActiveRojmelSetter = () => activeShopMode === 'professional' ? setProfessionalRojmelEntries : setRojmelEntries;
  const currentBankEntries = (activeShopMode === 'professional' ? professionalBankEntries : bankEntries) || [];
  const getActiveBankEntriesSetter = () => activeShopMode === 'professional' ? setProfessionalBankEntries : setBankEntries;
  const [khataAccounts, setKhataAccounts] = useFirebaseSync<KhataAccount[]>('khata_accounts', 'prisha_khata_accounts_v2', []);
  const [khataTransactions, setKhataTransactions] = useFirebaseSync<KhataTransaction[]>('khata_tx', 'prisha_khata_tx_v1', []);
  const [professionalKhataAccounts, setProfessionalKhataAccounts] = useFirebaseSync<KhataAccount[]>('mishwa_v1_khata_accounts', 'prisha_mishwa_v1_khata_accounts', []);
  const [professionalKhataTransactions, setProfessionalKhataTransactions] = useFirebaseSync<KhataTransaction[]>('mishwa_v1_khata_tx', 'prisha_mishwa_v1_khata_tx', []);

  const currentKhataAccounts = (activeShopMode === 'professional' ? professionalKhataAccounts : khataAccounts) || [];
  const currentKhataTransactions = (activeShopMode === 'professional' ? professionalKhataTransactions : khataTransactions) || [];

  const getActiveKhataAccountsSetter = () => activeShopMode === 'professional' ? setProfessionalKhataAccounts : setKhataAccounts;
  const getActiveKhataTransactionsSetter = () => activeShopMode === 'professional' ? setProfessionalKhataTransactions : setKhataTransactions;
  
  // Standalone Online Services / CSC Portal State (સ્ટેશનરીથી સંપૂર્ણ અલગ ખાતું & રોજમેળ)
  const [onlineServicesJobs, setOnlineServicesJobs] = useFirebaseSync<OnlineServiceJob[]>('online_services_jobs', 'prisha_online_jobs_v1', []);
  const [onlineServicesExpenses, setOnlineServicesExpenses] = useFirebaseSync<OnlineServiceExpense[]>('online_services_expenses', 'prisha_online_expenses_v1', []);

  const [showAdminMenuDropdown, setShowAdminMenuDropdown] = useState<boolean>(false);

  // Search & Filter Category
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortOption, setSortOption] = useState<'default' | 'price_low' | 'price_high' | 'latest' | 'wishlist' | 'reviews_high'>('default');
  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('prisha_wishlist');
      return stored ? JSON.parse(stored) : [];
    } catch { return []; }
  });

  const [adminUnreadOrdersCount, setAdminUnreadOrdersCount] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('prisha_admin_unread_count');
      return saved ? Number(saved) : 0;
    } catch { return 0; }
  });

  useEffect(() => {
    try {
      localStorage.setItem('prisha_admin_unread_count', String(adminUnreadOrdersCount));
    } catch {}
  }, [adminUnreadOrdersCount]);

  useEffect(() => {
    localStorage.setItem('prisha_wishlist', JSON.stringify(wishlist));
  }, [wishlist]);

  // Clean up the 2 test expenses and 1 purchase bill ONLY if actually present (saves Firestore write quota!)
  useEffect(() => {
    const cleanExpenses = (expenses || []).filter(
      e =>
        e &&
        e.title !== 'દુકાન ચા-નાસ્તો' &&
        e.title !== 'લાઈટ બિલ / ઇન્ટરનેટ' &&
        !e.title?.includes('ચા-નાસ્તો') &&
        !e.title?.includes('લાઈટ બિલ') &&
        !(e.amount === 120 && e.category === 'દૈનિક ખર્ચ') &&
        !(e.amount === 450 && e.category === 'યુટિલિટી')
    );
    if (cleanExpenses.length !== (expenses || []).length) {
      setExpenses(cleanExpenses);
    }

    const cleanPurchases = (purchases || []).filter(
      p => p && p.billNo !== 'PUR-1' && p.totalAmount > 0 && p.supplierName !== 'ટેસ્ટ સપ્લાયર'
    );
    if (cleanPurchases.length !== (purchases || []).length) {
      setPurchases(cleanPurchases);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // MAINTENANCE MODE AUTO-SCHEDULE LOGIC
  useEffect(() => {
    if (!storeSettings.autoMaintenanceEnabled) return;
    
    const checkMaintenance = () => {
      const now = new Date();
      const hour = now.getHours();
      const mins = now.getMinutes();
      const currentTime = hour * 60 + mins;
      
      // Afternoon: 14:00 - 14:30 (840 - 870)
      const isAfternoon = currentTime >= 840 && currentTime < 870;
      // Night: 23:00 - 06:00 (1380 - 1440 OR 0 - 360)
      const isNight = currentTime >= 1380 || currentTime < 360;
      
      if (isAfternoon || isNight) {
        if (!storeSettings.maintenanceEnabled) {
          setStoreSettings(prev => ({ ...prev, maintenanceEnabled: true }));
        }
      }
    };
    
    const interval = setInterval(checkMaintenance, 60000);
    checkMaintenance();
    return () => clearInterval(interval);
  }, [storeSettings.autoMaintenanceEnabled, storeSettings.maintenanceEnabled]);

  const toggleWishlist = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setWishlist(prev => {
      if (prev.includes(id)) {
        showToast('💔 પ્રોડક્ટ વિશલિસ્ટમાંથી કાઢી નંખાઈ');
        return prev.filter(wId => wId !== id);
      } else {
        showToast('❤️ પ્રોડક્ટ વિશલિસ્ટમાં ઉમેરાઈ ગઈ');
        return [...prev, id];
      }
    });
  };

  // Auto ERP Real-time Calculations (100% NaN-proof, supports Indian Financial Year April–March & Calendar Year)
  const now = new Date();
  const currentYearNum = now.getFullYear();
  const getFYStartYear = (d: Date) => (d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1);
  const formatFYLabel = (fyStart: number) => `FY ${fyStart}-${String(fyStart + 1).slice(-2)}`;
  const currentFYStart = getFYStartYear(now);

  const startOfDayTs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  // Week & Month time boundaries
  const dWeek = new Date(now);
  dWeek.setDate(dWeek.getDate() - dWeek.getDay());
  const startOfWeekTs = new Date(dWeek.getFullYear(), dWeek.getMonth(), dWeek.getDate()).getTime();
  const startOfMonthTs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  // Month-clamped week start: Ensures 'This Week' never exceeds 'This Month' when a new month begins!
  const startOfMonthWeekTs = Math.max(startOfWeekTs, startOfMonthTs);
  // Rolling 7 days: Captures full rolling 7-day sales even across month boundaries
  const startOf7DaysTs = now.getTime() - 7 * 24 * 60 * 60 * 1000;

  // Previous month range (for instant comparison e.g. December vs January)
  const startOfLastMonthTs = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
  const endOfLastMonthTs = startOfMonthTs;

  const gujaratiMonths = ['જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઓગસ્ટ', 'સપ્ટેમ્બર', 'ઓક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર'];
  const currentMonthName = gujaratiMonths[now.getMonth()];
  const lastMonthName = gujaratiMonths[(now.getMonth() + 11) % 12];

  const productByIdMap = new Map<string, ProductItem>();
  const productByNameMap = new Map<string, ProductItem>();
  const productCodeMap = new Map<string, string>();
  (currentPosItems || []).forEach((p, idx) => {
    if (!p) return;
    if (p.id) productByIdMap.set(p.id, p);
    if (p.nameGu) productByNameMap.set(p.nameGu.trim().toLowerCase(), p);
    if (p.nameEn) productByNameMap.set(p.nameEn.trim().toLowerCase(), p);
    const code = p.itemCode?.trim() || (p.itemCodeNum ? String(p.itemCodeNum).padStart(3, '0') : (p.orderIdx ? String(p.orderIdx).padStart(3, '0') : String(idx + 1).padStart(3, '0')));
    if (p.id) productCodeMap.set(p.id, code);
  });

  const getItemCode = (p: ProductItem, idx = 0): string => {
    if (!p) return '001';
    return productCodeMap.get(p.id) || p.itemCode?.trim() || (p.itemCodeNum ? String(p.itemCodeNum).padStart(3, '0') : String(idx + 1).padStart(3, '0'));
  };

  const getEffectiveCostPrice = (prod: ProductItem, isLoose: boolean): number => {
    const baseCost = Number(prod.costPrice) || 0;
    if (baseCost <= 0) return 0;
    if (!isLoose) return baseCost;
    if (typeof prod.looseCostPrice === 'number' && prod.looseCostPrice > 0) {
      return prod.looseCostPrice;
    }
    const boxPacking = prod.boxPackingQty || 10;
    return baseCost / boxPacking;
  };

  const getOrderProfit = (o: OrderRecord): number => {
    if (typeof o.profit === 'number' && !isNaN(o.profit)) {
      return o.profit;
    }
    let itemsProfit = 0;
    let matchedAnyCost = false;
    (o.items || []).forEach(it => {
      if (!it) return;
      const qty = Number(it.qty) || 0;
      const salePrice = Number(it.price) || 0;
      const cleanName = String(it.name || '').replace(/\s*\(છૂટક\)\s*$/, '').trim().toLowerCase();
      const prod =
        (it.productId ? productByIdMap.get(it.productId) : undefined) ||
        (it.name ? productByNameMap.get(String(it.name).trim().toLowerCase()) : undefined) ||
        (cleanName ? productByNameMap.get(cleanName) : undefined);
      const snapshotCost = safeNum(it.costPrice);
      if (snapshotCost > 0) {
        matchedAnyCost = true;
        itemsProfit += (salePrice - snapshotCost) * qty;
      } else if (prod && typeof prod.costPrice === 'number' && !isNaN(prod.costPrice) && prod.costPrice > 0) {
        matchedAnyCost = true;
        const isLoose = Boolean(it.isLoose || (it.name && String(it.name).includes('(છૂટક)')));
        const unitCost = getEffectiveCostPrice(prod, isLoose);
        itemsProfit += (salePrice - unitCost) * qty;
      }
    });
    const orderDisc = safeNum(o.discount);
    return matchedAnyCost ? Number(fmtFixed(itemsProfit - orderDisc)) : 0;
  };

  let calcTodaySales = 0;
  let calcTodayProfit = 0;
  let calcWeekSales = 0;
  let calcWeekProfit = 0;
  let calc7DaysSales = 0;
  let calc7DaysProfit = 0;
  let calcMonthSales = 0;
  let calcMonthProfit = 0;
  let calcLastMonthSales = 0;
  let calcLastMonthProfit = 0;
  let calcYearSales = 0;
  let calcYearProfit = 0;
  let calcSelectedYearBills = 0;
  const availableCalYearsSet = new Set<number>([currentYearNum]);
  const availableFYStartsSet = new Set<number>([currentFYStart]);

  (currentOrders || []).forEach(o => {
    if (!o || o.orderStatus === 'cancelled') return;
    let time = 0;
    if (o.timestamp && !isNaN(Number(o.timestamp)) && Number(o.timestamp) > 1500000000000) {
      time = Number(o.timestamp);
    }
    if (!time && o.date) {
      const dateStr = String(o.date).trim();
      const m = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
      if (m) {
        const dNum = parseInt(m[1], 10);
        const mNum = parseInt(m[2], 10) - 1;
        const yRaw = parseInt(m[3], 10);
        const yNum = yRaw < 100 ? 2000 + yRaw : yRaw;
        const dt = new Date(yNum, mNum, dNum);
        if (!isNaN(dt.getTime())) time = dt.getTime();
      } else {
        const dt = new Date(dateStr);
        if (!isNaN(dt.getTime())) time = dt.getTime();
      }
    }
    if (!time && o.id && typeof o.id === 'string' && o.id.startsWith('ord-')) {
      const parts = o.id.split('-');
      const parsed = parseInt(parts[1], 10);
      if (!isNaN(parsed) && parsed > 1500000000000) time = parsed;
    }
    if (!time || isNaN(time)) return;

    const orderDateObj = new Date(time);
    const orderYear = orderDateObj.getFullYear();
    const orderFYStart = getFYStartYear(orderDateObj);
    availableCalYearsSet.add(orderYear);
    availableFYStartsSet.add(orderFYStart);

    const orderTotal = Number(o.total || 0);
    const orderProfit = getOrderProfit(o);

    const matchesSelectedPeriod =
      selectedStatsYear === 'all' ||
      (selectedStatsYear.startsWith('fy:') && orderFYStart === Number(selectedStatsYear.slice(3))) ||
      (selectedStatsYear.startsWith('cal:') && orderYear === Number(selectedStatsYear.slice(4)));

    if (!isNaN(orderTotal) && orderTotal > 0) {
      if (time >= startOfDayTs) {
        calcTodaySales += orderTotal;
        calcTodayProfit += orderProfit;
      }
      if (time >= startOfMonthWeekTs) {
        calcWeekSales += orderTotal;
        calcWeekProfit += orderProfit;
      }
      if (time >= startOf7DaysTs) {
        calc7DaysSales += orderTotal;
        calc7DaysProfit += orderProfit;
      }
      if (time >= startOfMonthTs) {
        calcMonthSales += orderTotal;
        calcMonthProfit += orderProfit;
      }
      if (time >= startOfLastMonthTs && time < endOfLastMonthTs) {
        calcLastMonthSales += orderTotal;
        calcLastMonthProfit += orderProfit;
      }
      if (matchesSelectedPeriod) {
        calcYearSales += orderTotal;
        calcYearProfit += orderProfit;
        calcSelectedYearBills += 1;
      }
    }
  });

  const availableStatsCalYears = Array.from(availableCalYearsSet).sort((a, b) => b - a);
  const availableStatsFYStarts = Array.from(availableFYStartsSet).sort((a, b) => b - a);

  // Purchase/Cost Stock Value (ખરીદ મૂલ્ય) & Selling Stock Value (વેચાણ મૂલ્ય / MRP)
  const calcCostStockValue = (currentPosItems || []).reduce((acc, item) => {
    if (!item) return acc;
    const stock = Number(item.stock || 0);
    const cost = Number(item.costPrice || 0);
    return acc + (isNaN(stock) || isNaN(cost) ? 0 : stock * cost);
  }, 0);

  const calcSellingStockValue = (currentPosItems || []).reduce((acc, item) => {
    if (!item) return acc;
    const stock = Number(item.stock || 0);
    const price = Number(item.price || item.mrp || 0);
    return acc + (isNaN(stock) || isNaN(price) ? 0 : stock * price);
  }, 0);

  const calcTotalStockUnits = (currentPosItems || []).reduce((acc, item) => {
    if (!item) return acc;
    const stock = Number(item.stock || 0);
    return acc + (isNaN(stock) ? 0 : stock);
  }, 0);

  const displayTodaySales = (isNaN(calcTodaySales) ? 0 : calcTodaySales) + (Number(currentStats?.correctionDaily) || 0);
  const displayWeekSales = (isNaN(calcWeekSales) ? 0 : calcWeekSales) + (Number(currentStats?.correctionWeekly) || 0);
  const displayMonthSales = (isNaN(calcMonthSales) ? 0 : calcMonthSales) + (Number(currentStats?.correctionMonthly) || 0);
  const isViewingCurrentYearPeriod =
    selectedStatsYear === `fy:${currentFYStart}` || selectedStatsYear === `cal:${currentYearNum}`;
  const applyYearCorrection = isViewingCurrentYearPeriod ? (Number(currentStats?.correctionYearly) || 0) : 0;
  const displayYearSales = (isNaN(calcYearSales) ? 0 : calcYearSales) + applyYearCorrection;
  const displayCostStockValue = (isNaN(calcCostStockValue) ? 0 : calcCostStockValue) + (Number(currentStats?.correctionStockVal) || 0);
  const displaySellingStockValue = isNaN(calcSellingStockValue) ? 0 : calcSellingStockValue;
  const stockPotentialProfit = Math.max(0, displaySellingStockValue - displayCostStockValue);
  const selectedYearLabel = selectedStatsYear === 'all'
    ? 'બધા વર્ષ'
    : selectedStatsYear.startsWith('fy:')
      ? formatFYLabel(Number(selectedStatsYear.slice(3)))
      : `વર્ષ ${selectedStatsYear.slice(4)}`;
  const selectedYearRangeText = selectedStatsYear === 'all'
    ? 'બધા બિલનો કુલ હિસાબ'
    : selectedStatsYear.startsWith('fy:')
      ? `1 એપ્રિલ ${selectedStatsYear.slice(3)} – 31 માર્ચ ${Number(selectedStatsYear.slice(3)) + 1}`
      : `1 જાન્યુ. ${selectedStatsYear.slice(4)} – 31 ડિસે. ${selectedStatsYear.slice(4)}`;


  // Customer Shopping Cart & UI State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState<boolean>(false);
  const [activeInvoiceOrder, setActiveInvoiceOrder] = useState<OrderRecord | null>(null);
  const [isSuccessModal, setIsSuccessModal] = useState<boolean>(false);

  // Modals and interactive editing state for Admin
  const [editingItem, setEditingItem] = useState<ProductItem | null>(null);
  const [isAddingNewItem, setIsAddingNewItem] = useState(false);
  const [editStatKey, setEditStatKey] = useState<string | null>(null);
  const [editStatLabel, setEditStatLabel] = useState('');
  const [editStatValue, setEditStatValue] = useState<string>('');
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showBannerEditModal, setShowBannerEditModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string>('');

  // Image Cropper & Zoom state
  const [cropModalData, setCropModalData] = useState<{
    isOpen: boolean;
    imageSrc: string;
    title: string;
    aspectPreset: 'square' | 'banner' | 'standard' | 'free';
    target: 'leftLogo' | 'rightLogo' | 'bannerImage' | 'customQr' | 'signature' | 'editingProduct' | 'newProduct' | null;
  }>({
    isOpen: false,
    imageSrc: '',
    title: '',
    aspectPreset: 'square',
    target: null
  });

  // Fast new product form state
  const [newProdName, setNewProdName] = useState('');
  const [newProdEnName, setNewProdEnName] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('50');
  const [newProdCost, setNewProdCost] = useState('35');
  const [newProdStock, setNewProdStock] = useState('50');
  const [newProdMrp, setNewProdMrp] = useState('');
  const [newProdBulkPricing, setNewProdBulkPricing] = useState('');
  const [newProdIsHidden, setNewProdIsHidden] = useState(false);
  const [newProdIcon, setNewProdIcon] = useState('📦');
  const [newProdImage, setNewProdImage] = useState<string>('');
  const [newProdUnit, setNewProdUnit] = useState('નંગ');
  const [newProdCategory, setNewProdCategory] = useState<string>('પેન & સ્ટેશનરી');
  const [newProdBadge, setNewProdBadge] = useState('');
  const [newProdHsn, setNewProdHsn] = useState('');
  const [newProdBarcode, setNewProdBarcode] = useState('');
  const [newProdGstRate, setNewProdGstRate] = useState<number>(18);
  const [newProdDiscount, setNewProdDiscount] = useState('0');

  // POS Direct Counter Billing Form & In-Bill Item Selection
  const [posCustomerName, setPosCustomerName] = useState('');
  const [posCustomerMobile, setPosCustomerMobile] = useState('');
  const [posPaymentMode, setPosPaymentMode] = useState<'Cash' | 'UPI' | 'બાકી (Credit)' | 'Online'>('Cash');
  const [posDiscount, setPosDiscount] = useState<number>(0);
  const [posDiscountType, setPosDiscountType] = useState<'rs' | 'pct'>('rs');
  const [posDiscountNote, setPosDiscountNote] = useState<string>('');

  // Dedicated POS in-counter bill items list
  const [posBillItems, setPosBillItems] = useState<{
    id: string;
    product?: ProductItem;
    name: string;
    qty: number;
    price: number;
    unit: string;
  }[]>([]);
  const [posSelectedProdId, setPosSelectedProdId] = useState<string>('');
  const [posSelectedQty, setPosSelectedQty] = useState<number>(1);
  const [posSellAsLoose, setPosSellAsLoose] = useState<boolean>(false);
  const [showCustomPosInput, setShowCustomPosInput] = useState<boolean>(false);
  const [showPosPickerModal, setShowPosPickerModal] = useState<boolean>(false);
  const [customPosName, setCustomPosName] = useState<string>('');
  const [customPosPrice, setCustomPosPrice] = useState<string>('50');
  const [customPosQty, setCustomPosQty] = useState<string>('1');
  const [customPosUnit, setCustomPosUnit] = useState<string>('નંગ');

  // Visitor Counter - increments realistically on each load / visit
  const [visitorCount, setVisitorCount] = useState<string>(() => {
    const saved = localStorage.getItem('prisha_visitor_count_v4');
    if (!saved) {
      const initial = '1000000156';
      localStorage.setItem('prisha_visitor_count_v4', initial);
      return initial;
    }
    const nextVal = (BigInt(saved) + BigInt(1)).toString();
    localStorage.setItem('prisha_visitor_count_v4', nextVal);
    return nextVal;
  });

  // Local Storage synchronization


  // Recalculate out of stock / low stock count ONLY when values actually change (prevents wasted Firestore writes!)
  useEffect(() => {
    const items = currentPosItems || [];
    const outCount = items.filter(p => p && typeof p.stock === 'number' && p.stock <= 0).length;
    const lowCount = items.filter(p => p && typeof p.stock === 'number' && p.stock > 0 && p.stock <= 5).length;
    if (currentStats.outOfStock !== outCount || currentStats.lowStock !== lowCount) {
      getActiveStatsSetter()(prev => ({
        ...prev,
        outOfStock: outCount,
        lowStock: lowCount
      }));
    }
  }, [currentPosItems, activeShopMode]);

  // Track verified owner Google Auth state (Zero-Trust gate for ALL private Firestore data!)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (isAdminAuthUser(user)) {
        setFirebaseAdminUser(user);
        window.dispatchEvent(new CustomEvent('prisha_admin_auth_changed'));
        // Pull private passwords from owner-only store_private/security
        try {
          const secSnap = await getDoc(doc(db, 'store_private', 'security'));
          if (secSnap.exists()) {
            const secData = secSnap.data();
            if (secData) {
              setStoreSettings(prev => ({
                ...prev,
                ...(secData.adminPassword ? { adminPassword: secData.adminPassword } : {}),
                ...(Array.isArray(secData.secondaryPasswords) ? { secondaryPasswords: secData.secondaryPasswords } : {})
              }));
            }
          }
        } catch (e) {}
      } else {
        setFirebaseAdminUser(null);
      }
    });
    return () => unsub();
  }, []);

  // Continuous listener for customer print files (STRICTLY OWNER-ONLY — prevents customer PII leaks!)
  useEffect(() => {
    if (!isFirebaseAdmin || isQuotaExhausted()) {
      setCloudPrintFiles([]);
      return;
    }
    let isFirst = true;
    let prevCount = 0;
    let unsub: (() => void) | null = null;
    try {
      unsub = onSnapshot(collection(db, 'print_files'), (snap) => {
        const list: any[] = [];
        snap.forEach((d) => {
          const data = d.data();
          if (data && !isPurgedOrDeletedCloudFile({ ...data, id: d.id })) {
            list.push({ ...data, id: d.id });
          }
        });
        list.sort((a, b) => (b.uploadedAt || 0) - (a.uploadedAt || 0));

        if (!isFirst && list.length > prevCount) {
          const newest = list[0];
          try {
            const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
            audio.play().catch(() => {});
          } catch (e) {}
          setToastMessage(`📲 ગ્રાહકે મોબાઇલથી નવી ફાઇલ મોકલી: "${newest?.fileName || 'ફાઇલ'}"! 🖨️`);
        }
        isFirst = false;
        prevCount = list.length;
        setCloudPrintFiles(list);
      }, (err) => {
        handleQuotaError(err);
      });
    } catch (e) {
      handleQuotaError(e);
    }

    return () => {
      if (unsub) unsub();
    };
  }, [isFirebaseAdmin]);

  // Admin-Only auto-ingestion of customer orders submitted to write-only public_orders dropbox
  useEffect(() => {
    if (!isFirebaseAdmin || isQuotaExhausted()) return;
    let unsub: (() => void) | null = null;
    try {
      unsub = onSnapshot(collection(db, 'public_orders'), (snap) => {
        if (snap.empty) return;
        snap.forEach(async (d) => {
          const incomingOrd = d.data() as OrderRecord;
          if (!incomingOrd || !incomingOrd.id) return;
          setOrders(prev => {
            if (prev.some(o => o.id === incomingOrd.id)) return prev;
            return [{ ...incomingOrd, updatedAt: Date.now() }, ...prev];
          });
          setPosItems(prev =>
            prev.map(p => {
              const matched = (incomingOrd.items || []).find(
                it => it.productId === p.id || it.name === p.nameGu || it.name === p.nameEn
              );
              if (matched && typeof p.stock === 'number') {
                return { ...p, stock: Math.max(0, p.stock - (Number(matched.qty) || 0)), updatedAt: Date.now() };
              }
              return p;
            })
          );
          setAdminUnreadOrdersCount(prev => prev + 1);
          setToastMessage(`🔔 નવો ઓનલાઈન ઓર્ડર આવ્યો: ${incomingOrd.customerName} (₹${incomingOrd.total})`);
          await deleteDoc(doc(db, 'public_orders', d.id)).catch(() => {});
        });
      }, (err) => {
        handleQuotaError(err);
      });
    } catch (e) {
      handleQuotaError(e);
    }
    return () => {
      if (unsub) unsub();
    };
  }, [isFirebaseAdmin]);

  const { totalPrintCount, unlinkedCloudFilesCount } = React.useMemo(() => {
    const existingJobFileIds = new Set<string>();
    (currentPrintJobs || []).forEach(j => {
      if (j && !isPurgedOrDeletedCloudFile(j.id)) {
        (j.files || []).forEach(f => {
          if (f && f.id) existingJobFileIds.add(f.id);
        });
      }
    });
    const unlinked = (cloudPrintFiles || []).filter(
      cf => cf && cf.id && !existingJobFileIds.has(cf.id) && !isPurgedOrDeletedCloudFile(cf)
    );
    const validPrintJobs = (currentPrintJobs || []).filter(j => j && !isPurgedOrDeletedCloudFile(j.id));
    return {
      totalPrintCount: validPrintJobs.length + unlinked.length,
      unlinkedCloudFilesCount: unlinked.length
    };
  }, [currentPrintJobs, cloudPrintFiles]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  // Superfast POS & Global Keyboard Shortcuts (F2: Product search, F4: Custom item, F9: Daily Cash Closing, Esc: Close)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if (e.key === 'F2') {
        e.preventDefault();
        const searchEl = document.getElementById('pos-product-select') || document.getElementById('admin-search-input');
        if (searchEl) {
          searchEl.focus();
          showToast('⚡ F2: કાઉન્ટર આઇટમ સિલેક્ટ ફોકસ');
        }
      } else if (e.key === 'F3') {
        e.preventDefault();
        setShowPosPickerModal(prev => !prev);
      } else if (e.key === 'F4') {
        e.preventDefault();
        setShowCustomPosInput(prev => !prev);
        showToast('⚡ F4: કસ્ટમ આઇટમ ઇનપુટ મોડ');
      } else if (e.key === 'F9') {
        e.preventDefault();
        setShowDailyCashClosingModal(true);
      } else if (e.key === 'Escape') {
        if (stockBatchProduct) setStockBatchProduct(null);
        else if (showPosPickerModal) setShowPosPickerModal(false);
        else if (showDailyCashClosingModal) setShowDailyCashClosingModal(false);
        else if (showCaAuditModal) setShowCaAuditModal(false);
        else if (showRojmelModal) setShowRojmelModal(false);
        else if (showOnlineOrdersModal) setShowOnlineOrdersModal(false);
        else if (showPrintJobsModal) setShowPrintJobsModal(false);
        else if (showBankCurrentAccountModal) setShowBankCurrentAccountModal(false);
        else if (showShopRentModal) setShowShopRentModal(false);
        else if (showStockPopupModal) setShowStockPopupModal(false);
        else if (showBusinessReportsModal) setShowBusinessReportsModal(false);
        else if (activeInvoiceOrder) setActiveInvoiceOrder(null);
        else if (showCustomerHistoryModal) setShowCustomerHistoryModal(false);
        else if (showGemBillModal) setShowGemBillModal(false);
        else if (showMultiQuotationModal) setShowMultiQuotationModal(false);
        else if (showStoreSettingsModal) setShowStoreSettingsModal(false);
        else if (showBillSettingsModal) setShowBillSettingsModal(false);
        else if (showSettingsModal) setShowSettingsModal(false);
        else if (showTrashModal) setShowTrashModal(false);
        else if (showTrackingModal) setShowTrackingModal(false);
        else if (showChangePasswordModal) setShowChangePasswordModal(false);
        else if (showBannerEditModal) setShowBannerEditModal(false);
        else if (showMultiPlatformSyncModal) setShowMultiPlatformSyncModal(false);
        else if (showCustomerUploadQrModal) setShowCustomerUploadQrModal(false);
        else if (editingItem) setEditingItem(null);
        else if (editingOrder) setEditingOrder(null);
        else if (isAddingNewItem) setIsAddingNewItem(false);
        else if (viewingScreenshot) setViewingScreenshot(null);
        else if (viewingOrderFile) {
          setViewingOrderFile(null);
          setOrderFileBlobUrl(null);
        } else if (selectedProductForModal) setSelectedProductForModal(null);
        else if (pendingImportData) setPendingImportData(null);
        else if (securityModalState) setSecurityModalState(null);
        else if (showWelcomeModal) setShowWelcomeModal(false);
        else if (showPasswordModal) setShowPasswordModal(false);
        else if (showPrishaLoginModal) setShowPrishaLoginModal(false);
        else if (isCartDrawerOpen) setIsCartDrawerOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Convert File to Base64
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  const handleExportBackupJson = () => {
    const backup = {
      products: currentPosItems,
      currentOrders: currentOrders,
      expenses: currentExpenses,
      purchases: currentPurchases,
      rojmelEntries: currentRojmel,
      khataAccounts: currentKhataAccounts,
      khataTransactions: currentKhataTransactions,
      bankEntries: currentBankEntries,
      shopBills: currentShopBills,
      printJobs: currentPrintJobs,
      storeSettings,
      shopMode: activeShopMode,
      timestamp: Date.now()
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${storeFileSlug}_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    showToast(`📤 ${currentStoreLabel} બેકઅપ ફાઇલ ડાઉનલોડ થઈ ગઈ!`);
  };

  const handleImportBackupJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const rawText = event.target?.result as string;
        const data = JSON.parse(rawText);
        if (data) {
          if (Array.isArray(data)) {
            setPendingImportData({ products: data });
          } else if (data.data && typeof data.data === 'object') {
            setPendingImportData(data.data);
          } else {
            setPendingImportData(data);
          }
        } else {
          showToast('❌ અમાન્ય બેકઅપ ફાઇલ!');
        }
      } catch (err) {
        showToast('❌ બેકઅપ ફાઇલ વાંચવામાં ભૂલ છે.');
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset input
  };

  const processImport = async (mode: 'overwrite' | 'merge') => {
    if (!pendingImportData) return;
    const data = pendingImportData;

    // Preserve deleted IDs during 'merge' so previously deleted items never resurrect; only clear on 'overwrite'
    const existingDeletedProductIds = mode === 'overwrite' ? new Set<string>() : getDeletedIds(currentProductLocalKey);
    const existingDeletedOrderIds = mode === 'overwrite' ? new Set<string>() : getDeletedIds(currentOrderLocalKey);
    if (mode === 'overwrite') {
      localStorage.removeItem(`${currentProductLocalKey}_deleted_ids`);
      localStorage.removeItem(`${currentOrderLocalKey}_deleted_ids`);
    }

    // Extract products from any format
    const backupProducts =
      (Array.isArray(data) ? data : null) ||
      data.products ||
      data.prisha_products_v4 ||
      data.prisha_gst_products_v1 ||
      data.mishwa_v1_products ||
      data.mishwa_v1_gst_products ||
      data.prof_products ||
      data.prof_gst_products ||
      data.items ||
      [];

    let finalProducts: ProductItem[] = currentPosItems;

    if (Array.isArray(backupProducts) && backupProducts.length > 0) {
      if (mode === 'overwrite') {
        finalProducts = backupProducts.map((item: ProductItem) => ({
          ...item,
          updatedAt: Date.now()
        }));
      } else {
        // SAFE MERGE: Live stock & prices take priority whenever existing item is newer or backup has no newer updatedAt!
        const importMap = new Map<string, ProductItem>();
        backupProducts.forEach((it: ProductItem) => {
          if (it && it.id) importMap.set(it.id, it);
        });
        const mergedExisting = currentPosItems.map(existing => {
          const imp = importMap.get(existing.id);
          if (!imp) return existing;
          const existingTs = safeNum(existing.updatedAt, 0);
          const impTs = safeNum(imp.updatedAt, 0);
          const bestImg = isValidImageStr(existing.imageUrl)
            ? existing.imageUrl
            : (isValidImageStr(imp.imageUrl) ? imp.imageUrl : '');
          const bestGallery = (Array.isArray(existing.galleryImages) && existing.galleryImages.some(isValidImageStr))
            ? existing.galleryImages
            : ((Array.isArray(imp.galleryImages) && imp.galleryImages.some(isValidImageStr)) ? imp.galleryImages : undefined);

          if (impTs > existingTs) {
            return {
              ...existing,
              ...imp,
              imageUrl: bestImg,
              ...(bestGallery ? { galleryImages: bestGallery } : {}),
              updatedAt: impTs
            };
          }
          // Live record is newer or same age: NEVER overwrite live stock or prices with older backup!
          return {
            ...imp,
            ...existing,
            imageUrl: bestImg,
            ...(bestGallery ? { galleryImages: bestGallery } : {}),
            updatedAt: existingTs || Date.now()
          };
        });
        const currentIds = new Set(currentPosItems.map(i => i.id));
        const newItems = backupProducts
          .filter((i: ProductItem) => i && i.id && !currentIds.has(i.id) && !existingDeletedProductIds.has(i.id))
          .map((i: ProductItem) => ({
            ...i,
            updatedAt: safeNum(i.updatedAt, 0) || Date.now()
          }));
        finalProducts = [...mergedExisting, ...newItems];
      }

      // Persist strictly to the ACTIVE store (never mixing General, GST, and Professional!)
      safeLocalStorageSet(currentProductLocalKey, finalProducts);
      safeLocalStorageSet(`${currentProductLocalKey}_backup`, finalProducts);
      safeLocalStorageSet(`${currentProductLocalKey}_locked`, finalProducts);
      idbSet(currentProductLocalKey, finalProducts).catch(() => {});

      getActivePosSetter()(finalProducts);

      if (isMainGeneralRegularStore) {
        syncProductImagesToCloud(finalProducts, true).catch(() => {});
        safeJsonPostProductsBulk(finalProducts);
      }
    }

    // 3. Process Orders strictly for the active store
    const backupOrders = data.currentOrders || data.orders || data.prisha_orders_v4 || [];
    if (Array.isArray(backupOrders) && backupOrders.length > 0) {
      const ordersNormalized = backupOrders.map((o: OrderRecord) => ({
        ...o,
        updatedAt: mode === 'overwrite' ? Date.now() : (safeNum(o.updatedAt, 0) || Date.now())
      }));
      const finalOrders = mode === 'overwrite'
        ? ordersNormalized
        : [
            ...currentOrders,
            ...ordersNormalized.filter((o: OrderRecord) =>
              o &&
              !existingDeletedOrderIds.has(o.id) &&
              !(o.invoiceNo && existingDeletedOrderIds.has(o.invoiceNo)) &&
              !currentOrders.some(co => co.id === o.id || (co.invoiceNo && co.invoiceNo === o.invoiceNo))
            )
          ];

      safeLocalStorageSet(currentOrderLocalKey, finalOrders);
      safeLocalStorageSet(`${currentOrderLocalKey}_backup`, finalOrders);
      getActiveOrdersSetter()(finalOrders);
    }

    // Helper to safely merge non-product ledger collections on 'merge' without wiping newer live entries
    const mergeLedgerById = <T extends { id?: string }>(currentList: T[], backupList: T[]): T[] => {
      if (mode === 'overwrite') return backupList;
      const seen = new Set(currentList.map(item => item?.id).filter(Boolean));
      const additions = backupList.filter(item => item && (!item.id || !seen.has(item.id)));
      return [...currentList, ...additions];
    };

    // 4. Process Expenses, Purchases, Khata, Rojmel, Bank & Shop Bills STRICTLY for the active shop mode
    if (data.expenses && Array.isArray(data.expenses)) {
      const merged = mergeLedgerById(currentExpenses, data.expenses);
      safeLocalStorageSet(currentExpensesLocalKey, merged);
      getActiveExpensesSetter()(merged);
    }
    if (data.purchases && Array.isArray(data.purchases)) {
      const merged = mergeLedgerById(currentPurchases, data.purchases);
      safeLocalStorageSet(currentPurchasesLocalKey, merged);
      getActivePurchasesSetter()(merged);
    }
    if (data.rojmelEntries && Array.isArray(data.rojmelEntries)) {
      const merged = mergeLedgerById(currentRojmel, data.rojmelEntries);
      safeLocalStorageSet(currentRojmelLocalKey, merged);
      getActiveRojmelSetter()(merged);
    }
    if (data.khataAccounts && Array.isArray(data.khataAccounts)) {
      const merged = mergeLedgerById(currentKhataAccounts, data.khataAccounts);
      safeLocalStorageSet(currentKhataAccountsLocalKey, merged);
      getActiveKhataAccountsSetter()(merged);
    }
    if (data.khataTransactions && Array.isArray(data.khataTransactions)) {
      const merged = mergeLedgerById(currentKhataTransactions, data.khataTransactions);
      safeLocalStorageSet(currentKhataTxLocalKey, merged);
      getActiveKhataTransactionsSetter()(merged);
    }
    if (data.bankEntries && Array.isArray(data.bankEntries)) {
      const merged = mergeLedgerById(currentBankEntries, data.bankEntries);
      safeLocalStorageSet(currentBankEntriesLocalKey, merged);
      getActiveBankEntriesSetter()(merged);
    }
    if (data.shopBills && Array.isArray(data.shopBills)) {
      const merged = mergeLedgerById(currentShopBills, data.shopBills);
      safeLocalStorageSet(currentShopBillsLocalKey, merged);
      getActiveShopBillsSetter()(merged);
    }
    if (data.storeSettings) {
      updateStoreSettings(prev => {
        const merged = { ...prev, ...data.storeSettings };
        const mediaFields: Array<keyof StoreSettings> = ['leftLogoUrl', 'rightLogoUrl', 'bannerImageUrl', 'customQrUrl', 'signatureUrl'];
        for (const f of mediaFields) {
          if (isValidImageStr(prev[f]) && !isValidImageStr(data.storeSettings[f])) {
            (merged as any)[f] = prev[f];
          }
        }
        return merged;
      });
    }

    setPendingImportData(null);
    showToast(
      mode === 'merge'
        ? `✅ ${finalProducts.length} વસ્તુઓ સુરક્ષિત મર્જ થઈ! હાલનો લાઈવ સ્ટોક અને બિલ અકબંધ છે.`
        : `✅ ${finalProducts.length} વસ્તુઓ બેકઅપ મુજબ અપડેટ થઈ ગઈ!`
    );

    // Try cloud write in background without blocking or reloading
    try {
      await executeBatchedFirestoreWrites();
    } catch (err) {
      // Local persistence is 100% complete
    }
  };

  const [showWelcomeModal, setShowWelcomeModal] = useState(false);

  // Handle Login Password Verification
  const handleVerifyPassword = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const correctPass = storeSettings.adminPassword || 'Bharat@1994';
    if (enteredPassword === correctPass) {
      setIsAdminUnlocked(true);
      setShowPasswordModal(false);
      setEnteredPassword('');
      setPasswordError('');
      setActiveTab('admin');
      
      // Trigger Welcome Modal
      setShowWelcomeModal(true);
      setTimeout(() => setShowWelcomeModal(false), 30000);
      
      showToast('🔓 સ્વાગત છે ભરતભાઈ! એડમિન પેનલ અનલૉક થઈ ગઈ.');
    } else {
      setPasswordError('❌ ખોટો પાસવર્ડ! કૃપા કરીને સાચો પાસવર્ડ દાખલ કરો.');
    }
  };

  // Handle Google Owner Sign-In (Zero-Trust cloud unlock for prishastationry@gmail.com)
  const handleGoogleAdminLogin = async () => {
    setIsGoogleLoginBusy(true);
    setPasswordError('');
    const res = await signInAdminWithGoogle();
    setIsGoogleLoginBusy(false);
    if (!res.ok) {
      setPasswordError(res.error || '❌ લૉગિન નિષ્ફળ ગયું.');
      return;
    }
    setIsAdminUnlocked(true);
    setShowPasswordModal(false);
    setEnteredPassword('');
    setPasswordError('');
    setActiveTab('admin');
    setShowWelcomeModal(true);
    setTimeout(() => setShowWelcomeModal(false), 30000);
    showToast('✅ લૉગિન સફળ!');
  };

  // Lock Admin and return to Customer view
  const handleLockAdmin = () => {
    setIsAdminUnlocked(false);
    setActiveTab('customer');
    setShowSettingsModal(false);
    setShowCustomerHistoryModal(false);
    showToast('🔒 લૉગઆઉટ સફળ! (ગ્રાહક મોડ ચાલુ છે)');
  };

  // Stock modification by Admin
  const modifyStock = (itemId: string, delta: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updateFn = (prev: ProductItem[]) =>
      prev.map(item => {
        if (item.id === itemId) {
          const currentStock = typeof item.stock === 'number' ? item.stock : (Number(item.stock) || 0);
          const updated = Math.max(0, currentStock + delta);
          return { ...item, stock: updated, updatedAt: Date.now() };
        }
        return item;
      });

    applyInventoryUpdate(updateFn, { reason: 'એડમિન (+1/-1)' });

    if (delta < 0) {
      const it = currentPosItems.find(p => p.id === itemId);
      if (it) {
        getActiveStatsSetter()(s => ({
          ...s,
          dailySales: Number(fmtFixed(safeNum(s?.dailySales) + safeNum(it.price))),
          itemsSold: safeNum(s?.itemsSold) + 1,
          totalBills: safeNum(s?.totalBills) + 1,
          netProfit: Number(fmtFixed(safeNum(s?.netProfit) + Math.max(0, safeNum(it.price) - safeNum(it.costPrice))))
        }));
        showToast(`⚡ વેચાણ (-1 સ્ટોક): ${it.nameGu} (₹${it.price})`);
      }
    } else {
      showToast(`➕ સ્ટોક વધાર્યો (+1)`);
    }
  };

  // Reorder Item (Up/Down) with full persistence and user feedback
  const handleMoveItem = (itemId: string, direction: 'up' | 'down', e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    
    // Create sorted copy based on current orderIdx
    let itemsCopy = [...currentPosItems].sort((a, b) => (a.orderIdx ?? 9999) - (b.orderIdx ?? 9999));
    const currentIndex = itemsCopy.findIndex(p => p.id === itemId);
    if (currentIndex === -1) return;

    const item = itemsCopy[currentIndex];

    if (direction === 'up') {
      if (currentIndex === 0) {
        showToast(`ℹ️ "${item.nameGu}" પહેલેથી જ સૌથી ઉપર છે!`);
        return;
      }
      // Swap with previous
      const prev = itemsCopy[currentIndex - 1];
      itemsCopy[currentIndex - 1] = item;
      itemsCopy[currentIndex] = prev;
      showToast(`⬆️ "${item.nameGu}" ઉપર ખસેડાઈ (ક્રમ: ${currentIndex})`);
    } else if (direction === 'down') {
      if (currentIndex === itemsCopy.length - 1) {
        showToast(`ℹ️ "${item.nameGu}" પહેલેથી જ સૌથી નીચે છે!`);
        return;
      }
      // Swap with next
      const next = itemsCopy[currentIndex + 1];
      itemsCopy[currentIndex + 1] = item;
      itemsCopy[currentIndex] = next;
      showToast(`⬇️ "${item.nameGu}" નીચે ખસેડાઈ (ક્રમ: ${currentIndex + 2})`);
    }

    // Re-index all items sequentially from 0, 1, 2...
    const reindexed = itemsCopy.map((it, idx) => ({
      ...it,
      orderIdx: idx,
      updatedAt: Date.now()
    }));

    persistProductChanges(reindexed);
  };

  // Direct numeric position setter (e.g. move directly to #1 or #5)
  const handleSetItemOrder = (itemId: string, newPositionNumber: number) => {
    if (isNaN(newPositionNumber) || newPositionNumber < 1) return;
    let itemsCopy = [...currentPosItems].sort((a, b) => (a.orderIdx ?? 9999) - (b.orderIdx ?? 9999));
    const currentIndex = itemsCopy.findIndex(p => p.id === itemId);
    if (currentIndex === -1) return;

    const targetItem = itemsCopy.splice(currentIndex, 1)[0];
    const targetIdx = Math.min(itemsCopy.length, Math.max(0, newPositionNumber - 1));
    itemsCopy.splice(targetIdx, 0, targetItem);

    const reindexed = itemsCopy.map((it, idx) => ({
      ...it,
      orderIdx: idx,
      updatedAt: Date.now()
    }));

    persistProductChanges(reindexed);
    showToast(`🔢 "${targetItem.nameGu}" ક્રમ ${newPositionNumber} પર ગોઠવાઈ!`);
  };

  // Delete an Item completely -> Opens In-App Confirm Modal -> Moves to Trash Bin (Recycle Bin)
  const handleDeleteItem = (itemId: string, itemName: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const itemToDelete = currentPosItems.find(p => p.id === itemId);
    if (!itemToDelete) return;

    setDeleteConfirmTarget({
      type: 'product',
      id: itemId,
      title: itemToDelete.nameGu,
      subtitle: `ભાવ: ₹${itemToDelete.price} | સ્ટોક: ${itemToDelete.stock} ${itemToDelete.unit} | કેટેગરી: ${itemToDelete.category}`,
      data: itemToDelete
    });
  };

  // Fast Add Product Form Handler
  const handleAddNewProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProdName.trim()) {
      showToast('⚠️ કૃપા કરીને પ્રોડક્ટનું નામ દાખલ કરો!');
      return;
    }

    const detected = detectHsnAndGst(newProdName, newProdCategory);
    const finalHsn = newProdHsn.trim() || detected.hsnCode;
    const finalGst = newProdGstRate !== undefined ? Number(newProdGstRate) : detected.gstRate;

    const newItem: ProductItem = {
      id: activeStoreMode === 'gst' ? `gst-prod-${Date.now()}` : `prod-${Date.now()}`,
      nameGu: newProdName,
      nameEn: newProdEnName || newProdName,
      category: newProdCategory as any,
      price: Number(newProdPrice) || 0,
      costPrice: Number(newProdCost) || 0,
      stock: newProdCategory === 'service' ? 'સેવા' : Number(newProdStock) || 0,
      mrp: newProdMrp ? Number(newProdMrp) : undefined,
      discountPercent: Number(newProdDiscount) || 0,
      bulkPricing: newProdBulkPricing || undefined,
      isHidden: newProdIsHidden,
      isService: newProdCategory === 'service',
      unit: (newProdUnit || 'નંગ').trim(),
      icon: newProdIcon || '📦',
      imageUrl: newProdImage || undefined,
      badge: newProdBadge || undefined,
      hsnCode: finalHsn || undefined,
      barcode: newProdBarcode.trim() || undefined,
      gstRate: finalGst,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const updatedList = [newItem, ...currentPosItems];
    persistProductChanges(updatedList, undefined, Boolean(newItem.imageUrl));
    showToast(`✅ નવી પ્રોડક્ટ ઉમેરાઈ ગઈ: ${newItem.nameGu} (${newItem.unit})`);

    setNewProdName('');
    setNewProdEnName('');
    setNewProdImage('');
    setNewProdBadge('');
    setNewProdHsn('');
    setNewProdBarcode('');
    setNewProdGstRate(18);
    setNewProdMrp('');
    setNewProdDiscount('0');
    setNewProdBulkPricing('');
    setNewProdUnit('નંગ');
    setNewProdIsHidden(false);
    setIsAddingNewItem(false);
  };

  // Copy product from Non-GST store into GST store with 1-click
  const handleCopyItemToGstStore = (item: ProductItem) => {
    const detected = detectHsnAndGst(item.nameGu, item.category);
    const gstItem: ProductItem = {
      ...item,
      id: `gst-prod-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      hsnCode: item.hsnCode || detected.hsnCode,
      gstRate: item.gstRate !== undefined ? item.gstRate : detected.gstRate,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    if (activeShopMode === 'professional') {
      setProfessionalGstPosItems(prev => [gstItem, ...prev]);
    } else {
      setGstPosItems(prev => [gstItem, ...prev]);
    }
    showToast(`🏛️ "${item.nameGu}" સફળતાપૂર્વક GST સ્ટોરમાં કૉપી થઈ ગઈ!`);
  };

  // Quick Unit Change (નંગ / પેકેટ / સેટ / રીમ / બોક્સ / વગેરે) safely without losing data
  const handleQuickUnitChange = (productId: string, newUnit: string) => {
    const cleanUnit = (newUnit || 'નંગ').trim();
    const updateUnitFn = (prev: ProductItem[]) =>
      prev.map(p => {
        if (p.id === productId) {
          return { ...p, unit: cleanUnit, updatedAt: Date.now() };
        }
        return p;
      });

    getActivePosSetter()(updateUnitFn);
    showToast(`🏷️ એકમ બદલાઈને "${cleanUnit}" થયો!`);
  };

  // Save Item Modifications
  const handleSaveItemEdit = () => {
    if (editingItem) {
      const isService = editingItem.category === 'service' || editingItem.isService === true;
      const parsedStock = isService ? 'સેવા' : (typeof editingItem.stock === 'number' ? Math.max(0, editingItem.stock) : (Math.max(0, Number(editingItem.stock)) || 0));
      
      const detected = detectHsnAndGst(editingItem.nameGu || '', editingItem.category as string);
      const finalHsn = (editingItem.hsnCode || '').trim() || detected.hsnCode;
      const finalGst = editingItem.gstRate !== undefined ? Number(editingItem.gstRate) : detected.gstRate;

      const updatedItem: ProductItem = {
        ...editingItem,
        nameGu: (editingItem.nameGu || '').trim(),
        nameEn: (editingItem.nameEn || '').trim(),
        category: ((editingItem.category as string) || 'stationery').trim(),
        unit: (editingItem.unit || 'નંગ').trim(),
        isService,
        stock: parsedStock,
        price: Math.max(0, Number(editingItem.price) || 0),
        costPrice: Math.max(0, Number(editingItem.costPrice) || 0),
        mrp: editingItem.mrp ? Math.max(0, Number(editingItem.mrp) || 0) : undefined,
        discountPercent: editingItem.discountPercent !== undefined ? Number(editingItem.discountPercent) : 0,
        bulkPricing: editingItem.bulkPricing,
        hsnCode: finalHsn || undefined,
        gstRate: finalGst,
        updatedAt: Date.now()
      };

      const prevItem = currentPosItems.find(p => p.id === updatedItem.id);
      if (prevItem && prevItem.stock !== updatedItem.stock) {
        const oldNum = typeof prevItem.stock === 'number' ? prevItem.stock : (Number(prevItem.stock) || 0);
        const newNum = typeof updatedItem.stock === 'number' ? updatedItem.stock : (Number(updatedItem.stock) || 0);
        recordStockChanges([{
          productId: updatedItem.id,
          productName: updatedItem.nameGu || updatedItem.nameEn || updatedItem.id,
          oldStock: prevItem.stock,
          newStock: updatedItem.stock,
          delta: newNum - oldNum,
          reason: 'એડમિન એડિટ મોડલ'
        }], currentProductLocalKey);
      }
      const imageChanged = Boolean(prevItem?.imageUrl !== updatedItem.imageUrl);
      const updatedList = currentPosItems.map(p => (p.id === updatedItem.id ? updatedItem : p));
      persistProductChanges(updatedList, undefined, imageChanged);
      showToast(`✏️ "${updatedItem.nameGu}" (${updatedItem.unit}) સેવ થઈ ગયું!`);
      setEditingItem(null);
    }
  };

  // Handle Image Uploads with Interactive Crop & Zoom Modal for Admin
  const handleImageFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'leftLogo' | 'rightLogo' | 'bannerImage' | 'customQr' | 'editingProduct' | 'newProduct' | 'signature'
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const base64 = await fileToBase64(file);
        const titleMap: Record<string, string> = {
          leftLogo: 'ડાબો લોગો ફોટો ક્રોપ અને ઝૂમ કરો (Left Logo)',
          rightLogo: 'જમણો લોગો ફોટો ક્રોપ અને ઝૂમ કરો (Right Logo)',
          bannerImage: 'દુકાન પ્રોમો બેનર ક્રોપ અને ઝૂમ કરો (Banner)',
          customQr: 'કસ્ટમ QR કોડ ફોટો ક્રોપ કરો (UPI QR)',
          editingProduct: 'પ્રોડક્ટ ફોટો ક્રોપ અને ઝૂમ કરો',
          newProduct: 'નવી પ્રોડક્ટ ફોટો ક્રોપ અને ઝૂમ કરો',
          signature: 'અધિકૃત સહી / સ્ટેમ્પ ક્રોપ અને ઝૂમ કરો (Signature)'
        };

        setCropModalData({
          isOpen: true,
          imageSrc: base64,
          title: titleMap[target] || 'ફોટો ક્રોપ અને ઝૂમ કરો',
          aspectPreset: target === 'bannerImage' ? 'banner' : 'square',
          target
        });
        e.target.value = '';
      } catch (err) {
        console.error(err);
        showToast('❌ ફોટો વાંચવામાં ભૂલ આવી.');
      }
    }
  };

  // Handle final cropped image save
  const handleCropComplete = (croppedBase64: string) => {
    const target = cropModalData.target;
    if (!target) return;

    if (target === 'leftLogo') {
      updateStoreSettings({ leftLogoUrl: croppedBase64 });
      showToast('✅ ડાબો લોગો ફોટો અપડેટ અને કાયમી સેવ થયો!');
    } else if (target === 'rightLogo') {
      updateStoreSettings({ rightLogoUrl: croppedBase64 });
      showToast('✅ જમણો લોગો ફોટો અપડેટ અને કાયમી સેવ થયો!');
    } else if (target === 'bannerImage') {
      updateStoreSettings({ bannerImageUrl: croppedBase64 });
      showToast('✅ જાહેરાત બેનર ફોટો અપડેટ થયો!');
    } else if (target === 'customQr') {
      updateStoreSettings({ customQrUrl: croppedBase64 });
      showToast('✅ કસ્ટમ UPI QR કોડ અપડેટ થયો!');
    } else if (target === 'signature') {
      updateStoreSettings({ signatureUrl: croppedBase64 });
      showToast('✅ અધિકૃત સહી / સ્ટેમ્પ અપડેટ થયો!');
    } else if (target === 'editingProduct' && editingItem) {
      setEditingItem({ ...editingItem, imageUrl: croppedBase64 });
      showToast('✅ પ્રોડક્ટ ફોટો ક્રોપ અને અપલોડ થયો!');
    } else if (target === 'newProduct') {
      setNewProdImage(croppedBase64);
      showToast('✅ નવી પ્રોડક્ટ ફોટો ક્રોપ અને અપલોડ થયો!');
    }

    setCropModalData(prev => ({ ...prev, isOpen: false }));
  };

  const handleEditItemRequest = (item: ProductItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (isAdminUnlocked) {
      setEditingItem(item);
    } else {
      promptSecurityPassword(
        `પ્રોડક્ટ એડિટ: ${item.nameGu}`,
        'પ્રોડક્ટની વિગતો, ભાવ કે સ્ટોક બદલવા પાસવર્ડ દાખલ કરો',
        () => {
          setEditingItem(item);
        }
      );
    }
  };

  // Customer Cart Operations
  const getFinalPrice = (product: ProductItem) => {
    if (!product) return 0;
    const mrp = Number(product.mrp) || 0;
    const normalPrice = Number(product.price) || 0;
    const itemDiscount = Number(product.discountPercent) || 0;
    const catDiscount = storeSettings.categoryDiscounts?.[product.category] || 0;
    const globDiscount = storeSettings.globalDiscount || 0;
    const totalDiscount = Math.max(itemDiscount, catDiscount, globDiscount);
    
    if (totalDiscount > 0) {
      const base = mrp > normalPrice ? mrp : normalPrice;
      return Math.max(0, Math.round(base * (1 - totalDiscount / 100)));
    }
    return normalPrice;
  };

  const addToCart = (product: ProductItem) => {
    const finalPrice = getFinalPrice(product);
    const discountedProduct = { ...product, price: finalPrice };
    setCart(prev => {
      const exist = prev.find(i => i.product.id === discountedProduct.id);
      if (exist) {
        return prev.map(i => (i.product.id === discountedProduct.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { product: discountedProduct, quantity: 1 }];
    });
    // Friendly feedback without obstructing screen
    showToast(`🛒 "${product.nameGu}" કાર્ટમાં ઉમેરાયું!`);
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart(prev =>
      prev
        .map(i => {
          if (i.product.id === productId) {
            const nextQ = i.quantity + delta;
            return nextQ > 0 ? { ...i, quantity: nextQ } : null;
          }
          return i;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const removeCartItem = (productId: string) => {
    setCart(prev => prev.filter(i => i.product.id !== productId));
    showToast('🗑️ આઇટમ કાર્ટમાંથી દૂર કરી.');
  };

  // SEQUENTIAL ORDER INVOICE ID GENERATOR (Separate series per store!)
  // - Prisha Regular: BILL001, BILL002, ...
  // - Prisha GST:     GST001, GST002, ...
  // - Mishwa Regular: GS0001, GS0002, ...
  // - Mishwa GST:     GS-GST0001, GS-GST0002, ...
  const getNextOrderNumber = (): string => {
    const isProf = activeShopMode === 'professional';
    const isGst = activeStoreMode === 'gst';

    const prefix = isProf
      ? (isGst ? 'GS-GST' : 'GS')
      : (isGst ? 'GST' : 'BILL');
    const padLen = isProf ? 4 : 3;
    const seqKey = isProf
      ? (isGst ? 'mishwa_order_seq_gst_v1' : 'mishwa_order_seq_regular_v1')
      : (isGst ? 'prisha_order_seq_general_gst_v1' : 'prisha_order_seq_general_regular_v1');

    // Scan existing orders in THIS store so numbering never resets if localStorage is cleared
    const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const numRegex = new RegExp(`^${escapedPrefix}(\\d+)$`, 'i');
    let maxExisting = 0;
    (currentOrders || []).forEach(o => {
      if (!o || !o.invoiceNo) return;
      const m = o.invoiceNo.trim().match(numRegex);
      if (m) {
        const n = parseInt(m[1], 10);
        if (!isNaN(n) && n > maxExisting) maxExisting = n;
      }
    });

    const savedSeq = Number(localStorage.getItem(seqKey)) || 0;
    const currentSeq = Math.max(savedSeq, maxExisting + 1, 1);
    const nextSeq = currentSeq + 1;
    try {
      localStorage.setItem(seqKey, String(nextSeq));
    } catch (e) {}

    return `${prefix}${String(currentSeq).padStart(padLen, '0')}`;
  };

  // CUSTOMER CONFIRM ORDER: Instant On-Screen Success & Sequential Invoice
  const handleCustomerConfirmOrder = (orderDetails: {
    customerName: string;
    mobile: string;
    address: string;
    paymentMode: 'UPI' | 'Cash' | 'Online';
    paymentScreenshot?: string;
    discount?: number;
    discountCode?: string;
    subtotal?: number;
    deliveryCharge?: number;
    deliveryType?: 'cover' | 'parcel' | 'pickup';
    packageWeightKg?: number;
    platformFee?: number;
    packingCharge?: number;
    otherFee?: number;
    otherFeeLabel?: string;
    total?: number;
    transactionId?: string;
    state?: string;
    district?: string;
    taluka?: string;
    village?: string;
    pincode?: string;
  }) => {
    const orderId = getNextOrderNumber();
    const now = new Date();
    const dateFormatted = `${now.toLocaleDateString('en-GB')} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const subtotal = orderDetails.subtotal !== undefined ? orderDetails.subtotal : cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
    const discountAmount = orderDetails.discount || 0;
    const deliveryCharge = orderDetails.deliveryCharge || 0;
    const platformFee = orderDetails.platformFee || 0;
    const packingCharge = orderDetails.packingCharge || 0;
    const otherFee = orderDetails.otherFee || 0;
    const totalAmount = orderDetails.total !== undefined ? orderDetails.total : Math.max(0, subtotal + deliveryCharge + platformFee + packingCharge + otherFee - discountAmount);
    const totalProfit = cart.reduce((sum, item) => sum + (Math.max(0, item.product.price - item.product.costPrice) * item.quantity), 0);

    // Deduct stock with updatedAt & audit log
    applyInventoryUpdate(
      prev =>
        prev.map(p => {
          const inC = cart.find(c => c.product.id === p.id);
          if (inC && typeof p.stock === 'number') {
            return { ...p, stock: Math.max(0, p.stock - inC.quantity), updatedAt: Date.now() };
          }
          return p;
        }),
      { reason: 'ઓનલાઇન બિલ', refNo: orderId }
    );

    // Collect ALL attached files across all cart items (including PVC front & back, multi-file print jobs, etc.)
    const collectedAttachedFiles: Array<{
      id: string;
      fileName: string;
      fileDataUrl?: string;
      fileSize?: number;
      itemName?: string;
      copies?: number;
      pages?: number;
      colorMode?: 'black_white' | 'color' | 'pvc_card';
      sideOption?: 'single_side' | 'double_side';
      paperSize?: 'A4' | 'A5' | 'Legal' | '4x6 Photo' | 'PVC Card';
      lamination?: boolean;
    }> = [];

    cart.forEach(c => {
      // Check if this item is a genuine custom upload / xerox / print service
      const isCustomPrintService = Boolean(
        c.product.isCustomUpload ||
        c.product.category === 'printing' ||
        (c.product.isService && (c.product.nameGu.includes('ઝેરોક્ષ') || c.product.nameGu.includes('પ્રિન્ટ') || c.product.nameGu.includes('PVC') || c.product.nameGu.includes('લેમિનેશન') || c.product.nameGu.includes('ફાઇલ')))
      );

      const isPvc = c.product.nameGu.includes('PVC');
      const isColor = c.product.nameGu.includes('કલર');
      const isDouble = c.product.nameGu.includes('બંને બાજુ');
      const isLam = c.product.nameGu.includes('લેમિનેશન');
      const pageMatch = c.product.nameGu.match(/(\d+)\s*પેજ/);
      const parsedPages = pageMatch ? parseInt(pageMatch[1], 10) : 1;

      // 1. Customer uploaded files via Xerox/Print widget
      if (c.product.attachedFiles && c.product.attachedFiles.length > 0) {
        c.product.attachedFiles.forEach((af, idx) => {
          const fileId = af.id || `f-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`;
          collectedAttachedFiles.push({
            id: fileId,
            fileName: af.fileName || `${c.product.nameGu.slice(0, 25)}.pdf`,
            fileDataUrl: af.fileDataUrl,
            fileSize: af.fileSize || Math.round(af.fileDataUrl.length * 0.75),
            itemName: c.product.nameGu,
            copies: c.quantity || 1,
            pages: af.pages || parsedPages || 1,
            colorMode: isPvc ? 'pvc_card' : isColor ? 'color' : 'black_white',
            sideOption: isDouble ? 'double_side' : 'single_side',
            paperSize: isPvc ? 'PVC Card' : 'A4',
            lamination: isLam
          });
          // Save to Firestore & IndexedDB storage immediately
          if (af.fileDataUrl) {
            saveFileToCloudStorage(
              fileId,
              af.fileDataUrl,
              af.fileName,
              af.fileName?.match(/\.(jpg|jpeg|png|webp)$/i) ? 'image/jpeg' : 'application/pdf',
              af.fileSize
            ).catch(() => {});
          }
        });
      } else if (isCustomPrintService) {
        // 2. Only if item is an explicit custom print service with customer-uploaded files
        if (c.product.galleryImages && c.product.galleryImages.length > 0) {
          c.product.galleryImages.forEach((img, idx) => {
            const fileId = `f-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`;
            const sideName = idx === 0 ? 'આગળની બાજુ (Front)' : 'પાછળની બાજુ (Back)';
            const fName = isPvc ? `${sideName} - ${c.product.nameGu.slice(0, 25)}.jpg` : `ફોટો-${idx + 1}.jpg`;
            collectedAttachedFiles.push({
              id: fileId,
              fileName: fName,
              fileDataUrl: img,
              fileSize: Math.round(img.length * 0.75),
              itemName: c.product.nameGu,
              copies: c.quantity || 1,
              pages: 1,
              colorMode: isPvc ? 'pvc_card' : 'color',
              sideOption: isDouble ? 'double_side' : 'single_side',
              paperSize: isPvc ? 'PVC Card' : 'A4',
              lamination: isLam
            });
            saveFileToCloudStorage(fileId, img, fName, 'image/jpeg').catch(() => {});
          });
        } else if (c.product.imageUrl && (c.product.imageUrl.startsWith('data:') || c.product.imageUrl.startsWith('blob:'))) {
          const fileId = `f-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
          const fnMatch = c.product.nameGu.match(/\[([^\]]+)\]/);
          const fName = fnMatch ? fnMatch[1].trim() : `${c.product.nameGu.slice(0, 30)}.pdf`;
          collectedAttachedFiles.push({
            id: fileId,
            fileName: fName,
            fileDataUrl: c.product.imageUrl,
            fileSize: Math.round(c.product.imageUrl.length * 0.75),
            itemName: c.product.nameGu,
            copies: c.quantity || 1,
            pages: parsedPages || 1,
            colorMode: isPvc ? 'pvc_card' : isColor ? 'color' : 'black_white',
            sideOption: isDouble ? 'double_side' : 'single_side',
            paperSize: isPvc ? 'PVC Card' : 'A4',
            lamination: isLam
          });
          saveFileToCloudStorage(
            fileId,
            c.product.imageUrl,
            fName,
            fName.match(/\.(jpg|jpeg|png|webp)$/i) ? 'image/jpeg' : 'application/pdf'
          ).catch(() => {});
        }
      }
      // Note: Regular stationery products (notebooks, pens, files, etc.) do NOT get added to print files
    });

    const newOrder: OrderRecord = {
      id: `ord-${Date.now()}`,
      invoiceNo: orderId,
      date: dateFormatted,
      customerName: orderDetails.customerName,
      mobile: orderDetails.mobile,
      address: orderDetails.address,
      state: orderDetails.state,
      district: orderDetails.district,
      taluka: orderDetails.taluka,
      village: orderDetails.village,
      pincode: orderDetails.pincode,
      deliveryCharge: deliveryCharge,
      deliveryType: orderDetails.deliveryType,
      packageWeightKg: orderDetails.packageWeightKg,
      platformFee: platformFee,
      packingCharge: packingCharge,
      otherFee: otherFee,
      otherFeeLabel: orderDetails.otherFeeLabel,
      paymentDetails: orderDetails.transactionId ? {
        transactionId: orderDetails.transactionId,
        referenceNo: orderDetails.transactionId
      } : undefined,
      items: cart.map(c => {
        const fnMatch = c.product.nameGu.match(/\[(ફાઇલ|આગળ|પાછળ):\s*([^\]]+)\]/);
        const fileName = fnMatch ? fnMatch[2].trim() : undefined;
        const detected = detectHsnAndGst(c.product.nameGu, c.product.category);
        return {
          name: c.product.nameGu,
          qty: c.quantity,
          price: c.product.price,
          costPrice: safeNum(c.product.costPrice) > 0 ? Number(fmtFixed(safeNum(c.product.costPrice))) : undefined,
          unit: c.product.unit,
          productId: c.product.id,
          hsnCode: c.product.hsnCode || detected.hsnCode,
          gstRate: c.product.gstRate !== undefined ? c.product.gstRate : detected.gstRate,
          fileDataUrl: c.product.imageUrl?.startsWith('data:') || c.product.imageUrl?.startsWith('http') || c.product.imageUrl?.startsWith('blob:') ? c.product.imageUrl : undefined,
          fileName: fileName
        };
      }),
      attachedFiles: collectedAttachedFiles.map(af => ({
        id: af.id,
        fileName: af.fileName,
        fileDataUrl: af.fileDataUrl,
        fileSize: af.fileSize,
        itemName: af.itemName
      })),
      subtotal: subtotal,
      discount: discountAmount,
      tax: 0,
      total: totalAmount,
      paymentMode: orderDetails.paymentMode as any,
      paymentStatus: orderDetails.paymentMode === 'Cash' ? 'બાકી' : 'Paid',
      orderType: 'online',
      orderStatus: 'placed',
      paymentScreenshot: orderDetails.paymentScreenshot,
      statusUpdatedAt: dateFormatted,
      profit: totalProfit,
      notes: orderDetails.discountCode ? `પ્રોમો કોડ: ${orderDetails.discountCode}` : ''
    };

    // Save order locally & (if verified admin) directly to private store_data/orders.
    // If unauthenticated customer, safely drop into write-only public_orders (ZERO read/leak possible!)
    if (isFirebaseAdmin) {
      getActiveOrdersSetter()(prev => [newOrder, ...prev.filter(o => o.id !== newOrder.id)]);
    } else {
      getActiveOrdersSetter()(prev => [newOrder, ...prev.filter(o => o.id !== newOrder.id)]);
      const dropboxPayload: Record<string, any> = {
        id: newOrder.id,
        invoiceNo: newOrder.invoiceNo,
        date: newOrder.date,
        customerName: (newOrder.customerName || 'ગ્રાહક').slice(0, 150),
        mobile: (newOrder.mobile || '0000000000').slice(0, 30),
        address: (newOrder.address || '').slice(0, 600),
        items: (newOrder.items || []).slice(0, 100).map(it => ({
          name: it.name,
          qty: it.qty,
          price: it.price,
          unit: it.unit,
          productId: it.productId || '',
          hsnCode: it.hsnCode || '',
          gstRate: it.gstRate ?? 0,
          fileName: it.fileName || ''
        })),
        subtotal: Number(newOrder.subtotal) || 0,
        discount: Number(newOrder.discount) || 0,
        tax: Number(newOrder.tax) || 0,
        total: Number(newOrder.total) || 0,
        paymentMode: String(newOrder.paymentMode || 'Cash').slice(0, 40),
        paymentStatus: String(newOrder.paymentStatus || 'બાકી').slice(0, 40),
        orderType: 'online',
        orderStatus: 'placed',
        notes: (newOrder.notes || '').slice(0, 600),
        createdAt: Date.now()
      };
      setDoc(doc(db, 'public_orders', newOrder.id), dropboxPayload).catch(() => {});
    }
    setAdminUnreadOrdersCount(prev => prev + 1);
    showToast(`🔔 નવો ઑર્ડર મળ્યો! ગ્રાહક: ${newOrder.customerName} (₹${newOrder.total})`);

    // Also register in Print Jobs collection if files or print services are attached
    if (collectedAttachedFiles.length > 0) {
      const newPrintJob: PrintJobRecord = {
        id: `job-${Date.now()}`,
        jobNo: `PRN-${orderId.slice(-4).toUpperCase()}`,
        customerName: orderDetails.customerName,
        mobile: orderDetails.mobile,
        address: orderDetails.address || 'ઓનલાઇન ઓર્ડર',
        deliveryType: 'pickup',
        files: collectedAttachedFiles.map((af, idx) => {
          const fname = af.fileName || `document-${idx + 1}.pdf`;
          const isImg = Boolean(fname.match(/\.(jpg|jpeg|png|webp|bmp|gif)$/i));
          const isPdf = Boolean(fname.match(/\.pdf$/i));
          const isExcel = Boolean(fname.match(/\.(xls|xlsx|csv)$/i));
          return {
            id: af.id || `f-${Date.now()}-${idx}`,
            fileName: fname,
            fileSize: af.fileSize || 1024 * 200,
            fileType: isImg ? 'image/jpeg' : isPdf ? 'application/pdf' : isExcel ? 'application/vnd.ms-excel' : 'application/octet-stream',
            fileDataUrl: af.fileDataUrl,
            copies: af.copies || 1,
            pages: af.pages || 1,
            colorMode: af.colorMode || (isImg ? 'color' : 'black_white'),
            sideOption: af.sideOption || 'single_side',
            paperSize: af.paperSize || (isImg ? '4x6 Photo' : 'A4'),
            lamination: af.lamination || false,
            notes: af.itemName,
            uploadedToCloud: true,
            uploadStatus: 'completed',
            uploadProgress: 100
          };
        }),
        totalJobSize: collectedAttachedFiles.reduce((sum, af) => sum + (af.fileSize || 1024 * 200), 0),
        createdAt: dateFormatted,
        status: 'received',
        subtotal: subtotal,
        extraCharges: 0,
        discount: discountAmount,
        totalAmount: totalAmount,
        paymentStatus: 'Paid',
        paymentMode: orderDetails.paymentMode as any,
        notes: `ઓર્ડર #${orderId} સાથે જોડાયેલ ગ્રાહકની ફાઇલો (PDF, JPG, PNG, Excel)`
      };

      setPrintJobs(prev => [newPrintJob, ...prev]);
    }

    // Update Stats
    setStats(s => ({
      ...s,
      dailySales: Number(fmtFixed(safeNum(s?.dailySales) + safeNum(totalAmount))),
      itemsSold: safeNum(s?.itemsSold) + cart.reduce((acc, curr) => acc + safeNum(curr.quantity), 0),
      totalBills: safeNum(s?.totalBills) + 1,
      netProfit: Number(fmtFixed(safeNum(s?.netProfit) + safeNum(totalProfit)))
    }));

    // Clear Cart, Close Drawer & Show Instant Success Modal (without full invoice for customer privacy)
    setCart([]);
    setIsCartDrawerOpen(false);
    setIsSuccessModal(true);
    setActiveInvoiceOrder(null); // Explicitly hide invoice from customer
    showToast(`🎉 ઓર્ડર #${newOrder.invoiceNo} સફળતાપૂર્વક નોંધાઈ ગયો!`);

  };

  // DELETE BILL / ORDER - Opens In-App Modal -> Auto-restocks and Moves to Trash Bin
  const handleDeleteOrder = (orderId: string) => {
    const orderToDelete = currentOrders.find(o => o.id === orderId);
    if (!orderToDelete) return;

    setDeleteConfirmTarget({
      type: 'order',
      id: orderId,
      title: `બિલ #${orderToDelete.invoiceNo} - ${orderToDelete.customerName}`,
      subtitle: `કુલ રકમ: ₹${orderToDelete.total} | ${orderToDelete.items.length} આઇટમ્સ | ${orderToDelete.paymentMode}`,
      data: orderToDelete
    });
  };

  // RESTORE ITEMS FROM TRASH BIN (STRICTLY IN ACTIVE SHOP!)
  const handleRestoreTrashRecord = (record: TrashRecord) => {
    const activeTrashSetter = getActiveTrashSetter();
    if (record.type === 'product') {
      const prod: ProductItem = { ...record.data, updatedAt: Date.now() };
      removeDeletedId(currentProductLocalKey, prod.id);
      getActivePosSetter()(prev => [prod, ...prev.filter(p => p.id !== prod.id)]);
      activeTrashSetter(prev => prev.filter(t => t.id !== record.id));
      showToast(`🔄 પ્રોડક્ટ "${prod.nameGu}" સ્ટોકમાં પાછી ઉમેરાઈ ગઈ!`);
    } else if (record.type === 'order') {
      const ord: OrderRecord = { ...record.data, updatedAt: Date.now() };
      removeDeletedId(currentOrderLocalKey, ord.id);
      if (ord.invoiceNo) removeDeletedId(currentOrderLocalKey, ord.invoiceNo);
      getActiveOrdersSetter()(prev => [ord, ...prev.filter(o => o.id !== ord.id)]);

      // Re-deduct stock for the restored order with audit log
      applyInventoryUpdate(
        prev =>
          prev.map(p => {
            const matched = ord.items.find(i => i.productId === p.id || i.name === p.nameGu || i.name === p.nameEn);
            if (matched && typeof p.stock === 'number') {
              return { ...p, stock: Math.max(0, p.stock - matched.qty), updatedAt: Date.now() };
            }
            return p;
          }),
        { reason: 'બિલ રીસ્ટોર', refNo: ord.invoiceNo }
      );

      getActiveStatsSetter()(s => ({
        ...s,
        dailySales: Number(fmtFixed(safeNum(s?.dailySales) + safeNum(ord.total))),
        totalBills: safeNum(s?.totalBills) + 1,
        itemsSold: safeNum(s?.itemsSold) + (ord.items || []).reduce((acc, curr) => acc + safeNum(curr.qty), 0)
      }));

      activeTrashSetter(prev => prev.filter(t => t.id !== record.id));
      showToast(`🔄 બિલ #${ord.invoiceNo} ઓર્ડર લિસ્ટમાં પાછું આવી ગયું!`);
    } else if (record.type === 'expense') {
      const exp: ExpenseRecord = record.data;
      if (exp?.id) removeDeletedId(currentExpensesLocalKey, exp.id);
      getActiveExpensesSetter()(prev => [exp, ...prev.filter(e => e.id !== exp.id)]);
      activeTrashSetter(prev => prev.filter(t => t.id !== record.id));
      showToast(`🔄 ખર્ચ રેકોર્ડ પાછો ઉમેરાઈ ગયો!`);
    } else if (record.type === 'khata_account') {
      const accData = record.data?.account || record.data;
      const txData = record.data?.transactions || [];
      if (accData) {
        if (accData.id) removeDeletedId(currentKhataAccountsLocalKey, accData.id);
        getActiveKhataAccountsSetter()(prev => [...prev.filter(a => a.id !== accData.id), accData]);
        if (txData && txData.length > 0) {
          txData.forEach((t: any) => { if (t?.id) removeDeletedId(currentKhataTxLocalKey, t.id); });
          const txIds = new Set(txData.map((t: any) => t.id));
          getActiveKhataTransactionsSetter()(prev => [...prev.filter(t => !txIds.has(t.id)), ...txData]);
        }
        activeTrashSetter(prev => prev.filter(t => t.id !== record.id));
        showToast(`🔄 ખાતું "${accData.name}" પાછું આવી ગયું!`);
      }
    } else if (record.type === 'khata_transaction') {
      const tx = record.data;
      if (tx) {
        if (tx.id) removeDeletedId(currentKhataTxLocalKey, tx.id);
        getActiveKhataTransactionsSetter()(prev => [...prev.filter(t => t.id !== tx.id), tx]);
        // Re-apply balance
        getActiveKhataAccountsSetter()(prev => prev.map(a => {
          if (a.id === tx.accountId) {
            const txAmt = tx.type === 'jama' ? tx.amount : -tx.amount;
            return {
              ...a,
              balance: a.balance + txAmt,
              totalGiven: tx.type === 'udhar' ? (a.totalGiven || 0) + tx.amount : (a.totalGiven || 0),
              totalReceived: tx.type === 'jama' ? (a.totalReceived || 0) + tx.amount : (a.totalReceived || 0)
            };
          }
          return a;
        }));
        activeTrashSetter(prev => prev.filter(t => t.id !== record.id));
        showToast(`🔄 ખાતાનો વ્યવહાર પાછો ઉમેરાઈ ગયો!`);
      }
    } else if (record.type === 'rojmel') {
      const entry = record.data;
      if (entry) {
        if (entry.id) removeDeletedId(currentRojmelLocalKey, entry.id);
        getActiveRojmelSetter()(prev => [...prev.filter(e => e.id !== entry.id), entry]);
        activeTrashSetter(prev => prev.filter(t => t.id !== record.id));
        showToast(`🔄 રોજમેળ એન્ટ્રી પાછી ઉમેરાઈ ગઈ!`);
      }
    } else if (record.type === 'bank_entry') {
      const entry = record.data;
      if (entry) {
        if (entry.id) removeDeletedId(currentBankEntriesLocalKey, entry.id);
        getActiveBankEntriesSetter()(prev => [...prev.filter(e => e.id !== entry.id), entry]);
        activeTrashSetter(prev => prev.filter(t => t.id !== record.id));
        showToast(`🔄 બેંક એન્ટ્રી પાછી ઉમેરાઈ ગઈ!`);
      }
    }
  };

  // PERMANENT DELETE FROM TRASH - Opens In-App Modal
  const handlePermanentDeleteTrash = (record: TrashRecord) => {
    setDeleteConfirmTarget({
      type: 'trash_item',
      id: record.id,
      title: record.title,
      subtitle: record.summary,
      data: record
    });
  };

  // EMPTY ENTIRE TRASH BIN - Opens In-App Modal
  const handleEmptyAllTrash = () => {
    if (currentTrashList.length === 0) {
      showToast('ℹ️ ટ્રેશ બિન પહેલેથી જ ખાલી છે.');
      return;
    }
    setDeleteConfirmTarget({
      type: 'all_trash',
      id: 'all',
      title: 'ટ્રેશ બિનની તમામ વસ્તુઓ',
      subtitle: `કુલ ${currentTrashList.length} આઇટમ્સ કાયમી ડિલીટ થશે`
    });
  };

  // CENTRAL EXECUTION HANDLER FOR CONFIRMED DELETIONS (Works 100% reliably in all browsers/iframes)
  const handleExecuteConfirmedDelete = () => {
    if (!deleteConfirmTarget) return;

    const activeTrashSetter = getActiveTrashSetter();
    const { type, id, data } = deleteConfirmTarget;
    const now = new Date();
    const dateFormatted = `${now.toLocaleDateString('en-GB')} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

    if (type === 'product') {
      const itemToDelete: ProductItem = data || currentPosItems.find(p => p.id === id);
      if (itemToDelete) {
        const trashRec: TrashRecord = {
          id: `trash-${Date.now()}`,
          type: 'product',
          title: itemToDelete.nameGu,
          deletedAt: dateFormatted,
          summary: `ભાવ: ₹${itemToDelete.price} | સ્ટોક: ${itemToDelete.stock} ${itemToDelete.unit} | કેટેગરી: ${itemToDelete.category}`,
          data: itemToDelete
        };
        activeTrashSetter(prev => [trashRec, ...prev]);
        const remaining = currentPosItems.filter(item => item.id !== id);
        persistProductChanges(remaining, id);
        if (editingItem?.id === id) setEditingItem(null);
        showToast(`🗑️ "${itemToDelete.nameGu}" ડિલીટ થઈ ટ્રેશ બિનમાં ખસેડવામાં આવી!`);
      }
    } else if (type === 'order') {
      const orderToDelete: OrderRecord = data || currentOrders.find(o => o.id === id);
      if (orderToDelete) {
        // Restore inventory stock for all items in the deleted order with audit log
        applyInventoryUpdate(
          prev =>
            prev.map(p => {
              if (typeof p.stock !== 'number') return p;
              const matchedItems = orderToDelete.items.filter(
                it => it.productId === p.id || it.name === p.nameGu || it.name === p.nameEn || it.name?.startsWith(p.nameGu)
              );
              if (matchedItems.length === 0) return p;

              let totalRestore = 0;
              const boxPacking = p.boxPackingQty || 10;
              const isBoxStock = ['બોક્સ', 'પેકેટ', 'box', 'packet', 'pkt'].some(u => (p.unit || '').toLowerCase().includes(u.toLowerCase()));
              matchedItems.forEach(it => {
                const isLoose = Boolean(it.isLoose || (it.name && it.name.includes('(છૂટક)')));
                if (isLoose) {
                  totalRestore += isBoxStock ? it.qty / boxPacking : it.qty;
                } else {
                  totalRestore += !isBoxStock && (it.unit === 'બોક્સ' || it.unit === 'પેકેટ') ? it.qty * boxPacking : it.qty;
                }
              });
              return { ...p, stock: Number(fmtFixed(safeNum(p.stock) + safeNum(totalRestore))), updatedAt: Date.now() };
            }),
          { reason: 'બિલ ડિલીટ રીસ્ટોક', refNo: orderToDelete.invoiceNo }
        );

        // calculate profit to deduct
        const totalProfitToDeduct = typeof orderToDelete.profit === 'number' && !isNaN(orderToDelete.profit)
          ? orderToDelete.profit
          : (orderToDelete.items || []).reduce((sum, item) => {
              if (item.productId) {
                const prod = currentPosItems.find(p => p.id === item.productId);
                if (prod) {
                  const isLoose = Boolean(item.isLoose || (item.name && item.name.includes('(છૂટક)')));
                  const unitCost = getEffectiveCostPrice(prod, isLoose);
                  return sum + (Math.max(0, safeNum(item.price) - unitCost) * safeNum(item.qty));
                }
              }
              return sum + (safeNum(item.price) * safeNum(item.qty) * 0.1);
            }, 0);

        // Deduct from business stats
        getActiveStatsSetter()(s => ({
          ...s,
          dailySales: Math.max(0, Number(fmtFixed(safeNum(s?.dailySales) - safeNum(orderToDelete.total)))),
          totalBills: Math.max(0, safeNum(s?.totalBills) - 1),
          itemsSold: Math.max(
            0,
            safeNum(s?.itemsSold) - (orderToDelete.items || []).reduce((acc, curr) => acc + safeNum(curr.qty), 0)
          ),
          netProfit: Math.max(0, Number(fmtFixed(safeNum(s?.netProfit) - safeNum(totalProfitToDeduct))))
        }));

        const trashRec: TrashRecord = {
          id: `trash-${Date.now()}`,
          type: 'order',
          title: `બિલ #${orderToDelete.invoiceNo} - ${orderToDelete.customerName}`,
          deletedAt: dateFormatted,
          summary: `રકમ: ₹${orderToDelete.total} | તારીખ: ${orderToDelete.date} | આઇટમ્સ: ${orderToDelete.items.length} | પેમેન્ટ: ${orderToDelete.paymentMode}`,
          data: orderToDelete
        };

        // Mark associated files and order as deleted in cloud registry
        if (orderToDelete.attachedFiles) {
          orderToDelete.attachedFiles.forEach(af => {
            if (af.id) {
              markCloudFileAsDeleted(af.id);
              deleteFileFromCloudStorage(af.id).catch(() => {});
            }
          });
        }
        markCloudFileAsDeleted(orderToDelete.id);
        if (orderToDelete.invoiceNo) markCloudFileAsDeleted(orderToDelete.invoiceNo);

        // Record deleted ID and remove order ONLY from the ACTIVE store's real localStorage key & setter
        const ordDel = getDeletedIds(currentOrderLocalKey);
        ordDel.add(orderToDelete.id);
        if (orderToDelete.invoiceNo) ordDel.add(orderToDelete.invoiceNo);
        saveDeletedIds(currentOrderLocalKey, ordDel);

        const cur = localStorage.getItem(currentOrderLocalKey);
        if (cur) {
          try {
            const list = JSON.parse(cur);
            if (Array.isArray(list)) {
              const filtered = list.filter((o: any) => o.id !== id && o.invoiceNo !== orderToDelete.invoiceNo);
              safeLocalStorageSet(currentOrderLocalKey, filtered);
              safeLocalStorageSet(`${currentOrderLocalKey}_backup`, filtered);
            }
          } catch (e) {}
        }

        getActiveOrdersSetter()(prev => prev.filter(o => o.id !== id && o.invoiceNo !== orderToDelete.invoiceNo));

        activeTrashSetter(prev => [trashRec, ...prev]);
        showToast(`🗑️ બિલ #${orderToDelete.invoiceNo} ડિલીટ થયું અને માલ સ્ટોકમાં જમા થયો!`);
      }
    } else if (type === 'expense') {
      const expToDelete: ExpenseRecord = data || currentExpenses.find(e => e.id === id);
      if (expToDelete) {
        saveDeletedIds(currentExpensesLocalKey, id);
        const trashRec: TrashRecord = {
          id: `trash-${Date.now()}`,
          type: 'expense',
          title: expToDelete.title,
          deletedAt: dateFormatted,
          summary: `રકમ: ₹${expToDelete.amount} | કેટેગરી: ${expToDelete.category} | તારીખ: ${expToDelete.date}`,
          data: expToDelete
        };
        activeTrashSetter(prev => [trashRec, ...prev]);
        getActiveExpensesSetter()(prev => prev.filter(e => e.id !== id));
        showToast(`🗑️ ખર્ચ એન્ટ્રી ટ્રેશ બિનમાં ખસેડાઈ!`);
      }
    } else if (type === 'purchase') {
      const purToDelete: PurchaseRecord = data || currentPurchases.find(p => p.id === id);
      if (purToDelete) {
        saveDeletedIds(currentPurchasesLocalKey, id);
        const trashRec: TrashRecord = {
          id: `trash-${Date.now()}`,
          type: 'order',
          title: `ખરીદી બિલ #${purToDelete.billNo || ''} - ${purToDelete.supplierName}`,
          deletedAt: dateFormatted,
          summary: `રકમ: ₹${purToDelete.totalAmount} | તારીખ: ${purToDelete.date}`,
          data: purToDelete
        };
        activeTrashSetter(prev => [trashRec, ...prev]);
        getActivePurchasesSetter()(prev => prev.filter(p => p.id !== id));
        showToast(`🗑️ ખરીદી બિલ #${purToDelete.billNo || ''} ડિલીટ થઈ ગયું!`);
      }
    } else if (type === 'trash_item') {
      const itemToDelete = currentTrashList.find(t => t.id === id);
      if (itemToDelete) {
        if (itemToDelete.type === 'order' && itemToDelete.data) {
          const ord = itemToDelete.data as OrderRecord;
          if (ord.attachedFiles) {
            ord.attachedFiles.forEach(af => {
              if (af.id) markCloudFileAsDeleted(af.id);
            });
          }
          if (ord.id) markCloudFileAsDeleted(ord.id);
          if (ord.invoiceNo) markCloudFileAsDeleted(ord.invoiceNo);
          const ordDeleted = getDeletedIds(currentOrderLocalKey);
          if (ord.id) ordDeleted.add(ord.id);
          if (ord.invoiceNo) ordDeleted.add(ord.invoiceNo);
          saveDeletedIds(currentOrderLocalKey, ordDeleted);
        }
        saveDeletedIds(currentTrashLocalKey, itemToDelete.id);
      }
      activeTrashSetter(prev => prev.filter(t => t.id !== id));
      showToast(`❌ આઇટમ કાયમી ધોરણે ડિલીટ થઈ ગઈ.`);
    } else if (type === 'all_trash') {
      const ordDeleted = getDeletedIds(currentOrderLocalKey);
      const trashDeleted = getDeletedIds(currentTrashLocalKey);
      currentTrashList.forEach(item => {
        trashDeleted.add(item.id);
        if (item.type === 'order' && item.data) {
          const ord = item.data as OrderRecord;
          if (ord.attachedFiles) {
            ord.attachedFiles.forEach(af => {
              if (af.id) markCloudFileAsDeleted(af.id);
            });
          }
          if (ord.id) {
            markCloudFileAsDeleted(ord.id);
            ordDeleted.add(ord.id);
          }
          if (ord.invoiceNo) {
            markCloudFileAsDeleted(ord.invoiceNo);
            ordDeleted.add(ord.invoiceNo);
          }
        }
      });
      saveDeletedIds(currentOrderLocalKey, ordDeleted);
      saveDeletedIds(currentTrashLocalKey, trashDeleted);
      activeTrashSetter([]);
      showToast('🧹 ટ્રેશ બિન આખું ખાલી થઈ ગયું!');
    }

    setDeleteConfirmTarget(null);
  };

  // UPDATE ORDER STATUS (e.g. placed -> confirmed -> packed -> out_for_delivery -> delivered)
  const handleUpdateOrderStatus = (orderId: string, newStatus: OrderRecord['orderStatus']) => {
    const now = new Date();
    const timeFormatted = `${now.toLocaleDateString('en-GB')} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const matchedOrder = currentOrders.find(o => o.id === orderId);

    const updateFn = (prev: OrderRecord[]) =>
      prev.map(o => {
        if (o.id === orderId) {
          return {
            ...o,
            orderStatus: newStatus,
            statusUpdatedAt: timeFormatted,
            ...(newStatus === 'confirmed' ? { paymentStatus: 'Paid' as const } : {})
          };
        }
        return o;
      });

    getActiveOrdersSetter()(updateFn);

    if (newStatus === 'delivered' && matchedOrder) {
      const custMobile = (matchedOrder.mobile || '').replace(/\D/g, '');
      const custName = matchedOrder.customerName || 'ગ્રાહક';
      const thankYouMsg = `🙏 *પ્રિષા સ્ટેશનરી & ઝેરોક્ષ* તરફથી નમસ્તે!\n\nઆદરણીય *${custName}*,\nઆપનો ઓર્ડર *#${matchedOrder.invoiceNo}* (કુલ રકમ: *₹${matchedOrder.total}*) સફળતાપૂર્વક પૂર્ણ અને ડિલિવર થઈ ગયો છે. ✅\n\nઅમારી સેવા પસંદ કરવા બદલ આપનો ખૂબ ખૂબ આભાર! 🌟\nફરી પધારજો! 😊\n\n- પ્રિષા સ્ટેશનરી & ઝેરોક્ષ\nસંચાલક: BHARAT CHAUDHARY`;

      if (custMobile && custMobile.length >= 10) {
        const clean10 = custMobile.slice(-10);
        const waUrl = `https://wa.me/91${clean10}?text=${encodeURIComponent(thankYouMsg)}`;
        window.open(waUrl, '_blank');
        showToast(`📲 ગ્રાહક ${custName} ને WhatsApp આભાર મેસેજ મોકલાયો!`);
      } else {
        showToast(`✅ ઓર્ડર પૂર્ણ થયો! (ગ્રાહક મોબાઈલ નં. નોંધાયેલ નથી)`);
      }
    } else {
      showToast(`✅ ઓર્ડર સ્ટેટસ અપડેટ થઈ ગયું!`);
    }
  };

  // DIRECT INVENTORY STOCK NUMBER UPDATE (e.g. typing 100 directly)
  const handlePriceOrDiscountUpdate = (productId: string, field: 'price' | 'mrp' | 'discount', value: string) => {
    const val = parseFloat(value);
    const setter = getActivePosSetter();
    
    setter(prev => prev.map(p => {
      if (p.id === productId) {
        const updated = { ...p, updatedAt: Date.now() };
        let mrp = field === 'mrp' ? (isNaN(val) ? 0 : val) : (p.mrp || p.price);
        
        // If we are applying a discount but MRP is blank, use current price as MRP
        if (field === 'discount' && !p.mrp) {
          mrp = p.price;
          updated.mrp = mrp;
        }

        if (field === 'discount') {
          const discount = isNaN(val) ? 0 : val;
          updated.discountPercent = discount;
          updated.price = Math.round(mrp * (1 - discount / 100));
        } else if (field === 'price') {
          const price = isNaN(val) ? 0 : val;
          updated.price = price;
          if (mrp > 0) {
            updated.discountPercent = Math.round(((mrp - price) / mrp) * 100);
          }
        } else if (field === 'mrp') {
          updated.mrp = mrp;
          if (updated.discountPercent !== undefined && updated.discountPercent > 0) {
            updated.price = Math.round(mrp * (1 - updated.discountPercent / 100));
          } else if (updated.price > 0 && mrp > 0) {
            updated.discountPercent = Math.round(((mrp - updated.price) / mrp) * 100);
          }
        }
        return updated;
      }
      return p;
    }));
  };

  const handleDirectStockUpdate = (productId: string, newStockVal: string) => {
    const parsed = Number(newStockVal);
    if (newStockVal.trim() === '' || isNaN(parsed)) return;
    const validStock = Math.max(0, parsed);
    const existing = currentPosItems.find(p => p.id === productId);
    if (existing && Number(existing.stock) === validStock) return;

    applyInventoryUpdate(
      prev =>
        prev.map(p => (p.id === productId ? { ...p, stock: validStock, updatedAt: Date.now() } : p)),
      { reason: 'એડમિન ડાયરેક્ટ અપડેટ' }
    );
    showToast(`✅ સ્ટોક અપડેટ થયો (${validStock})`);
  };

  const handleOpenStockBatch = (item: ProductItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (isAdminUnlocked) {
      setStockBatchProduct(item);
    } else {
      promptSecurityPassword(
        `નવો સ્ટોક & સરેરાશ ભાવ: ${item.nameGu}`,
        'નવો સ્ટોક બેચ ઉમેરવા પાસવર્ડ દાખલ કરો',
        () => {
          setStockBatchProduct(item);
        }
      );
    }
  };

  const handleConfirmStockBatch = (payload: {
    productId: string;
    newStock: number;
    newCostPrice: number;
    newSellingPrice: number;
    newLooseCostPrice?: number;
    addedQty: number;
    incomingUnitCost: number;
    mode: 'weighted_avg' | 'replace' | 'keep_old';
    note?: string;
    purchaseRecord?: Omit<PurchaseRecord, 'id'>;
    historyEntry: NonNullable<ProductItem['costHistory']>[number];
  }) => {
    const existing = currentPosItems.find(p => p.id === payload.productId);
    if (!existing) return;

    const unitLabel = existing.unit || 'નંગ';
    const modeLabel = payload.mode === 'weighted_avg' ? 'સરેરાશ' : payload.mode === 'replace' ? 'નવો ભાવ' : 'જૂનો ભાવ';
    const logReason = `નવો બેચ (+${fmtCurrencyClean(payload.addedQty)} @ ₹${fmtCurrencyClean(payload.incomingUnitCost)} → ${modeLabel} ₹${fmtCurrencyClean(payload.newCostPrice)})`;

    applyInventoryUpdate(
      prev =>
        prev.map(p => {
          if (p.id !== payload.productId) return p;
          const prevHistory = Array.isArray(p.costHistory) ? p.costHistory : [];
          return {
            ...p,
            stock: payload.newStock,
            costPrice: payload.newCostPrice,
            price: payload.newSellingPrice,
            looseCostPrice: payload.newLooseCostPrice !== undefined ? payload.newLooseCostPrice : p.looseCostPrice,
            costHistory: [payload.historyEntry, ...prevHistory].slice(0, 15),
            updatedAt: Date.now()
          };
        }),
      { reason: logReason, refNo: payload.note ? payload.note.slice(0, 30) : undefined }
    );

    if (payload.purchaseRecord) {
      const newPurchase: PurchaseRecord = {
        id: `pur-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        ...payload.purchaseRecord
      };
      getActivePurchasesSetter()(prev => [newPurchase, ...prev]);
    }

    setStockBatchProduct(null);
    showToast(
      `✅ "${existing.nameGu}" સ્ટોક: ${fmtCurrencyClean(payload.newStock)} ${unitLabel} | નવો ખરીદ ભાવ: ₹${fmtCurrencyClean(payload.newCostPrice)}`
    );
  };

  // SAVE EDITED ORDER
  const handleSaveOrderEdit = (updatedOrder: OrderRecord) => {
    getActiveOrdersSetter()(prev => prev.map(o => (o.id === updatedOrder.id ? updatedOrder : o)));
    setEditingOrder(null);
    showToast(`✅ બિલ #${updatedOrder.invoiceNo} અપડેટ થઈ ગયું!`);
  };

  // DOWNLOAD UPLOADED DOCUMENT / FILE (PDF, JPG, PNG, EXCEL, DOC)
  const downloadDocumentFile = async (
    dataUrl: string | undefined,
    fileName: string,
    fileId?: string,
    orderInfo?: { invoiceNo?: string; customerName?: string; mobile?: string; itemsSummary?: string }
  ) => {
    const cleanFileName = (fileName || `document-${Date.now()}.pdf`).trim();
    showToast(`⏳ "${cleanFileName}" ડાઉનલોડ થઈ રહ્યું છે...`);

    const ok = await downloadFileSafely(dataUrl, cleanFileName, fileId);
    if (ok) {
      showToast(`📥 "${cleanFileName}" ડાઉનલોડ થઈ ગયું!`);
      return;
    }

    // Fallback: Generate printable document record slip
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1100;
      canvas.height = 750;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 1100, 750);

        ctx.fillStyle = '#0B1E48';
        ctx.fillRect(0, 0, 1100, 120);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText('PRISHA STATIONERY & XEROX', 40, 68);
        ctx.font = '18px sans-serif';
        ctx.fillText('CUSTOMER PRINT & XEROX DOCUMENT SLIP', 40, 100);

        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText(`📄 ફાઇલ: ${cleanFileName}`, 40, 190);

        ctx.font = '20px sans-serif';
        ctx.fillText(`ઓર્ડર નંબર: #${orderInfo?.invoiceNo || 'N/A'}`, 40, 245);
        ctx.fillText(`ગ્રાહકનું નામ: ${orderInfo?.customerName || 'ગ્રાહક'} (📞 ${orderInfo?.mobile || 'N/A'})`, 40, 290);
        ctx.fillText(`તારીખ: ${new Date().toLocaleString('en-IN')}`, 40, 335);

        if (orderInfo?.itemsSummary) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(40, 380, 1020, 180);
          ctx.strokeStyle = '#cbd5e1';
          ctx.strokeRect(40, 380, 1020, 180);

          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 20px sans-serif';
          ctx.fillText('પ્રિન્ટ વિગત (Print Specification):', 60, 425);
          ctx.font = '17px sans-serif';
          ctx.fillText(orderInfo.itemsSummary.slice(0, 95), 60, 470);
          if (orderInfo.itemsSummary.length > 95) {
            ctx.fillText(orderInfo.itemsSummary.slice(95, 190), 60, 505);
          }
        }

        const fallbackUrl = canvas.toDataURL('image/png');
        const dlName = cleanFileName.includes('.') ? cleanFileName : `${cleanFileName}.png`;
        await downloadFileSafely(fallbackUrl, dlName);
        showToast(`📥 "${cleanFileName}" ડાઉનલોડ થઈ ગયું!`);
        return;
      }
    } catch (err) {
      console.error('Download fallback error:', err);
    }

    showToast(`⚠️ આ ફાઇલ (${cleanFileName}) નો ડેટા મળ્યો નથી.`);
  };

  // OPEN ATTACHED FILE IN SCREEN VIEWER
  const handleOpenOrderFile = async (
    file: { id?: string; fileName: string; fileDataUrl?: string; fileSize?: number; fileType?: string },
    order?: OrderRecord
  ) => {
    setViewingOrderFile({
      id: file.id,
      fileName: file.fileName,
      fileDataUrl: file.fileDataUrl,
      fileSize: file.fileSize,
      customerName: order?.customerName || 'ગ્રાહક',
      invoiceNo: order?.invoiceNo
    });
    setOrderFileBlobUrl(null);
    setOrderFileLoading(true);
    setOrderFileProgress(15);

    try {
      let fileUrl = file.fileDataUrl;
      const needsFresh = isCorruptedOrNeedsFetch(fileUrl);
      if (needsFresh) {
        const lookupKey = file.id || file.fileName;
        fileUrl = await getFileFromCloudStorage(lookupKey, (prog) => {
          setOrderFileProgress(prog.percent);
        });
        if (!fileUrl && file.id && file.fileName && file.fileName !== file.id) {
          fileUrl = await getFileFromCloudStorage(file.fileName, (prog) => {
            setOrderFileProgress(prog.percent);
          });
        }
      }

      if (fileUrl) {
        setOrderFileBlobUrl(fileUrl);
      }
    } catch (e) {
      console.warn('Error opening order file:', e);
    } finally {
      setOrderFileLoading(false);
    }
  };

  // POS IN-BILL ITEM OPERATIONS
  const handlePosAddProduct = () => {
    if (!posSelectedProdId) {
      showToast('⚠️ કૃપા કરીને લિસ્ટમાંથી પ્રોડક્ટ પસંદ કરો!');
      return;
    }
    const prod = currentPosItems.find(p => p.id === posSelectedProdId);
    if (!prod) return;

    const qty = Math.max(1, posSelectedQty || 1);
    handlePosAddProductDirect(prod, qty, posSellAsLoose);
    setPosSelectedQty(1);
    setPosSellAsLoose(false);
  };

  const handlePosAddProductDirect = (prod: ProductItem, qty = 1, isLoose = false) => {
    const safeQty = Math.max(1, qty);
    const boxPacking = prod.boxPackingQty || 10;
    const loosePrice = typeof prod.loosePrice === 'number' && prod.loosePrice > 0
      ? prod.loosePrice
      : Math.max(1, Math.round(prod.price / boxPacking));
    const looseUnit = prod.looseUnit || 'નંગ';

    const itemName = isLoose ? `${prod.nameGu} (છૂટક)` : prod.nameGu;
    const itemPrice = isLoose ? loosePrice : prod.price;
    const itemUnit = isLoose ? looseUnit : prod.unit;
    const targetKey = isLoose ? `${prod.id}-loose` : prod.id;

    setPosBillItems(prev => {
      const existing = prev.find(item =>
        item.id === targetKey ||
        (isLoose
          ? (item.product?.id === prod.id && item.name.includes('(છૂટક)'))
          : (item.product?.id === prod.id && !item.name.includes('(છૂટક)')))
      );
      if (existing) {
        return prev.map(item =>
          item === existing ? { ...item, qty: item.qty + safeQty } : item
        );
      }
      return [
        ...prev,
        {
          id: targetKey,
          product: prod,
          name: itemName,
          qty: safeQty,
          price: itemPrice,
          unit: itemUnit
        }
      ];
    });
    showToast(`➕ "${itemName}" (+${safeQty} ${itemUnit}) બિલમાં ઉમેરાઈ!`);
  };

  const handlePosSetProductQty = (prod: ProductItem, nextQty: number, isLoose = false) => {
    const targetKey = isLoose ? `${prod.id}-loose` : prod.id;
    if (nextQty <= 0) {
      setPosBillItems(prev =>
        prev.filter(item =>
          isLoose
            ? item.id !== targetKey && !(item.product?.id === prod.id && item.name.includes('(છૂટક)'))
            : item.id !== targetKey && !(item.product?.id === prod.id && !item.name.includes('(છૂટક)'))
        )
      );
      return;
    }
    setPosBillItems(prev => {
      const existing = prev.find(item =>
        isLoose
          ? item.id === targetKey || (item.product?.id === prod.id && item.name.includes('(છૂટક)'))
          : item.id === targetKey || (item.product?.id === prod.id && !item.name.includes('(છૂટક)'))
      );
      if (existing) {
        return prev.map(item =>
          item === existing ? { ...item, qty: nextQty } : item
        );
      }
      const boxPacking = prod.boxPackingQty || 10;
      const loosePrice = typeof prod.loosePrice === 'number' && prod.loosePrice > 0
        ? prod.loosePrice
        : Math.max(1, Math.round(prod.price / boxPacking));
      const looseUnit = prod.looseUnit || 'નંગ';
      return [
        ...prev,
        {
          id: targetKey,
          product: prod,
          name: isLoose ? `${prod.nameGu} (છૂટક)` : prod.nameGu,
          qty: nextQty,
          price: isLoose ? loosePrice : prod.price,
          unit: isLoose ? looseUnit : prod.unit
        }
      ];
    });
  };

  const handlePosRemoveProductById = (productId: string) => {
    setPosBillItems(prev => prev.filter(item => item.product?.id !== productId));
    showToast('🗑️ આઇટમ બિલમાંથી કાઢી નાખી.');
  };

  const handlePosSetItemQtyDirect = (index: number, nextQty: number) => {
    const safeQty = Math.max(1, Math.floor(nextQty) || 1);
    setPosBillItems(prev =>
      prev.map((item, idx) => (idx === index ? { ...item, qty: safeQty } : item))
    );
  };

  const handlePosAddCustomItemDirect = (name: string, price: number, qty: number, unit: string) => {
    setPosBillItems(prev => [
      ...prev,
      {
        id: `pos-custom-${Date.now()}-${Math.random()}`,
        name: name.trim(),
        qty: Math.max(1, qty || 1),
        price: Math.max(0, price || 0),
        unit: (unit || 'નંગ').trim()
      }
    ]);
    showToast(`➕ "${name.trim()}" બિલમાં ઉમેરાઈ!`);
  };

  // Repeat a customer's historical order straight into Counter POS (Admin-only)
  const handleRepeatOrderToPos = (order: OrderRecord) => {
    if (!isAdminUnlocked) return;
    const rebuiltItems = (order.items || [])
      .filter(it => it && it.name && safeNum(it.qty) > 0)
      .map((it, idx) => {
        const cleanBaseName = String(it.name || '').replace(/\s*\(છૂટક\)\s*$/g, '').trim().toLowerCase();
        const isLoose = Boolean(it.isLoose) || String(it.name || '').includes('(છૂટક)');
        const matchedProd = currentPosItems.find(
          p =>
            (it.productId && p.id === it.productId) ||
            (it.itemCode && String(p.itemCode || '') === String(it.itemCode)) ||
            p.nameGu.trim().toLowerCase() === cleanBaseName ||
            p.nameEn.trim().toLowerCase() === cleanBaseName
        );
        const targetId = matchedProd
          ? (isLoose ? `${matchedProd.id}-loose` : matchedProd.id)
          : (it.id || `repeat-${Date.now()}-${idx}`);

        return {
          id: targetId,
          product: matchedProd,
          name: it.name,
          qty: Math.max(1, Math.round(safeNum(it.qty))),
          price: safeNum(it.price),
          unit: it.unit || (matchedProd ? (isLoose ? matchedProd.looseUnit || 'નંગ' : matchedProd.unit) : 'નંગ'),
        };
      });

    if (rebuiltItems.length === 0) {
      showToast('⚠️ આ ઓર્ડરમાં કોઈ આઇટમ મળી નથી.');
      return;
    }

    setPosBillItems(rebuiltItems);
    const custName = String(order.customerName || '').trim();
    if (custName && custName.toLowerCase() !== 'happy customer') {
      setPosCustomerName(custName);
    }
    if (order.mobile && String(order.mobile).trim()) {
      setPosCustomerMobile(String(order.mobile).trim());
    }
    setShowCustomerHistoryModal(false);
    setShowPosPickerModal(true);
    showToast(`🔁 બિલ #${order.invoiceNo} ની ${rebuiltItems.length} વસ્તુઓ POS માં લોડ થઈ!`);
  };

  const handlePosAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customPosName.trim()) {
      showToast('⚠️ કૃપા કરીને વસ્તુનું નામ લખો!');
      return;
    }
    const price = Number(customPosPrice) || 0;
    const qty = Number(customPosQty) || 1;

    setPosBillItems(prev => [
      ...prev,
      {
        id: `pos-custom-${Date.now()}`,
        name: customPosName.trim(),
        qty,
        price,
        unit: (customPosUnit || 'નંગ').trim()
      }
    ]);

    setCustomPosName('');
    setCustomPosPrice('50');
    setCustomPosQty('1');
    setCustomPosUnit('નંગ');
    setShowCustomPosInput(false);
    showToast(`➕ કસ્ટમ આઇટમ બિલમાં ઉમેરાઈ!`);
  };

  const handlePosUpdateItemQty = (index: number, delta: number) => {
    setPosBillItems(prev =>
      prev
        .map((item, idx) => {
          if (idx === index) {
            const nextQ = item.qty + delta;
            return nextQ > 0 ? { ...item, qty: nextQ } : null;
          }
          return item;
        })
        .filter(Boolean) as typeof prev
    );
  };

  const handlePosUpdateItemPrice = (index: number, newPrice: number) => {
    const safePrice = isNaN(newPrice) ? 0 : Math.max(0, newPrice);
    setPosBillItems(prev =>
      prev.map((item, idx) => (idx === index ? { ...item, price: safePrice } : item))
    );
  };

  const handlePosRemoveItem = (index: number) => {
    setPosBillItems(prev => prev.filter((_, idx) => idx !== index));
    showToast('🗑️ આઇટમ બિલમાંથી કાઢી નાખી.');
  };

  const handlePosClearBill = () => {
    setPosBillItems([]);
    setPosCustomerName('');
    setPosCustomerMobile('');
    setPosDiscount(0);
    setPosDiscountType('rs');
    setPosDiscountNote('');
    showToast('🧹 બિલ ક્લિયર થઈ ગયું.');
  };

  // POS DIRECT BILL GENERATOR (Admin) - Supports sequential order ID
  const handleGeneratePOSBill = () => {
    // Collect items either from posBillItems or fallback to cart
    const billItems = posBillItems.length > 0
      ? posBillItems.map(b => ({
          name: b.name,
          qty: b.qty,
          price: b.price,
          unit: b.unit,
          productId: b.product?.id,
          isLoose: b.id.includes('-loose') || b.name.includes('(છૂટક)')
        }))
      : cart.map(c => ({
          name: c.product.nameGu,
          qty: c.quantity,
          price: c.product.price,
          unit: c.product.unit,
          productId: c.product.id,
          isLoose: false
        }));

    if (billItems.length === 0) {
      showToast('⚠️ કૃપા કરીને બિલમાં વસ્તુઓ ઉમેરો!');
      return;
    }

    const orderId = getNextOrderNumber();
    const now = new Date();
    const dateFormatted = `${now.toLocaleDateString('en-GB')} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const billSubtotal = Number(fmtFixed(billItems.reduce((sum, item) => sum + safeNum(item.price) * safeNum(item.qty), 0)));
    const rawDiscountRs = posDiscountType === 'pct'
      ? (billSubtotal * Math.max(0, safeNum(posDiscount))) / 100
      : Math.max(0, safeNum(posDiscount));
    const actualDiscountRs = Number(fmtFixed(Math.min(billSubtotal, rawDiscountRs)));
    const finalTotal = Math.max(0, Number(fmtFixed(billSubtotal - actualDiscountRs)));
    
    // Calculate gross item profit, then subtract actual bill discount for exact net profit
    const grossProfit = billItems.reduce((sum, item) => {
      const prod = item.productId
        ? currentPosItems.find(p => p.id === item.productId)
        : currentPosItems.find(p => p.nameGu === item.name || item.name.startsWith(p.nameGu));
      if (prod && typeof prod.costPrice === 'number' && prod.costPrice > 0) {
        const isLoose = Boolean(item.isLoose || item.name.includes('(છૂટક)'));
        const effectiveCost = getEffectiveCostPrice(prod, isLoose);
        return sum + ((safeNum(item.price) - effectiveCost) * safeNum(item.qty));
      }
      return sum + (safeNum(item.price) * safeNum(item.qty) * 0.1); // Fallback 10% profit if custom item
    }, 0);
    const totalProfit = Number(fmtFixed(grossProfit - actualDiscountRs));

    // Build discount / negotiated-rate note for exact audit history
    const noteParts: string[] = [];
    billItems.forEach(item => {
      if (item.productId) {
        const prod = currentPosItems.find(p => p.id === item.productId);
        if (prod && typeof prod.price === 'number' && prod.price > 0) {
          const boxPacking = prod.boxPackingQty || 10;
          const expectedPrice = item.isLoose
            ? (typeof prod.loosePrice === 'number' && prod.loosePrice > 0
                ? prod.loosePrice
                : Math.max(1, Math.round(prod.price / boxPacking)))
            : prod.price;
          if (item.price !== expectedPrice) {
            noteParts.push(`${item.name}: ₹${expectedPrice}→₹${item.price}`);
          }
        }
      }
    });
    if (actualDiscountRs > 0 && posDiscountType === 'pct' && posDiscount > 0) {
      noteParts.push(`ડિસ્કાઉન્ટ ${posDiscount}% (-₹${actualDiscountRs})`);
    }
    if (posDiscountNote.trim()) {
      noteParts.push(posDiscountNote.trim());
    }
    const finalOrderNotes = noteParts.length > 0 ? noteParts.join(' | ') : undefined;

    // Deduct stock for inventory products (supporting whole boxes and loose items) with updatedAt & audit log
    applyInventoryUpdate(
      prev =>
        prev.map(p => {
          if (typeof p.stock !== 'number') return p;
          const matchedItems = billItems.filter(b => b.productId === p.id || b.name === p.nameGu || b.name.startsWith(p.nameGu));
          if (matchedItems.length === 0) return p;

          let totalDeduction = 0;
          const boxPacking = p.boxPackingQty || 10;
          const isBoxStock = ['બોક્સ', 'પેકેટ', 'box', 'packet', 'pkt'].some(u => (p.unit || '').toLowerCase().includes(u.toLowerCase()));

          matchedItems.forEach(b => {
            const isLoose = b.name.includes('(છૂટક)');
            if (isLoose) {
              if (isBoxStock) {
                totalDeduction += b.qty / boxPacking;
              } else {
                totalDeduction += b.qty;
              }
            } else {
              if (!isBoxStock && (b.unit === 'બોક્સ' || b.unit === 'પેકેટ')) {
                totalDeduction += b.qty * boxPacking;
              } else {
                totalDeduction += b.qty;
              }
            }
          });

          const nextStock = Math.max(0, Number(fmtFixed(safeNum(p.stock) - totalDeduction)));
          return { ...p, stock: nextStock, updatedAt: Date.now() };
        }),
      { reason: 'કાઉન્ટર બિલ', refNo: orderId }
    );

    const inv: OrderRecord = {
      id: `ord-${Date.now()}`,
      invoiceNo: orderId,
      date: dateFormatted,
      customerName: posCustomerName.trim() || 'Happy Customer',
      mobile: posCustomerMobile.trim() || '',
      address: 'દુકાન કાઉન્ટર - થરાદ',
      items: billItems.map(b => {
        const prod = b.productId ? currentPosItems.find(p => p.id === b.productId) : undefined;
        const detected = detectHsnAndGst(b.name, prod?.category);
        const isLoose = Boolean(b.isLoose || b.name.includes('(છૂટક)'));
        const effectiveCost = prod && safeNum(prod.costPrice) > 0
          ? Number(fmtFixed(getEffectiveCostPrice(prod, isLoose)))
          : undefined;
        return {
          name: b.name,
          qty: b.qty,
          price: b.price,
          costPrice: effectiveCost,
          unit: b.unit,
          productId: b.productId,
          isLoose: Boolean(b.isLoose),
          itemCode: prod ? getItemCode(prod) : undefined,
          hsnCode: prod?.hsnCode || detected.hsnCode,
          gstRate: prod?.gstRate !== undefined ? prod.gstRate : detected.gstRate
        };
      }),
      subtotal: billSubtotal,
      discount: actualDiscountRs,
      tax: 0,
      total: finalTotal,
      profit: totalProfit,
      notes: finalOrderNotes,
      paymentMode: posPaymentMode,
      paymentStatus: posPaymentMode === 'બાકી (Credit)' ? 'બાકી' : 'Paid',
      orderType: 'counter',
      orderStatus: 'delivered',
      timestamp: now.getTime(),
      statusUpdatedAt: dateFormatted
    };

    getActiveOrdersSetter()(prev => [inv, ...prev.filter(o => o.id !== inv.id)]);
    setActiveInvoiceOrder(inv);
    setIsSuccessModal(false);

    getActiveStatsSetter()(s => ({
      ...s,
      dailySales: Number(fmtFixed(safeNum(s?.dailySales) + safeNum(finalTotal))),
      itemsSold: safeNum(s?.itemsSold) + billItems.reduce((acc, curr) => acc + safeNum(curr.qty), 0),
      totalBills: safeNum(s?.totalBills) + 1,
      netProfit: Number(fmtFixed(safeNum(s?.netProfit) + safeNum(totalProfit)))
    }));

    setPosBillItems([]);
    setCart([]);
    setPosCustomerName('');
    setPosCustomerMobile('');
    setPosDiscount(0);
    setPosDiscountType('rs');
    setPosDiscountNote('');
    showToast(`🧾 બિલ #${orderId} જનરેટ થઈ ગયું! (${posPaymentMode}${actualDiscountRs > 0 ? ` • ડિસ્કાઉન્ટ -₹${actualDiscountRs}` : ''})`);
  };

  // Export to Excel (Strictly isolated to the active shop with Product-wise Sold & Stock summary!)
  const handleExportExcel = () => {
    try {
      const soldByProduct = new Map<string, number>();
      (currentOrders || []).forEach(o => {
        if (!o || o.orderStatus === 'cancelled') return;
        (o.items || []).forEach(it => {
          const k = it.productId || (it.name || '').trim().toLowerCase();
          soldByProduct.set(k, (soldByProduct.get(k) || 0) + (Number(it.qty) || 0));
        });
      });

      const productData = (currentPosItems || []).filter(Boolean).map((p, index) => {
        const soldQty = soldByProduct.get(p.id) || soldByProduct.get((p.nameGu || '').trim().toLowerCase()) || 0;
        return {
          'ક્રમ': index + 1,
          'આઇટમ નામ (ગુજરાતી)': p.nameGu,
          'English Name': p.nameEn,
          'કેટેગરી': p.category,
          'વેચાયેલ નંગ': soldQty,
          'હાજર સ્ટોક': p.stock,
          'ખરીદ ભાવ (આવી ₹)': p.costPrice,
          'વેચાણ ભાવ (વેચી ₹)': p.price,
          'એકમ': p.unit
        };
      });

      const currentOrdersData = (currentOrders || []).filter(Boolean).map(o => ({
        'બિલ નં': o.invoiceNo,
        'તારીખ': o.date,
        'ગ્રાહક': o.customerName,
        'મોબાઇલ': o.mobile,
        'વસ્તુઓ': (o.items || []).map(it => `${it.name} × ${it.qty}`).join(', '),
        'ચુકવણી પદ્ધતિ (Mode)': o.paymentMode,
        'સ્ટેટસ': o.paymentStatus,
        'કુલ રકમ (₹)': o.total
      }));

      const wb = XLSX.utils.book_new();
      const wsP = XLSX.utils.json_to_sheet(productData);
      const wsO = XLSX.utils.json_to_sheet(currentOrdersData);
      XLSX.utils.book_append_sheet(wb, wsP, 'સ્ટોક & બજાર શીટ');
      XLSX.utils.book_append_sheet(wb, wsO, 'બિલ & ગ્રાહક હિસાબ');
      XLSX.writeFile(wb, `${storeFileSlug}_Data_${new Date().toISOString().slice(0, 10)}.xlsx`);
      showToast(`📊 ${currentStoreLabel} Excel રિપોર્ટ ડાઉનલોડ થઈ ગયો!`);
    } catch (e) {
      console.error(e);
      showToast('❌ Excel ડાઉનલોડમાં ભૂલ આવી.');
    }
  };



  // Filtered Items for Catalog & POS Grid
  const filteredItems = (currentPosItems || []).filter(item => {
    if (!item) return false;
    // If not admin, hide items marked as hidden
    if (!isAdminUnlocked && item.isHidden) return false;

    // If store settings specify hiding out of stock items from customer view
    if (!isAdminUnlocked && storeSettings.hideOutOfStock && typeof item.stock === 'number' && item.stock <= 0) {
      return false;
    }
    
    // If wishlist filter is active, only show wishlisted items
    if (sortOption === 'wishlist' && !wishlist.includes(item.id)) return false;

    const cleanSearchCode = searchQuery.trim().replace(/^#/, '').toLowerCase();
    const itemCodeVal = productCodeMap.get(item.id) || '';
    const matchesSearch =
      (item.nameGu || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.nameEn || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.category || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.barcode || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (cleanSearchCode && itemCodeVal.toLowerCase() === cleanSearchCode) ||
      (cleanSearchCode && itemCodeVal.toLowerCase().includes(cleanSearchCode)) ||
      (searchQuery.trim() && `#${itemCodeVal}`.toLowerCase() === searchQuery.trim().toLowerCase());
    const matchesCat =
      selectedCategory === 'all'
        ? true
        : selectedCategory === 'low_stock'
        ? typeof item.stock === 'number' && item.stock <= 5
        : item.category === selectedCategory;
    return matchesSearch && matchesCat;
  }).sort((a, b) => {
    if (sortOption === 'price_low') return (a.price || 0) - (b.price || 0);
    if (sortOption === 'price_high') return (b.price || 0) - (a.price || 0);
    if (sortOption === 'latest') return (b.createdAt || 0) - (a.createdAt || 0);
    if (sortOption === 'reviews_high') {
      const revA = getItemReviewStats(a).reviewCount;
      const revB = getItemReviewStats(b).reviewCount;
      return revB - revA;
    }
    // default
    return (a.orderIdx ?? 9999) - (b.orderIdx ?? 9999);
  });

  const cartTotalAmount = cart.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const totalCartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  const getHeaderSizeClasses = () => {
    switch (storeSettings.headerNameSize) {
      case 'xs': return 'text-xs sm:text-sm md:text-base lg:text-lg';
      case 'small': return 'text-sm sm:text-base md:text-lg lg:text-xl';
      case 'medium': return 'text-base sm:text-lg md:text-xl lg:text-2xl';
      case 'large': return 'text-lg sm:text-xl md:text-2xl lg:text-3xl';
      case 'xl': return 'text-xl sm:text-2xl md:text-3xl lg:text-4xl';
      case 'xxl': return 'text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black';
      case 'xxxl':
      case 'giant': return 'text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black drop-shadow-md';
      default: return 'text-xl sm:text-2xl md:text-3xl lg:text-4xl';
    }
  };

  const getSubHeaderSizeClasses = () => {
    switch (storeSettings.headerNameSize) {
      case 'xs': return 'text-[9px] sm:text-[10px] md:text-xs lg:text-sm';
      case 'small': return 'text-[10px] sm:text-xs md:text-sm lg:text-base';
      case 'medium': return 'text-xs sm:text-sm md:text-base lg:text-lg';
      case 'xl': return 'text-sm sm:text-base md:text-lg lg:text-xl';
      case 'large': 
      default: return 'text-xs sm:text-sm md:text-base lg:text-lg';
    }
  };

  const getMarqueeSpeedDuration = () => {
    switch (storeSettings.marqueeSpeed) {
      case 'very_slow': return '45s';
      case 'fast': return '14s';
      case 'medium': return '22s';
      case 'slow':
      default: return '32s';
    }
  };

  const getMarqueeBarPaddingClass = () => {
    switch (storeSettings.marqueeBarSize) {
      case 'small': return 'py-1 text-[10px] sm:text-[11px]';
      case 'large': return 'py-2.5 text-xs sm:text-sm font-extrabold';
      case 'xl': return 'py-3.5 text-xs sm:text-base font-black';
      case 'medium':
      default: return 'py-1.5 text-xs font-bold';
    }
  };

  const getProductTextSizeClasses = () => {
    switch (storeSettings.productTextSize) {
      case 'small': return 'text-[10px] sm:text-[11px]';
      case 'large': return 'text-sm sm:text-base';
      case 'medium':
      default: return 'text-xs sm:text-sm';
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-50 text-neutral-900 font-sans flex flex-col justify-between selection:bg-orange-500 selection:text-white">
      
      {/* MAINTENANCE OVERLAY */}
      {storeSettings.maintenanceEnabled && !isAdminUnlocked && (
        <div className="fixed inset-0 z-[10000] bg-[#0B1E48] flex flex-col items-center justify-center p-6 text-center animate-fade-in no-print">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 border-4 border-orange-500 shadow-2xl space-y-6 relative overflow-hidden">
            <div className="absolute -top-10 -right-10 opacity-10">
              <Settings className="w-40 h-40 text-orange-500 animate-spin-slow" />
            </div>
            
            <div className="relative z-10 space-y-4">
              <div className="w-20 h-20 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
                <RefreshCw className="w-10 h-10 animate-spin" />
              </div>
              
              <h1 className="text-2xl font-black text-neutral-900 leading-tight">
                🛠️ મેન્ટેનન્સ અને સ્ટોક અપડેટ ચાલુ છે
              </h1>
              
              <p className="text-sm font-bold text-neutral-600 leading-relaxed">
                {storeSettings.maintenanceMessage || 'પ્રિષા સ્ટેશનરી & ઓનલાઇન સેવા પોર્ટલ હાલ દૈનિક મેન્ટેનન્સ અને સ્ટોક અપડેટ અર્થે બંધ છે.'}
              </p>
              
              <div className="bg-orange-50 p-4 rounded-2xl border-2 border-orange-200">
                <p className="text-xs font-black text-orange-800 mb-1">⏰ ફરી ક્યારે ખુલશે?</p>
                <p className="text-lg font-black text-orange-950">
                  {storeSettings.maintenanceReopenTime || 'ટૂંક સમયમાં શરૂ થશે'}
                </p>
              </div>

              <div className="pt-4 space-y-3">
                <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest">
                  અસુવિધા બદલ દિલગીર છીએ
                </p>
                
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => {
                      setEnteredPassword('');
                      setPasswordError('');
                      setShowPasswordModal(true);
                    }}
                    className="w-full bg-white hover:bg-neutral-100 text-[#0B1E48] py-3 rounded-xl text-xs font-black shadow-lg flex items-center justify-center gap-2 cursor-pointer border-2 border-[#0B1E48] transition-all active:scale-95"
                  >
                    <Unlock className="w-4 h-4 text-orange-600" />
                    <span>એડમિન લૉગિન (Unlock Panel)</span>
                  </button>
                  
                  <a
                    href={`https://wa.me/91${storeSettings.whatsappNumber || storeSettings.phone || '8140430395'}?text=નમસ્તે ભરતભાઈ, ઓનલાઇન પોર્ટલ ક્યારે ખુલશે?`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-emerald-600 hover:underline"
                  >
                    💬 WhatsApp સંપર્ક (Help)
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {showStoreSettingsModal && (
        <StoreSettingsModal
          isOpen={showStoreSettingsModal}
          onClose={() => setShowStoreSettingsModal(false)}
          settings={storeSettings}
          onSave={(updated) => {
            updateStoreSettings(updated);
          }}
          onRescueData={clearAllDeletedIds}
          showToast={showToast}
        />
      )}

      {/* ========================================================================= */}
      {/* 1. PROFESSIONAL AMAZON / FLIPKART STYLE TOP HEADER */}
      {/* ========================================================================= */}
      {activeTab !== 'portal' && (
      <header className="bg-white border-b border-neutral-300 shadow-xs no-print sticky top-0 z-40">
        <div className="max-w-[1550px] mx-auto px-2 sm:px-4 py-2 sm:py-3 flex items-center justify-between gap-1.5 sm:gap-3">
          
          {/* LEFT LOGO (Admin Upload Triggerable - Clean Fixed Ratio) */}
          <div className="flex items-center shrink-0">
            {isAdminUnlocked ? (
              <label className="cursor-pointer relative group" title="ડાબો લોગો બદલવા ક્લિક કરો">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={e => handleImageFileUpload(e, 'leftLogo')}
                />
                <div
                  style={{ height: `${storeSettings.leftLogoHeight || 64}px`, width: `${storeSettings.leftLogoHeight || 64}px` }}
                  className="rounded-xl sm:rounded-2xl bg-orange-50 border-2 border-orange-500 flex items-center justify-center p-1 shadow-xs group-hover:scale-105 transition-transform overflow-hidden relative shrink-0"
                >
                  <img
                    src={storeSettings.leftLogoUrl || getDefaultLeftLogoSvg()}
                    alt="Prisha Stationery Logo"
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[9px] font-black transition-opacity">
                    બદલો
                  </div>
                </div>
              </label>
            ) : (
              <div
                style={{ height: `${storeSettings.leftLogoHeight || 64}px`, width: `${storeSettings.leftLogoHeight || 64}px` }}
                className="rounded-xl sm:rounded-2xl bg-orange-50 border-2 border-orange-500 flex items-center justify-center p-1 shadow-2xs overflow-hidden shrink-0"
              >
                <img
                  src={storeSettings.leftLogoUrl || getDefaultLeftLogoSvg()}
                  alt="Prisha Stationery Logo"
                  className="w-full h-full object-contain"
                />
              </div>
            )}
          </div>

          {/* CENTER STORE TITLE (NON-OVERLAPPING RESPONSIVE TYPOGRAPHY) */}
          <div className="flex-1 min-w-0 px-1 sm:px-2 flex flex-col items-center justify-center text-center overflow-visible pt-1 pb-0.5">
            {(!activeStoreSettings.headerLanguageMode || activeStoreSettings.headerLanguageMode === 'gu_first') ? (
              <>
                <div className="flex items-center justify-center gap-1 sm:gap-2 max-w-full leading-relaxed py-0.5 overflow-visible">
                  <span className={`${getHeaderSizeClasses()} font-black text-[#EA580C] tracking-tight drop-shadow-xs shrink-0 whitespace-nowrap`}>
                    {activeStoreSettings.storeNameGu || 'પ્રિષા સ્ટેશનરી & ઓનલાઇન સર્વિસ'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2 mt-0.5 max-w-full overflow-hidden justify-center">
                  <span className="text-[#1E40AF] font-extrabold text-[11px] sm:text-xs md:text-sm tracking-tight truncate">
                    {activeStoreSettings.storeNameEn}
                  </span>
                  <span className="hidden md:inline text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-300 text-[10px] sm:text-xs font-bold truncate">
                    {activeStoreSettings.tagline}
                  </span>
                </div>
              </>
            ) : activeStoreSettings.headerLanguageMode === 'both' ? (
              <>
                <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-2 max-w-full overflow-hidden leading-tight">
                  <span className={`${getHeaderSizeClasses()} font-black text-[#EA580C] tracking-tight shrink-0 whitespace-nowrap`}>
                    {activeStoreSettings.storeNameGu}
                  </span>
                  <span className={`${getHeaderSizeClasses()} font-black text-[#1E40AF] tracking-tight shrink-0 whitespace-nowrap`}>
                    ({activeStoreSettings.storeNameEn.split(' ')[0]})
                  </span>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2 mt-0.5 max-w-full overflow-hidden justify-center">
                  <span className="text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-300 text-[10px] sm:text-xs font-bold truncate">
                    {activeStoreSettings.tagline}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-center gap-1 sm:gap-2 max-w-full overflow-hidden leading-tight">
                  <span className={`${getHeaderSizeClasses()} font-black text-[#EA580C] tracking-tight uppercase drop-shadow-xs shrink-0 whitespace-nowrap`}>
                    {activeStoreSettings.storeNameEn.split(' ')[0] || 'PRISHA'}
                  </span>
                  <span className={`${getSubHeaderSizeClasses()} font-black text-[#1E40AF] tracking-tight uppercase truncate drop-shadow-xs`}>
                    {activeStoreSettings.storeNameEn.substring(activeStoreSettings.storeNameEn.indexOf(' ') + 1) || 'STATIONERY & ONLINE SERVICES'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2 mt-0.5 max-w-full overflow-hidden justify-center">
                  <span className="text-orange-900 bg-orange-100/90 px-2 py-0.5 rounded-md border border-orange-300 font-black text-[11px] sm:text-xs truncate">
                    {activeStoreSettings.storeNameGu}
                  </span>
                  <span className="hidden md:inline text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-300 text-[10px] sm:text-xs font-bold truncate">
                    {activeStoreSettings.tagline}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* RIGHT SIDE: RIGHT LOGO + CART + LOGIN/LOGOUT */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            
            {/* RIGHT LOGO (Admin Upload Triggerable - Clean Fixed Ratio) */}
            {isAdminUnlocked ? (
              <label className="cursor-pointer relative group" title="જમણો લોગો બદલવા ક્લિક કરો">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={e => handleImageFileUpload(e, 'rightLogo')}
                />
                <div
                  style={{ height: `${storeSettings.rightLogoHeight || 64}px`, width: `${storeSettings.rightLogoHeight || 64}px` }}
                  className="rounded-xl sm:rounded-2xl bg-blue-50 border-2 border-blue-600 flex items-center justify-center p-1 shadow-xs group-hover:scale-105 transition-transform overflow-hidden relative shrink-0"
                >
                  <img
                    src={storeSettings.rightLogoUrl || getDefaultRightLogoSvg()}
                    alt="CSC Digital Seva Emblem"
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[9px] font-black transition-opacity">
                    બદલો
                  </div>
                </div>
              </label>
            ) : (
              <div
                style={{ height: `${storeSettings.rightLogoHeight || 64}px`, width: `${storeSettings.rightLogoHeight || 64}px` }}
                className="rounded-xl sm:rounded-2xl bg-blue-50 border-2 border-blue-600 flex items-center justify-center p-1 shadow-2xs overflow-hidden shrink-0"
              >
                <img
                  src={storeSettings.rightLogoUrl || getDefaultRightLogoSvg()}
                  alt="CSC Digital Seva Emblem"
                  className="w-full h-full object-contain"
                />
              </div>
            )}

            {/* CART BUTTON WITH LIVE BADGE */}
            <button
              onClick={() => setIsCartDrawerOpen(true)}
              className="relative bg-orange-500 hover:bg-orange-600 text-black px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-xl font-black text-xs sm:text-sm flex items-center gap-1 shadow-xs transition-transform active:scale-95 cursor-pointer shrink-0"
              title="કાર્ટ ખોલો"
            >
              <ShoppingCart className="w-4 h-4 text-black shrink-0" />
              <span className="hidden md:inline">કાર્ટ</span>
              {totalCartCount > 0 && (
                <span className="bg-neutral-900 text-white text-[10px] font-black px-1.5 py-0.2 rounded-full min-w-4 text-center">
                  {totalCartCount}
                </span>
              )}
            </button>

            {/* SINGLE CLEAN LOGIN BUTTON / ADMIN CONTROLS */}
            {!isAdminUnlocked ? (
              <button
                onClick={() => {
                  setEnteredPassword('');
                  setPasswordError('');
                  setShowPasswordModal(true);
                }}
                className="bg-[#0B1E48] hover:bg-blue-900 text-white px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-black flex items-center gap-1 shadow-xs cursor-pointer transition-transform active:scale-95 shrink-0"
                title="એડમિન લૉગિન"
              >
                <KeyRound className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                <span className="hidden sm:inline">Login</span>
              </button>
            ) : (
              <div className="flex items-center gap-1 sm:gap-1.5">
                <button
                  onClick={() => {
                    setAdminUnreadOrdersCount(0);
                    setShowOnlineOrdersModal(true);
                  }}
                  className="relative bg-amber-500 hover:bg-amber-600 text-black px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs font-black flex items-center gap-1 shadow-2xs cursor-pointer"
                  title="ઓનલાઇન ઓર્ડર્સ મેનેજમેન્ટ ખોલો"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-black shrink-0" />
                  <span className="hidden md:inline">ઓર્ડર</span>
                  {adminUnreadOrdersCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 bg-red-600 text-white text-[10px] font-black px-1.5 py-0.2 rounded-full min-w-4 text-center animate-ping">
                      {adminUnreadOrdersCount}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setActiveTab(activeTab === 'customer' ? 'admin' : 'customer')}
                  className={`px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs font-black flex items-center gap-1 border shadow-2xs transition-all cursor-pointer ${
                    activeTab === 'customer'
                      ? 'bg-orange-500 text-black border-orange-600'
                      : 'bg-[#1E40AF] text-white border-blue-900'
                  }`}
                  title={activeTab === 'customer' ? 'Switch to Admin Panel' : 'Switch to Customer View'}
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline">{activeTab === 'customer' ? 'Admin' : 'Customer'}</span>
                </button>

                <button
                  onClick={handleLockAdmin}
                  className="bg-red-700 hover:bg-red-800 text-white px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-xs font-black flex items-center gap-1 shadow-2xs cursor-pointer"
                  title="લૉગઆઉટ"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline">Logout</span>
                </button>
              </div>
            )}

          </div>
        </div>

        {/* SUB RUNNING INFO STRIP WITH CLEAN "HOME" & "TRACK ORDER" BUTTONS */}
        <div className={`bg-[#0B1E48] text-white px-3 sm:px-5 flex items-center justify-between font-bold border-t border-blue-900 transition-all ${getMarqueeBarPaddingClass()}`}>
          <div className="flex items-center gap-2 shrink-0">
            {/* CLEAN SINGLE "HOME" BUTTON */}
            <button
              onClick={() => setActiveTab('customer')}
              className={`px-3 py-1 rounded-lg text-xs font-black cursor-pointer transition-all ${
                activeTab === 'customer' ? 'bg-orange-500 text-black shadow-xs' : 'bg-blue-950 text-white hover:bg-blue-900'
              }`}
            >
              Home
            </button>

            {/* CUSTOMER LIVE ORDER TRACKING BUTTON */}
            <button
              onClick={() => setShowTrackingModal(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 rounded-lg text-xs font-black cursor-pointer shadow-xs flex items-center gap-1 transition-all"
            >
              <Truck className="w-3.5 h-3.5 text-white" />
              <span>ઓર્ડર ટ્રેક કરો (Track)</span>
            </button>

            {/* ONLINE SERVICES & CSC DIGITAL PORTAL BUTTON (ADMIN ONLY) */}
            {isAdminUnlocked && (
              <button
                onClick={() => setActiveTab('portal')}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1 rounded-lg text-xs font-black cursor-pointer shadow-xs flex items-center gap-1 transition-all"
                title="ઓનલાઇન સેવા કેન્દ્ર & CSC ડિજિટલ પોર્ટલ (i-ખેડૂત, પાન, આધાર, સરકારી ફોર્મ હિસાબ)"
              >
                <Globe className="w-3.5 h-3.5 text-amber-300" />
                <span>ઓનલાઇન સેવા પોર્ટલ</span>
              </button>
            )}

            {/* STORE SHARE LINK BUTTON (ADMIN PANEL ONLY) */}
            {activeTab !== 'customer' && (
              <button
                onClick={() => {
                  const url = typeof window !== 'undefined' && window.location.origin.includes('netlify')
                    ? window.location.origin
                    : 'https://prishastationery.netlify.app';
                  navigator.clipboard.writeText(url);
                  setToastMessage('✅ દુકાનની લિંક કોપી થઈ ગઈ: ' + url);
                  setTimeout(() => setToastMessage(''), 3500);
                }}
                className="bg-blue-900 hover:bg-blue-800 text-amber-300 border border-blue-700 px-3 py-1 rounded-lg text-xs font-black cursor-pointer shadow-xs flex items-center gap-1 transition-all"
                title="ગ્રાહકોને મોકલવા માટે Prisha Stationery ની લિંક કોપી કરો"
              >
                <Share2 className="w-3.5 h-3.5 text-amber-400" />
                <span>🔗 લિંક શેર કરો</span>
              </button>
            )}

            {/* REAL-TIME CLOUD SYNC BUTTON */}
            {isAdminUnlocked && (
              <button
                onClick={() => {
                  forceCloudSyncAll();
                  showToast(`🔄 ફાયરબેઝ ક્લાઉડમાંથી તમામ ${currentPosItems.length} વસ્તુઓ તાત્કાલિક સિન્ક થઈ રહી છે...`);
                  setShowMultiPlatformSyncModal(true);
                }}
                className="bg-purple-900 hover:bg-purple-800 text-purple-200 border border-purple-600 px-2.5 py-1 rounded-lg text-xs font-black cursor-pointer shadow-xs flex items-center gap-1 transition-all"
                title="મોબાઇલ અને પીસી વચ્ચે ડેટા તાત્કાલિક સિન્ક કરો (Sync Now)"
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                <span>🔄 સિન્ક ({currentPosItems.length})</span>
              </button>
            )}

            {/* PWA INSTALL BUTTON */}
            <PWAInstallButton />
          </div>

          <div className="flex-1 overflow-hidden mx-3">
            <div
              className="animate-marquee font-extrabold text-white flex items-center gap-4"
              style={{ animationDuration: getMarqueeSpeedDuration() }}
            >
              <span>
                <strong className="text-orange-400">માહિતી:</strong> {storeSettings.marqueeText}
              </span>
              <span>★ સંપર્ક: {storeSettings.phoneDisplay} ★ {storeSettings.address}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-[10px] text-neutral-300">
              <span>📍 થરાદ સેન્ટર</span>
            </div>
          </div>
        </div>
      </header>
      )}

      {/* FLOATING ACTION NOTICES */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-black text-white px-4 py-2.5 rounded-xl shadow-2xl border-2 border-orange-500 font-black text-xs sm:text-sm flex items-center gap-2 animate-bounce no-print">
          <Sparkles className="w-4 h-4 text-orange-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. ADMIN PASSWORD LOGIN MODAL */}
      {/* ========================================================================= */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black/85 z-[20000] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full border-2 border-black shadow-2xl space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-black">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-black">સંચાલક લૉગિન</h3>
                  <p className="text-[10px] text-neutral-500 font-bold">Bharat Chaudhary Private Access</p>
                </div>
              </div>
              <button
                onClick={() => setShowPasswordModal(false)}
                className="text-neutral-400 hover:text-black p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 pb-3 border-b border-neutral-200">
              <button
                type="button"
                disabled={isGoogleLoginBusy}
                onClick={handleGoogleAdminLogin}
                className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl text-xs font-black shadow flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <span>
                  {isGoogleLoginBusy
                    ? 'લૉગિન ચાલુ છે...'
                    : 'Google લૉગિન'}
                </span>
              </button>
            </div>

            <form onSubmit={handleVerifyPassword} className="space-y-3">
              <div>
                <label className="text-xs font-black block mb-1 text-neutral-800">
                  🔑 અથવા પાસવર્ડ દાખલ કરો:
                </label>
                <div className="relative">
                  <input
                    type={showPasswordText ? 'text' : 'password'}
                    placeholder="Enter Password..."
                    value={enteredPassword}
                    onChange={e => {
                      setEnteredPassword(e.target.value);
                      setPasswordError('');
                    }}
                    className="w-full text-sm font-black p-2.5 pr-10 border-2 border-neutral-400 rounded-xl focus:border-blue-700 outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswordText(!showPasswordText)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                  >
                    {showPasswordText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {passwordError && (
                  <p className="text-[11px] font-black text-red-600 mt-1.5 bg-red-50 p-1.5 rounded border border-red-200">
                    {passwordError}
                  </p>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-3.5 py-2 border rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100"
                >
                  રદ કરો
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#0B1E48] hover:bg-blue-900 text-white rounded-xl text-xs font-black shadow flex items-center gap-1.5"
                >
                  <Unlock className="w-3.5 h-3.5 text-orange-400" />
                  <span>લૉગિન કરો</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRISHA PROFESSIONAL SHOP LOGIN MODAL */}
      {showPrishaLoginModal && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full border-2 border-orange-600 shadow-2xl space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-black">
                  <Store className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-black">🏢 Prisha લૉગિન</h3>
                  <p className="text-[10px] text-neutral-500 font-bold">અલગ ઇન્વેન્ટરી & હિસાબ</p>
                </div>
              </div>
              <button
                onClick={() => setShowPrishaLoginModal(false)}
                className="text-neutral-400 hover:text-black p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const correctPass = storeSettings.adminPassword || 'Bharat@1994';
                if (prishaLoginPassword === correctPass) {
                  setActiveShopMode('professional');
                  setCart([]);
                  setPosBillItems([]);
                  setSelectedCategory('all');
                  setSearchQuery('');
                  if (activeTab === 'portal') {
                    setActiveTab('customer');
                  }
                  setShowPrishaLoginModal(false);
                  setPrishaLoginPassword('');
                  setPrishaLoginError('');
                  showToast('🏢 Prisha (અલગ ખાતું) ખુલી ગયું!');
                } else {
                  setPrishaLoginError('❌ ખોટો પાસવર્ડ! કૃપા કરીને સાચો પાસવર્ડ દાખલ કરો.');
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="text-xs font-black block mb-1 text-neutral-800">
                  🔑 એડમિન પાસવર્ડ દાખલ કરો:
                </label>
                <input
                  type="password"
                  placeholder="Enter Password..."
                  value={prishaLoginPassword}
                  onChange={e => {
                    setPrishaLoginPassword(e.target.value);
                    setPrishaLoginError('');
                  }}
                  className="w-full text-sm font-black p-2.5 border-2 border-neutral-400 rounded-xl focus:border-orange-600 outline-none"
                  autoFocus
                />
                {prishaLoginError && (
                  <p className="text-[11px] font-black text-red-600 mt-1.5 bg-red-50 p-1.5 rounded border border-red-200">
                    {prishaLoginError}
                  </p>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPrishaLoginModal(false)}
                  className="px-3.5 py-2 border rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100"
                >
                  રદ કરો
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-black shadow flex items-center gap-1.5"
                >
                  <Unlock className="w-3.5 h-3.5 text-black" />
                  <span>પ્રિષા શોપ ખોલો</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SECONDARY PASSWORD & ITEM EDIT / COST PRICE VERIFICATION MODAL */}
      {securityModalState && securityModalState.isOpen && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full border-2 border-indigo-600 shadow-2xl space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-black">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-black">{securityModalState.title}</h3>
                  {securityModalState.subtitle && (
                    <p className="text-[10px] text-neutral-500 font-bold">{securityModalState.subtitle}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSecurityModalState(null)}
                className="text-neutral-400 hover:text-black p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSecurityPasswordSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-black block mb-1 text-neutral-800">
                  🔑 પાસવર્ડ દાખલ કરો:
                </label>
                <div className="relative">
                  <input
                    type={securityPasswordShow ? 'text' : 'password'}
                    placeholder="Enter Security Password..."
                    value={securityPasswordInput}
                    onChange={e => {
                      setSecurityPasswordInput(e.target.value);
                      setSecurityPasswordError('');
                    }}
                    className="w-full text-sm font-black p-2.5 pr-10 border-2 border-neutral-400 rounded-xl focus:border-indigo-600 outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setSecurityPasswordShow(!securityPasswordShow)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 p-1"
                  >
                    {securityPasswordShow ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {securityPasswordError && (
                  <p className="text-[11px] font-black text-red-600 mt-1.5 bg-red-50 p-1.5 rounded border border-red-200">
                    {securityPasswordError}
                  </p>
                )}
                <div className="mt-2 text-[10px] text-neutral-500 bg-neutral-50 p-2 rounded-lg border border-neutral-200">
                  <p className="font-bold text-neutral-700 mb-0.5">💡 માન્ય પાસવર્ડ્સ:</p>
                  <p>એડમિન પાસવર્ડ, <code>0123</code>, <code>2626</code> અથવા <code>Prisha@2024</code></p>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSecurityModalState(null)}
                  className="px-3.5 py-2 border rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                >
                  રદ કરો
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black shadow flex items-center gap-1.5 cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5 text-white" />
                  <span>અનલૉક કરો</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. MAIN BODY: CUSTOMER E-COMMERCE VIEW (DEFAULT) */}
      {/* ========================================================================= */}
      {isAdminUnlocked && activeTab === 'portal' && activeShopMode === 'general' ? (
        <OnlineServicesPortal
          onNavigateBack={() => setActiveTab('customer')}
          jobs={onlineServicesJobs}
          onUpdateJobs={setOnlineServicesJobs}
          expenses={onlineServicesExpenses}
          onUpdateExpenses={setOnlineServicesExpenses}
          storeSettings={storeSettings}
          showToast={showToast}
          isAdminUnlocked={isAdminUnlocked}
        />
      ) : (activeTab === 'customer' || !isAdminUnlocked) ? (
        <main className="max-w-[1550px] mx-auto w-full px-3 sm:px-5 py-4 flex-1 space-y-4 no-print">
          
          {/* ROTATING BANNER SLIDER & STORIES WIDGET (Configured in Store Settings) */}
          {storeSettings.showBannerSlider !== false && (
            <div className="relative">
              <BannerSlider
                slides={storeSettings.bannerSlides}
                defaultImageUrl={storeSettings.bannerImageUrl}
                defaultTitle={storeSettings.bannerTitle}
                defaultSubtitle={storeSettings.bannerSubtitle}
                storeNameGu={storeSettings.storeNameGu}
                intervalSeconds={storeSettings.autoSlideBannerInterval || 4}
              />
              {isAdminUnlocked && (
                <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowStoreSettingsModal(true)}
                    className="bg-black/80 hover:bg-black text-amber-300 border border-amber-400/80 px-2.5 py-1 rounded-lg text-xs font-black shadow flex items-center gap-1 cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5 text-orange-400" />
                    <span>દુકાન સેટિંગ્સ & બેનર</span>
                  </button>
                </div>
              )}
            </div>
          )}

          

          {/* SEARCH & CATEGORY FILTER BAR */}
          <div className="bg-white p-3 sm:p-4 rounded-xl border border-neutral-300 shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              {/* Search Bar & Sort Dropdown */}
              <div className="flex items-center gap-2 w-full sm:w-auto flex-1">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="નોટબુક, પેન, પાન કાર્ડ, આધાર સર્ચ કરો..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full text-xs font-bold pl-9 pr-3 py-2 bg-neutral-50 border border-neutral-300 rounded-xl focus:border-blue-700 outline-none"
                  />
                </div>
                
                <div className="relative">
                  <ArrowDownUp className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <select
                    value={sortOption}
                    onChange={e => setSortOption(e.target.value as any)}
                    className="appearance-none pl-8 pr-6 py-2 bg-neutral-50 border border-neutral-300 rounded-xl text-xs font-bold text-neutral-700 focus:border-blue-700 outline-none cursor-pointer"
                  >
                    <option value="default">ક્રમ મુજબ (Default)</option>
                    <option value="reviews_high">⭐ સૌથી વધુ રિવ્યૂ & લોકપ્રિય (Popular)</option>
                    <option value="price_low">સસ્તું પહેલા (Price: Low - High)</option>
                    <option value="price_high">મોંઘુ પહેલા (Price: High - Low)</option>
                    <option value="latest">નવી પ્રોડક્ટ (Latest)</option>
                    <option value="wishlist">❤️ મારું વિશલિસ્ટ</option>
                  </select>
                </div>
              </div>

              {/* View Cart Quick Bar */}
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <span className="text-xs font-bold text-neutral-500">
                  કુલ {filteredItems.length} વસ્તુઓ ઉપલબ્ધ
                </span>
                {cart.length > 0 && (
                  <button
                    onClick={() => setIsCartDrawerOpen(true)}
                    className="bg-orange-500 hover:bg-orange-600 text-black px-3.5 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer animate-pulse"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>કાર્ટ જુઓ (₹{cartTotalAmount})</span>
                  </button>
                )}
              </div>
            </div>

            {/* Category Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar text-xs font-black">
              {isAdminUnlocked && activeShopMode === 'general' && (
                <button
                  key="low_stock"
                  type="button"
                  onClick={() => setSelectedCategory(selectedCategory === 'low_stock' ? 'all' : 'low_stock')}
                  className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer border ${
                    selectedCategory === 'low_stock'
                      ? 'bg-amber-600 text-white border-amber-700 shadow-2xs font-black'
                      : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100 font-bold'
                  }`}
                >
                  <span>⚠️ ઓછો સ્ટોક (≤5)</span>
                  <span className="opacity-80 text-[10px]">
                    ({(currentPosItems || []).filter(p => p && typeof p.stock === 'number' && p.stock <= 5).length})
                  </span>
                </button>
              )}

              {/* All products button */}
              <button
                key="all"
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer border ${
                  selectedCategory === 'all'
                    ? 'bg-[#0B1E48] text-white border-blue-900 shadow-2xs'
                    : 'bg-neutral-100 text-neutral-700 border-neutral-200 hover:bg-neutral-200'
                }`}
              >
                <span>🛍️ બધી પ્રોડક્ટ્સ</span>
                <span className="opacity-70 text-[10px]">
                  ({(currentPosItems || []).length})
                </span>
              </button>

              {/* Unique categories sorted alphabetically A to Z (ABCD ક્રમ) with #1 to #31 serials */}
              {Array.from(new Set((currentPosItems || []).filter(p => p && p.category).map(p => p.category)))
                .sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
                .map((cat, idx) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer border ${
                      selectedCategory === cat
                        ? 'bg-[#0B1E48] text-white border-blue-900 shadow-2xs font-black'
                        : 'bg-neutral-100 text-neutral-700 border-neutral-200 hover:bg-neutral-200 font-bold'
                    }`}
                  >
                    <span className="font-mono text-[10px] text-amber-500 font-black mr-0.5">#{idx + 1}</span>
                    <span>✨ {cat}</span>
                    <span className="opacity-70 text-[10px]">
                      ({(currentPosItems || []).filter(p => p && p.category === cat).length})
                    </span>
                  </button>
                ))}
            </div>
          </div>

          {/* ONLINE XEROX & PRINTING DIRECT ORDER WIDGET */}
          <XeroxOrderWidget
            storeSettings={activeStoreSettings}
            onAddToCart={addToCart}
            onDirectOrder={(item) => {
              addToCart(item);
              setIsCartDrawerOpen(true);
            }}
            isAdminUnlocked={isAdminUnlocked}
            onOpenSettings={() => setShowStoreSettingsModal(true)}
            showToast={showToast}
          />

          {/* ========================================================================= */}
          {/* 4. AMAZON / FLIPKART STYLE PRODUCT GRID & RIGHT POSTER WIDGET */}
          {/* ========================================================================= */}
          <div className="flex flex-col lg:flex-row items-start gap-4">
            
            {/* Left Side: Product Grid */}
            <div className={`flex-1 w-full ${
              storeSettings.productLayoutMode === 'list' 
              ? "flex flex-col gap-3" 
              : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 gap-3 sm:gap-4"
            }`}>
              {filteredItems.map(item => {
                const inCart = cart.find(c => c.product.id === item.id);
                const isOutOfStock = typeof item.stock === 'number' && item.stock <= 0;
                const isListView = storeSettings.productLayoutMode === 'list';

              return (
                <div
                  key={item.id}
                  className={`bg-white rounded-xl border border-neutral-200 hover:border-blue-400 shadow-sm hover:shadow-lg transition-all flex justify-between overflow-hidden group relative ${isListView ? 'flex-row items-center p-2 gap-3' : 'flex-col'}`}
                  onClick={() => setSelectedProductForModal(item)}
                >
                  {/* Top Badge & Discount Badge */}
                  {(() => {
                    const currentPrice = getFinalPrice(item);
                    const originalPrice = item.mrp || (currentPrice < item.price ? item.price : 0);
                    const hasDiscount = originalPrice > currentPrice || (item.discountPercent && item.discountPercent > 0);
                    
                    // Priority 1: Individual discount % if it was manually set
                    // Priority 2: Calculated % from MRP vs Final Price
                    const effectiveDiscPercent = (item.discountPercent && item.discountPercent > 0) 
                      ? item.discountPercent 
                      : (originalPrice > currentPrice ? Math.round(((originalPrice - currentPrice) / originalPrice) * 100) : 0);

                    if (!item.badge && !hasDiscount) return null;

                    return (
                      <div className="absolute top-2 left-2 z-20 flex flex-col gap-1 items-start">
                        {item.badge && (
                          <span className="bg-orange-500 text-black text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider shadow-xs">
                            {item.badge}
                          </span>
                        )}
                        {hasDiscount && effectiveDiscPercent > 0 && (
                          <span className="bg-red-600 text-white text-[10px] font-black px-2 py-1 rounded-lg shadow-lg border border-red-400 animate-pulse">
                            🔥 {effectiveDiscPercent}% OFF
                          </span>
                        )}
                      </div>
                    );
                  })()}

                  {/* Wishlist Button (Customer) */}
                  <div className={`absolute z-20 ${isAdminUnlocked ? 'top-10 right-2' : 'top-2 right-2'}`}>
                    <button
                      onClick={(e) => toggleWishlist(item.id, e)}
                      className="p-1.5 bg-white/80 backdrop-blur-xs border border-neutral-200 rounded-full shadow-xs hover:bg-white transition-all group-hover:scale-110"
                      title={wishlist.includes(item.id) ? 'વિશલિસ્ટમાંથી કાઢો' : 'વિશલિસ્ટમાં ઉમેરો'}
                    >
                      <Heart className={`w-4 h-4 ${wishlist.includes(item.id) ? 'fill-red-500 text-red-500' : 'text-neutral-400 hover:text-red-500'}`} />
                    </button>
                  </div>

                  {/* Admin Edit / Delete Shortcuts */}
                  {isAdminUnlocked && (
                    <div className="absolute top-2 right-2 z-20 flex flex-col gap-1 items-end">
                      <div className="flex items-center gap-1 bg-white/95 backdrop-blur-xs p-1 rounded-lg border border-neutral-300 shadow-sm">
                        <button
                          onClick={e => handleMoveItem(item.id, 'up', e)}
                          className="text-blue-700 hover:text-white hover:bg-blue-600 p-1 rounded-md transition-all cursor-pointer"
                          title="આ વસ્તુ ૧ સ્થાન ઉપર ખસેડો"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={e => handleMoveItem(item.id, 'down', e)}
                          className="text-blue-700 hover:text-white hover:bg-blue-600 p-1 rounded-md transition-all cursor-pointer"
                          title="આ વસ્તુ ૧ સ્થાન નીચે ખસેડો"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={e => handleEditItemRequest(item, e)}
                          className="text-blue-700 hover:text-blue-900 p-1 rounded hover:bg-blue-50 cursor-pointer"
                          title="પ્રોડક્ટ એડિટ કરો"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={e => handleDeleteItem(item.id, item.nameGu, e)}
                          className="text-red-600 hover:text-red-800 p-1 rounded hover:bg-red-50 cursor-pointer"
                          title="પ્રોડક્ટ ડિલીટ કરો"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Product Image / Icon Area */}
                  <div className={`${isListView ? 'w-24 h-24 sm:w-32 sm:h-32 rounded-xl shrink-0' : 'h-44 sm:h-52 w-full border-b border-neutral-200'} bg-slate-100 flex items-center justify-center overflow-hidden relative group/img`}>
                    {item.imageUrl && !item.imageUrl.includes('[IDB_STORED]') && item.imageUrl.length > 20 ? (
                      <img
                        src={item.imageUrl}
                        alt={item.nameGu}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-amber-50/90 via-orange-50/50 to-blue-50/50 flex items-center justify-center">
                        <span className="text-6xl sm:text-7xl group-hover:scale-110 transition-transform duration-300 drop-shadow-2xs">
                          {item.icon || '📦'}
                        </span>
                      </div>
                    )}

                    {/* Quick Admin Crop & Change Photo Trigger */}
                    {isAdminUnlocked && (
                      <label
                        className="absolute bottom-2 left-2 bg-black/80 hover:bg-black text-white px-2 py-1 rounded-lg text-[10px] font-black opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 cursor-pointer z-20 shadow-md"
                        title="આ ફોટો ક્રોપ અને ઝૂમ કરો"
                      >
                        <Camera className="w-3 h-3 text-orange-400" />
                        <span>ક્રોપ / બદલો</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={e => {
                            setEditingItem(item);
                            handleImageFileUpload(e, 'editingProduct');
                          }}
                        />
                      </label>
                    )}

                    {/* Stock status indicator */}
                    <div className="absolute bottom-2 right-2 text-[10px] font-black z-10 shadow-xs flex items-center gap-1">
                      {item.isService ? (
                        <span className="text-blue-800 bg-white/95 px-2 py-0.5 rounded-md border border-blue-200 font-extrabold backdrop-blur-xs">
                          ⚡ સેવા
                        </span>
                      ) : isOutOfStock ? (
                        <div className="flex items-center gap-1">
                          {isAdminUnlocked ? (
                            <>
                              <span className="text-red-700 bg-white/95 px-2 py-0.5 rounded-md border border-red-300 font-extrabold backdrop-blur-xs">
                                ❌ ખલાસ
                              </span>
                              <button
                                type="button"
                                onClick={(e) => handleOpenStockBatch(item, e)}
                                className="bg-blue-700 hover:bg-blue-800 text-white px-2 py-0.5 rounded-md text-[10px] font-black shadow-xs cursor-pointer"
                                title="અલગ ભાવે નવો સ્ટોક ઉમેરો (ઓટો સરેરાશ)"
                              >
                                +બેચ
                              </button>
                            </>
                          ) : (
                            <span className="text-amber-800 bg-amber-50/95 px-2 py-0.5 rounded-md border border-amber-300 font-extrabold backdrop-blur-xs">
                              ⏳ જલ્દી મળશે
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span className="text-neutral-800 bg-white/95 px-2 py-0.5 rounded-md border border-neutral-300 font-extrabold backdrop-blur-xs">
                            સ્ટોક: {item.stock} {item.unit || 'નંગ'}
                          </span>
                          {isAdminUnlocked && (
                            <button
                              type="button"
                              onClick={(e) => handleOpenStockBatch(item, e)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white px-1.5 py-0.5 rounded-md text-[10px] font-black shadow-xs cursor-pointer"
                              title="નવો સ્ટોક & સરેરાશ ભાવ ઉમેરો"
                            >
                              +બેચ
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Product Info */}
                  <div className={`flex-1 flex flex-col justify-between space-y-2 ${isListView ? 'py-1' : 'p-3'}`}>
                    <div className="cursor-pointer" onClick={(e) => { e.stopPropagation(); setSelectedProductForModal(item); }}>
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="bg-[#0B1E48] text-white font-mono text-[9.5px] font-black px-1.5 py-0.5 rounded shadow-2xs">
                          #{productCodeMap.get(item.id) || getItemCode(item)}
                        </span>
                        <span className="text-[9.5px] font-bold text-neutral-500 bg-neutral-100 px-1.5 py-0.5 rounded truncate">
                          {item.category}
                        </span>
                      </div>
                      <h3 className={`${getProductTextSizeClasses()} font-black text-neutral-900 leading-snug line-clamp-2`}>
                        {item.nameGu}
                      </h3>
                      <p className="text-[10px] text-neutral-500 font-bold truncate mt-0.5">
                        {item.nameEn}
                      </p>

                      {/* 5-Star Rating & Review Count */}
                      {(() => {
                        const reviewStats = getItemReviewStats(item);
                        return (
                          <div className="flex items-center gap-1 mt-1 text-[10px] font-bold text-amber-800">
                            <span className="text-amber-500 text-xs leading-none">★</span>
                            <span>{reviewStats.ratingFormatted}</span>
                            <span className="text-neutral-400 font-medium">({reviewStats.reviewCount} રિવ્યૂ)</span>
                          </div>
                        );
                      })()}
                      
                      {/* Bulk Pricing / Offer Note (Admin Only) */}
                      {isAdminUnlocked && item.bulkPricing && (
                        <p className="text-[9px] sm:text-[10px] font-black text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded mt-1.5 inline-block">
                          {item.bulkPricing}
                        </p>
                      )}
                    </div>

                    {/* Price and Cart Control */}
                    <div className={`pt-2 border-t border-neutral-100 flex items-center justify-between gap-1 ${isListView ? 'border-t border-neutral-200 mt-2' : ''}`}>
                      <div className="cursor-pointer" onClick={(e) => { e.stopPropagation(); setSelectedProductForModal(item); }}>
                        {/* Show MRP / Original Price if exists and greater than final price */}
                        {(() => {
                          const currentPrice = getFinalPrice(item);
                          const originalPrice = item.mrp || (currentPrice < item.price ? item.price : 0);
                          const hasDiscount = originalPrice > currentPrice || (item.discountPercent && item.discountPercent > 0);
                          const effectiveDiscPercent = (item.discountPercent && item.discountPercent > 0) 
                            ? item.discountPercent 
                            : (originalPrice > currentPrice ? Math.round(((originalPrice - currentPrice) / originalPrice) * 100) : 0);

                          return (
                            <div className="flex flex-col">
                              {hasDiscount && (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] sm:text-[11px] text-neutral-400 font-bold line-through">
                                    ₹{originalPrice}
                                  </span>
                                  <span className="text-[10px] font-black text-red-600 bg-red-50 px-1.5 rounded">
                                    {effectiveDiscPercent}% OFF
                                  </span>
                                </div>
                              )}
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm sm:text-lg font-black text-[#0B1E48]">
                                  ₹{currentPrice}
                                </span>
                                <span className="text-[10px] text-neutral-500 font-bold">
                                  / {item.unit || 'નંગ'}
                                </span>
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      {inCart ? (
                        /* In Cart Stepper */
                        <div className="flex items-center gap-1 bg-neutral-100 rounded-lg p-0.5 border border-neutral-300" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => updateCartQty(item.id, -1)}
                            className="w-5 h-5 bg-white text-black font-black rounded flex items-center justify-center hover:bg-neutral-200 text-xs shadow-2xs"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-black px-1 text-neutral-900">
                            {inCart.quantity}
                          </span>
                          <button
                            onClick={(e) => { e.stopPropagation(); updateCartQty(item.id, 1); }}
                            className="w-5 h-5 bg-orange-500 text-black font-black rounded flex items-center justify-center hover:bg-orange-600 text-xs shadow-2xs"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      ) : isOutOfStock && !isAdminUnlocked ? (
                        /* Customer Out of Stock Inquiry Button */
                        <a
                          href={`https://wa.me/91${storeSettings.whatsappNumber || storeSettings.phone || '8140430395'}?text=${encodeURIComponent(`નમસ્તે પ્રિષા સ્ટેશનરી! મારે '${item.nameGu}' જોઈએ છે, નવો સ્ટોક ક્યારે આવશે?`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-black flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-transform active:scale-95 shrink-0"
                          title="WhatsApp પર સ્ટોક પૂછપરછ કરો"
                        >
                          <Phone className="w-3 h-3" />
                          <span>પૂછપરછ</span>
                        </a>
                      ) : (
                        /* Add Button */
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isOutOfStock) {
                              if (isAdminUnlocked) {
                               handleEditItemRequest(item);
                                showToast(`📦 "${item.nameGu}" નો સ્ટોક વધારો.`);
                              } else {
                                showToast(`⚠️ "${item.nameGu}" હાલમાં સ્ટોકમાં ખલાસ છે!`);
                              }
                              return;
                            }
                            addToCart(item);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1 shadow-2xs transition-transform active:scale-95 cursor-pointer ${
                            isOutOfStock
                              ? 'bg-amber-600 hover:bg-amber-700 text-white'
                              : 'bg-orange-500 hover:bg-orange-600 text-black'
                          }`}
                          title={isOutOfStock ? 'સ્ટોક વધારવા ક્લિક કરો' : 'કાર્ટમાં ઉમેરો'}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{isOutOfStock ? 'સ્ટોક ભરો' : 'ઉમેરો'}</span>
                        </button>
                      )}
                    </div>

                  </div>
                </div>
              );
            })}
            </div>


          </div>

        </main>
      ) : activeTab === 'admin' && isAdminUnlocked ? (
        <main className="max-w-[1550px] mx-auto w-full px-3 sm:px-5 py-4 flex-1 space-y-4 no-print">

          {/* ADMIN TOP CONTROL BAR */}
          {/* ADMIN TOP CONTROL BAR */}
          <div className="bg-white p-4 rounded-2xl border border-neutral-300 shadow-2xs space-y-3">
            {/* Top row: Brand & Primary Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center font-black shrink-0">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-black text-neutral-900">
                      સંચાલક કંટ્રોલ
                    </h2>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                      activeShopMode === 'professional'
                        ? 'bg-orange-100 text-orange-900 border-orange-300'
                        : 'bg-blue-100 text-blue-900 border-blue-300'
                    }`}>
                      {activeShopMode === 'professional' ? '🏢 Prisha (અલગ)' : '🏪 Prisha (મેઈન)'}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 font-bold">
                    સંચાલક: BHARAT CHAUDHARY
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* ORANGE "PRISHA" SHOP BUTTON OR EXIT / LOGOUT BUTTON */}
                {activeShopMode === 'professional' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveShopMode('general');
                      setCart([]);
                      setPosBillItems([]);
                      setSelectedCategory('all');
                      setSearchQuery('');
                      showToast('🚪 Prisha (અલગ) માંથી બહાર આવ્યા (મેઈન મોડ સક્રિય)');
                    }}
                    className="bg-red-700 hover:bg-red-800 text-white px-3.5 py-2 rounded-xl text-xs font-black shadow-md flex items-center gap-1.5 cursor-pointer border border-red-400 animate-pulse"
                    title="Prisha (અલગ) માંથી લોગઆઉટ કરી મેઈન શોપમાં પાછા જાઓ"
                  >
                    <LogOut className="w-4 h-4 text-white shrink-0" />
                    <span>🚪 Prisha બહાર નીકળો</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPrishaLoginPassword('');
                      setPrishaLoginError('');
                      setShowPrishaLoginModal(true);
                    }}
                    className="bg-orange-500 hover:bg-orange-600 text-black px-3.5 py-2 rounded-xl text-xs font-black shadow-md flex items-center gap-1.5 cursor-pointer border-2 border-orange-700"
                    title="Prisha (0 થી શરૂ, સંપૂર્ણ અલગ સ્ટોક અને હિસાબ)"
                  >
                    <Store className="w-4 h-4 text-black shrink-0" />
                    <span>🏢 Prisha</span>
                  </button>
                )}

                {/* SHOW COST PRICE TOGGLE BUTTON */}
                <button
                  type="button"
                  onClick={handleToggleCostPrices}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black shadow-md flex items-center gap-1.5 cursor-pointer border transition-all ${
                    showCostPrices 
                      ? 'bg-red-50 text-red-700 border-red-200' 
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-400'
                  }`}
                  title="દરેક આઇટમનો ખરીદ ભાવ જોવા અથવા છુપાવવા માટે"
                >
                  {showCostPrices ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  <span>{showCostPrices ? 'ખરીદ ભાવ છુપાવો' : 'ખરીદ ભાવ જુઓ'}</span>
                </button>

                {/* 🛠️ ADMIN PORTAL MAINTENANCE TOGGLE BUTTON */}
                <button
                  type="button"
                  onClick={() => {
                    const next = !storeSettings.maintenanceEnabled;
                    updateStoreSettings({ maintenanceEnabled: next });
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black shadow-md flex items-center gap-1.5 cursor-pointer border-2 transition-all ${
                    storeSettings.maintenanceEnabled
                      ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-300 animate-pulse'
                      : 'bg-neutral-800 hover:bg-neutral-900 text-emerald-400 border-emerald-500'
                  }`}
                  title="દુકાન / વેબસાઇટ મેન્ટેનન્સ ચાલુ કે બંધ કરો"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{storeSettings.maintenanceEnabled ? '🛠️ મેન્ટેનન્સ: ચાલુ (પોર્ટલ બંધ)' : '✅ મેન્ટેનન્સ: બંધ (પોર્ટલ ચાલુ)'}</span>
                </button>

                {/* DEDICATED ONLINE ORDERS BUTTON */}
                <button
                  type="button"
                  onClick={() => setShowOnlineOrdersModal(true)}
                  className="relative bg-gradient-to-r from-orange-600 via-amber-600 to-yellow-600 hover:from-orange-700 hover:to-amber-700 text-white px-3.5 py-2 rounded-xl text-xs font-black shadow-md flex items-center gap-1.5 cursor-pointer border border-orange-300 ring-2 ring-orange-400/40"
                  title="ગ્રાહકોના તમામ ઓનલાઇન ઓર્ડર્સ, વસ્તુઓની યાદી, બિલ અને ફોટો જુઓ"
                >
                  <ShoppingBag className="w-4 h-4 text-yellow-200" />
                  <span>🌐 ઓનલાઇન ઓર્ડર્સ ({(currentOrders || []).filter(o => o && (o.orderType === 'online' || !o.orderType || (o.invoiceNo && o.invoiceNo.startsWith('ORD-')))).length})</span>
                  {(currentOrders || []).filter(o => o && (o.orderType === 'online' || !o.orderType || (o.invoiceNo && o.invoiceNo.startsWith('ORD-'))) && (o.orderStatus === 'placed' || o.orderStatus === 'confirmed' || !o.orderStatus)).length > 0 && (
                    <span className="bg-red-600 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full animate-pulse shadow-xs">
                      {(currentOrders || []).filter(o => o && (o.orderType === 'online' || !o.orderType || (o.invoiceNo && o.invoiceNo.startsWith('ORD-'))) && (o.orderStatus === 'placed' || o.orderStatus === 'confirmed' || !o.orderStatus)).length} નવા!
                    </span>
                  )}
                </button>

                {/* + નવો સ્ટોક ઉમેરો */}
                <button
                  type="button"
                  onClick={() => setIsAddingNewItem(true)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-black shadow-2xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ નવો સ્ટોક ઉમેરો</span>
                </button>
              </div>
            </div>

            {/* ALL QUICK ADMIN ACTION BUTTONS - DISPLAYED DIRECTLY OUTSIDE IN THE OPEN */}
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              {/* 0. 🌐 ઓનલાઇન સેવા & ડિજિટલ પોર્ટલ (સંપૂર્ણ અલગ ખાતું - ફક્ત જનરલ સ્ટોર મોડમાં) */}
              {activeShopMode === 'general' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('portal')}
                  className="bg-indigo-900 hover:bg-indigo-800 text-amber-300 border-2 border-indigo-500 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-md cursor-pointer transition-all active:scale-95 ring-2 ring-indigo-400/30"
                  title="ઓનલાઇન સેવા કેન્દ્ર & CSC ડિજિટલ પોર્ટલ (i-ખેડૂત, પાન, આધાર, સરકારી ફોર્મ હિસાબ)"
                >
                  <Globe className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>🌐 ઓનલાઇન સેવા પોર્ટલ ({onlineServicesJobs.length})</span>
                </button>
              )}

              {/* 1. 📲 ફાઇલ અપલોડ QR & લિંક */}
              <button
                type="button"
                onClick={() => setShowCustomerUploadQrModal(true)}
                className="bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="ગ્રાહક ફાઇલ અપલોડ QR & ડાયરેક્ટ લિંક"
              >
                <Smartphone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>📲 ફાઇલ અપલોડ QR & લિંક</span>
              </button>

              {/* 2. 🖨️ પ્રિન્ટ ફાઇલો */}
              <button
                type="button"
                onClick={() => setShowPrintJobsModal(true)}
                className="bg-blue-50 hover:bg-blue-100 text-blue-950 border border-blue-300 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="ગ્રાહકે અપલોડ કરેલ તમામ પ્રિન્ટ ફાઇલો જુઓ"
              >
                <Printer className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>🖨️ પ્રિન્ટ ફાઇલો ({totalPrintCount})</span>
              </button>

              {/* 3. 📈 રોજમેળ (Daily ERP) */}
              <button
                type="button"
                onClick={() => setShowRojmelModal(true)}
                className="bg-sky-50 hover:bg-sky-100 text-sky-950 border border-sky-300 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="રોજમેળ & ખાતાવહી ERP હિસાબ"
              >
                <TrendingUp className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span>📈 રોજમેળ (Daily ERP)</span>
              </button>

              {/* 4. 💰 ગલ્લા હિસાબ [F9] */}
              <button
                type="button"
                onClick={() => setShowDailyCashClosingModal(true)}
                className="bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-400 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="દૈનિક ગલ્લા કેશ ક્લોઝિંગ હિસાબ (F9)"
              >
                <Calculator className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>💰 ગલ્લા હિસાબ [F9]</span>
              </button>

              {/* 5. 📊 CA ઑડિટ & GST */}
              <button
                type="button"
                onClick={() => setShowCaAuditModal(true)}
                className="bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="CA ઑડિટ અને GST સ્ટેટિસ્ટિક્સ રિપોર્ટ"
              >
                <BarChart3 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>📊 CA ઑડિટ & GST</span>
              </button>

              {/* 6. 🏛️ GeM બિલ જનરેટર */}
              <button
                type="button"
                onClick={() => setShowGemBillModal(true)}
                className="bg-orange-50 hover:bg-orange-100 text-orange-950 border border-orange-300 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="સરકારી GeM પોર્ટલ બિલ જનરેટર"
              >
                <Building className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                <span>🏛️ GeM બિલ જનરેટર</span>
              </button>

              {/* 7. 📋 ૫ કંપની ક્વોટેશન */}
              <button
                type="button"
                onClick={() => setShowMultiQuotationModal(true)}
                className="bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="૫ અલગ અલગ પેઢીઓનું ટેન્ડર ક્વોટેશન પત્રક"
              >
                <FileText className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>📋 ૫ કંપની ક્વોટેશન</span>
              </button>

              {/* 8. 🏦 કરન્ટ એકાઉન્ટ પાસબુક */}
              <button
                type="button"
                onClick={() => setShowBankCurrentAccountModal(true)}
                className="bg-purple-50 hover:bg-purple-100 text-purple-950 border border-purple-300 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="બેંક કરન્ટ એકાઉન્ટ પાસબુક & UPI વ્યવહારો"
              >
                <Landmark className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                <span>🏦 કરન્ટ એકાઉન્ટ પાસબુક</span>
              </button>

              {/* 9. 🏢 દુકાન ભાડું & બિલ */}
              <button
                type="button"
                onClick={() => setShowShopRentModal(true)}
                className="bg-rose-50 hover:bg-rose-100 text-rose-950 border border-rose-300 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="દુકાન ભાડું, લાઈટ બિલ અને સ્ટાફ પગાર ખાતાવહી"
              >
                <Building2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>🏢 દુકાન ભાડું & બિલ</span>
              </button>

              {/* 10. 🗑️ ટ્રેશ બિન */}
              <button
                type="button"
                onClick={() => setShowTrashModal(true)}
                className="bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border border-neutral-300 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="ડિલીટ કરેલી આઇટમ્સ અને બિલ ટ્રેશ બિન"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>🗑️ ટ્રેશ બિન ({currentTrashList.length})</span>
              </button>

              {/* 10B. 📑 વેચાણ & બજાર રિપોર્ટ (Monthly/Yearly Sales + Product Reorder + Bazaar Print Sheet) */}
              <button
                type="button"
                onClick={() => {
                  setBusinessReportsInitialTab('sales');
                  setShowBusinessReportsModal(true);
                }}
                className="bg-indigo-700 hover:bg-indigo-800 text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95 border border-indigo-400"
                title="માસિક/વાર્ષિક ગ્રાહક વેચાણ હિસાબ, વસ્તુવાર વેચાણ અને બજાર પ્રિન્ટ શીટ"
              >
                <FileText className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>📑 વેચાણ & બજાર રિપોર્ટ</span>
              </button>

              {/* 10C. 👥 ગ્રાહક મેન્યુ & મોબાઇલ હિસ્ટ્રી (ફક્ત એડમિન લોગિન) */}
              {isAdminUnlocked && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomerHistoryInitialQuery('');
                    setShowCustomerHistoryModal(true);
                  }}
                  className="bg-slate-900 hover:bg-slate-800 text-amber-300 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95 border border-slate-700"
                  title="મોબાઇલ નંબર કે નામથી ગ્રાહકના જૂના બિલ, ડિસ્કાઉન્ટ અને બાકી હિસાબ જુઓ (ફક્ત એડમિન)"
                >
                  <Users className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>👥 ગ્રાહક હિસ્ટ્રી (મોબાઇલ સર્ચ)</span>
                </button>
              )}

              {/* 11. 📊 Excel રિપોર્ટ */}
              <button
                type="button"
                onClick={handleExportExcel}
                className="bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="આખી ઇન્વેન્ટરી અને બિલ્સ Excel ફાઇલમાં ડાઉનલોડ કરો"
              >
                <Download className="w-3.5 h-3.5 text-white shrink-0" />
                <span>📊 Excel રિપોર્ટ</span>
              </button>

              {/* 12. 📤 બેકઅપ ડાઉનલોડ */}
              <button
                type="button"
                onClick={handleExportBackupJson}
                className="bg-indigo-50 hover:bg-indigo-100 text-indigo-950 border border-indigo-300 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="સંપૂર્ણ સાઇટનો સુરક્ષિત JSON બેકઅપ ડાઉનલોડ કરો"
              >
                <Download className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>📤 બેકઅપ ડાઉનલોડ</span>
              </button>

              {/* 13. 📥 બેકઅપ ઇમ્પોર્ટ */}
              <label
                className="bg-indigo-50 hover:bg-indigo-100 text-indigo-950 border border-indigo-300 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="બેકઅપ ફાઇલ ઇમ્પોર્ટ કરી ડેટા લોડ કરો"
              >
                <Upload className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>📥 બેકઅપ ઇમ્પોર્ટ</span>
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={handleImportBackupJson}
                />
              </label>

              {/* 14. 🔑 પાસવર્ડ બદલો */}
              <button
                type="button"
                onClick={() => setShowChangePasswordModal(true)}
                className="bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-400 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="એડમિન અને સેકન્ડરી પાસવર્ડ્સ મેનેજ કરો"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span>🔑 પાસવર્ડ બદલો</span>
              </button>

              {/* 15. 🧾 બિલ / ઇન્વોઇસ સેટિંગ્સ */}
              <button
                type="button"
                onClick={() => setShowBillSettingsModal(true)}
                className="bg-blue-900 hover:bg-blue-950 text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="બિલ પ્રિન્ટિંગ, સહી, નિયમો અને વોટરમાર્ક સેટિંગ્સ"
              >
                <FileText className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                <span>🧾 બિલ / ઇન્વોઇસ સેટિંગ્સ</span>
              </button>

              {/* 16. ⚙️ વેબસાઇટ / દુકાન સેટિંગ્સ */}
              <button
                type="button"
                onClick={() => setShowStoreSettingsModal(true)}
                className="bg-[#0B1E48] hover:bg-blue-900 text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                title="દુકાન નામ, મોબાઇલ, બેનર અને ડિસ્પ્લે સેટિંગ્સ"
              >
                <Settings className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                <span>⚙️ વેબસાઇટ / દુકાન સેટિંગ્સ</span>
              </button>
            </div>
          </div>

          {/* LIVE STOCK & CATEGORY ANALYTICS BAR (REAL-TIME COST VS SELLING PRICE) */}
          {(() => {
            const items = currentPosItems || [];
            const totalCategories = new Set(items.filter(p => p && p.category).map(p => p.category)).size;
            const totalItemsCount = items.length;
            const projectedProfit = Math.max(0, displaySellingStockValue - displayCostStockValue);

            return (
              <div className="bg-gradient-to-r from-blue-950 via-indigo-950 to-[#0B1E48] text-white p-4 rounded-2xl shadow-md flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border border-blue-800">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-orange-500 text-black flex items-center justify-center font-black shrink-0 shadow-sm">
                    <Package className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2 flex-wrap">
                      <span>📊 દુકાન લાઈવ સ્ટોક & માલ વિગત</span>
                      <span className="bg-emerald-500 text-black text-[10px] font-black px-2 py-0.5 rounded-full">
                        ઓટો અપડેટ
                      </span>
                      <select
                        value={selectedStatsYear}
                        onChange={(e) => setSelectedStatsYear(e.target.value)}
                        className="bg-white/15 hover:bg-white/25 text-amber-300 border border-white/30 rounded-lg px-2 py-0.5 text-[11px] font-black outline-none cursor-pointer"
                        title="વર્ષ મુજબ હિસાબ પસંદ કરો"
                      >
                        <optgroup label="કેલેન્ડર વર્ષ (1 જાન્યુ. – 31 ડિસે.)" className="text-black bg-white">
                          {availableStatsCalYears.map(yr => (
                            <option key={`cal:${yr}`} value={`cal:${yr}`} className="text-black bg-white">
                              📆 વર્ષ {yr} {yr === currentYearNum ? '(ચાલુ વર્ષ)' : ''}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="નાણાકીય વર્ષ (1 એપ્રિલ – 31 માર્ચ)" className="text-black bg-white">
                          {availableStatsFYStarts.map(fyStart => (
                            <option key={`fy:${fyStart}`} value={`fy:${fyStart}`} className="text-black bg-white">
                              📅 {formatFYLabel(fyStart)} (એપ્રિલ–માર્ચ)
                            </option>
                          ))}
                        </optgroup>
                        <option value="all" className="text-black bg-white">
                          🗂️ બધા વર્ષ (All Time)
                        </option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setBusinessReportsInitialTab('sales');
                          setShowBusinessReportsModal(true);
                        }}
                        className="bg-amber-400 hover:bg-amber-500 text-black text-[10px] font-black px-2 py-0.5 rounded-md cursor-pointer flex items-center gap-1 shadow-2xs"
                        title="મહિનાવાર અને વર્ષવાર સંપૂર્ણ વેચાણ રિપોર્ટ જુઓ"
                      >
                        <BarChart3 className="w-3 h-3" />
                        <span>રિપોર્ટ</span>
                      </button>
                    </h3>
                    <p className="text-[11px] text-blue-200 font-bold">
                      {selectedYearLabel} ({selectedYearRangeText}) • ખરીદ ભાવ, વેચાણ ભાવ (MRP) અને અસલી નફો
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs w-full lg:w-auto">
                  <div className="bg-white/10 px-3 py-2 rounded-xl border border-white/20 text-center">
                    <span className="block text-[10px] text-blue-200 font-bold">કુલ કેટેગરી</span>
                    <span className="text-sm sm:text-base font-black text-orange-400">{totalCategories}</span>
                  </div>
                  <div className="bg-white/10 px-3 py-2 rounded-xl border border-white/20 text-center">
                    <span className="block text-[10px] text-blue-200 font-bold">કુલ વસ્તુઓ</span>
                    <span className="text-sm sm:text-base font-black text-white">{totalItemsCount}</span>
                  </div>
                  <div className="bg-white/10 px-3 py-2 rounded-xl border border-white/20 text-center">
                    <span className="block text-[10px] text-blue-200 font-bold">હાજર સ્ટોક (નંગ)</span>
                    <span className="text-sm sm:text-base font-black text-emerald-400">{calcTotalStockUnits} નંગ</span>
                  </div>
                  <div className="bg-white/10 px-3 py-2 rounded-xl border border-white/20 text-center">
                    <span className="block text-[10px] text-blue-200 font-bold">કુલ ખરીદ મૂલ્ય</span>
                    <span className="text-sm sm:text-base font-black text-rose-300">₹{fmtFixed(displayCostStockValue)}</span>
                  </div>
                  <div className="bg-white/10 px-3 py-2 rounded-xl border border-white/20 text-center col-span-2 sm:col-span-1">
                    <span className="block text-[10px] text-blue-200 font-bold">કુલ વેચાણ (MRP)</span>
                    <span className="text-sm sm:text-base font-black text-amber-300">₹{fmtFixed(displaySellingStockValue)}</span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* REAL-TIME ERP DASHBOARD (6 RESPONSIVE STAT CARDS + LIVE PROFIT SUBTITLES) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <div
              onClick={() => {
                const val = prompt('દૈનિક વેચાણ (Today) કરેક્શન/સુધારો (+/-):', safeNum(currentStats?.correctionDaily).toString());
                if (val !== null) getActiveStatsSetter()(s => ({ ...s, correctionDaily: Number(val) || 0 }));
              }}
              className="bg-white p-3.5 rounded-xl border border-neutral-300 shadow-sm cursor-pointer hover:border-orange-500 transition-colors"
            >
              <p className="text-[11px] font-bold text-neutral-500 uppercase">💰 આજનું વેચાણ</p>
              <h3 className="text-xl font-black text-orange-600 truncate">₹{fmtFixed(displayTodaySales, 0)}</h3>
              <p className="text-[10px] font-bold text-emerald-700 mt-0.5 truncate">
                આજનો નફો: ₹{fmtFixed(calcTodayProfit, 0)}
              </p>
            </div>

            <div
              onClick={() => {
                const val = prompt('અઠવાડિયાનું વેચાણ (Weekly) કરેક્શન/સુધારો (+/-):', safeNum(currentStats?.correctionWeekly).toString());
                if (val !== null) getActiveStatsSetter()(s => ({ ...s, correctionWeekly: Number(val) || 0 }));
              }}
              className="bg-white p-3.5 rounded-xl border border-neutral-300 shadow-sm cursor-pointer hover:border-blue-500 transition-colors"
              title={`ચાલુ અઠવાડિયું: ₹${fmtFixed(displayWeekSales, 0)} | છેલ્લા 7 દિવસનું કુલ: ₹${fmtFixed(calc7DaysSales, 0)}`}
            >
              <p className="text-[11px] font-bold text-neutral-500 uppercase">📅 આ અઠવાડિયું</p>
              <h3 className="text-xl font-black text-blue-700 truncate">₹{fmtFixed(displayWeekSales, 0)}</h3>
              <p className="text-[10px] font-bold text-blue-700 mt-0.5 truncate">
                નફો: ₹{fmtFixed(calcWeekProfit, 0)} {calc7DaysSales > calcWeekSales ? `• છેલ્લા 7 દિવસ: ₹${fmtFixed(calc7DaysSales, 0)}` : ''}
              </p>
            </div>

            <div
              onClick={() => {
                const val = prompt('મહિનાનું વેચાણ (Monthly) કરેક્શન/સુધારો (+/-):', safeNum(currentStats?.correctionMonthly).toString());
                if (val !== null) getActiveStatsSetter()(s => ({ ...s, correctionMonthly: Number(val) || 0 }));
              }}
              className="bg-white p-3.5 rounded-xl border border-neutral-300 shadow-sm cursor-pointer hover:border-emerald-500 transition-colors"
              title={`ચાલુ મહિનો (${currentMonthName}): ₹${fmtFixed(displayMonthSales, 0)} | ગયા મહિને (${lastMonthName}): ₹${fmtFixed(calcLastMonthSales, 0)}`}
            >
              <p className="text-[11px] font-bold text-neutral-500 uppercase truncate">📈 આ મહિનો ({currentMonthName})</p>
              <h3 className="text-xl font-black text-emerald-600 truncate">₹{fmtFixed(displayMonthSales, 0)}</h3>
              <p className="text-[10px] font-bold text-emerald-700 mt-0.5 truncate">
                નફો: ₹{fmtFixed(calcMonthProfit, 0)} {calcLastMonthSales > 0 ? `• ગયા મહિને (${lastMonthName}): ₹${fmtFixed(calcLastMonthSales, 0)}` : ''}
              </p>
            </div>

            <div
              onClick={() => {
                if (!isViewingCurrentYearPeriod) return;
                const val = prompt(`${selectedYearLabel} વેચાણ કરેક્શન/સુધારો (+/-):`, safeNum(currentStats?.correctionYearly).toString());
                if (val !== null) getActiveStatsSetter()(s => ({ ...s, correctionYearly: Number(val) || 0 }));
              }}
              className="bg-white p-3.5 rounded-xl border border-neutral-300 shadow-sm cursor-pointer hover:border-purple-500 transition-colors"
              title={selectedYearRangeText}
            >
              <p className="text-[11px] font-bold text-neutral-500 uppercase truncate">🏆 {selectedYearLabel}</p>
              <h3 className="text-xl font-black text-purple-700 truncate">₹{fmtFixed(displayYearSales, 0)}</h3>
              <p className="text-[10px] font-bold text-purple-700 mt-0.5 truncate">
                નફો: ₹{fmtFixed(calcYearProfit, 0)} • {calcSelectedYearBills} બિલ
              </p>
            </div>
            
            <div className="bg-white p-3.5 rounded-xl border border-neutral-300 shadow-sm">
              <p className="text-[11px] font-bold text-neutral-500 uppercase">📦 હાજર સ્ટોક</p>
              <h3 className="text-xl font-black text-blue-900 truncate">{calcTotalStockUnits} નંગ</h3>
              <p className="text-[10px] font-bold text-neutral-500 mt-0.5 truncate">
                {currentPosItems.length} વસ્તુઓ (વેચાતા ઓછો થાય)
              </p>
            </div>
            
            <div className="bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-300 shadow-sm">
              <p className="text-[11px] font-bold text-emerald-800 uppercase truncate">📊 વેચાણ નફો ({selectedYearLabel})</p>
              <h3 className="text-xl font-black text-green-700 truncate">₹{fmtFixed(calcYearProfit, 0)}</h3>
              <p className="text-[10px] font-bold text-emerald-700 mt-0.5 truncate">
                આજે: ₹{fmtFixed(calcTodayProfit, 0)} | આ મહિને: ₹{fmtFixed(calcMonthProfit, 0)}
              </p>
            </div>

            <div
              onClick={() => {
                const val = prompt('કુલ ખરીદ સ્ટોક મૂલ્ય કરેક્શન (+/-):', safeNum(currentStats?.correctionStockVal).toString());
                if (val !== null) getActiveStatsSetter()(s => ({ ...s, correctionStockVal: Number(val) || 0 }));
              }}
              className="bg-white p-3 rounded-xl border border-neutral-300 shadow-2xs cursor-pointer hover:border-rose-500 transition-colors"
            >
              <p className="text-[10px] font-bold text-neutral-500">🛒 કુલ ખરીદ માલ મૂલ્ય</p>
              <h3 className="text-sm sm:text-base font-black text-rose-600">₹{fmtFixed(displayCostStockValue)}</h3>
              <span className="text-[9px] text-neutral-400 font-bold">હાજર માલ ખરીદ | ક્લિક કરી બદલો</span>
            </div>

            <div
              className="bg-white p-3 rounded-xl border border-neutral-300 shadow-2xs"
            >
              <p className="text-[10px] font-bold text-neutral-500">🏷️ કુલ વેચાણ મૂલ્ય (MRP)</p>
              <h3 className="text-sm sm:text-base font-black text-emerald-700">₹{fmtFixed(displaySellingStockValue)}</h3>
              <span className="text-[9px] text-emerald-700 font-bold">માલ પર અંદાજિત નફો: +₹{fmtFixed(stockPotentialProfit)}</span>
            </div>

            <div
              onClick={() => setShowStockPopupModal(true)}
              className="bg-orange-50 hover:bg-orange-100 p-3 rounded-xl border-2 border-orange-400 shadow-2xs cursor-pointer transition-colors flex flex-col justify-between col-span-2 sm:col-span-1"
            >
              <p className="text-[10px] font-black text-orange-800 uppercase flex items-center gap-1">
                <span>📦</span>
                <span>સ્ટોક પોપઅપ જુઓ</span>
              </p>
              <h3 className="text-sm sm:text-base font-black text-orange-700">{currentPosItems.length} આઇટમ્સ</h3>
              <span className="text-[9px] text-orange-600 font-bold underline">ક્લિક કરી યાદી ખોલો</span>
            </div>
          </div>

          {/* POS COUNTER BILLING & INVENTORY TABLE */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            
            {/* POS COUNTER BILLING BOX (WITH DIRECT IN-BILL ITEM SELECTION & LIST) */}
            <div className="bg-white p-4 rounded-2xl border border-neutral-300 shadow-2xs space-y-3">
              <div className="flex items-center justify-between gap-2 border-b pb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Receipt className="w-4 h-4 text-orange-600 shrink-0" />
                  <h3 className="text-sm font-black text-neutral-900 truncate">
                    કાઉન્ટર બિલિંગ (POS)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowPosPickerModal(true)}
                    className="bg-orange-500 hover:bg-orange-600 text-black text-[11px] font-black px-2.5 py-1 rounded-lg flex items-center gap-1 shadow-2xs cursor-pointer shrink-0"
                    title="ગ્રાહક વ્યુ જેવું પોપઅપ ખોલો અને બધી વસ્તુઓનું એક સાથે બિલ બનાવો (F3)"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View</span>
                  </button>
                </div>
                {posBillItems.length > 0 && (
                  <button
                    type="button"
                    onClick={handlePosClearBill}
                    className="text-[11px] font-bold text-red-600 hover:text-red-800 shrink-0 cursor-pointer"
                  >
                    બિલ ખાલી કરો
                  </button>
                )}
              </div>

              {/* 1. Add Item into Bill Section */}
              <div className="bg-orange-50/70 p-2.5 rounded-xl border border-orange-200 space-y-2">
                {/* Big Visual Customer-View-Style Menu Picker Button */}
                <button
                  type="button"
                  onClick={() => setShowPosPickerModal(true)}
                  className="w-full bg-gradient-to-r from-[#0B1E48] to-blue-900 hover:from-blue-950 hover:to-blue-800 text-white font-black py-2.5 px-3 rounded-xl text-xs shadow-sm flex items-center justify-between gap-2 cursor-pointer transition-all border border-blue-800"
                >
                  <span className="flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-orange-400 shrink-0" />
                    <span>View — ગ્રાહક વ્યુ મેન્યુ (એક સાથે બિલ બનાવો)</span>
                  </span>
                  <span className="bg-orange-500 text-black text-[9.5px] px-1.5 py-0.5 rounded font-mono font-black shrink-0">
                    [F3]
                  </span>
                </button>

                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-xs font-black text-neutral-900 flex items-center gap-1">
                    <span>➕ બિલમાં વસ્તુ ઉમેરો</span>
                    <span className="bg-orange-200 text-orange-950 text-[9.5px] px-1 rounded font-mono font-black" title="શોર્ટકટ F2">[F2]</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCustomPosInput(!showCustomPosInput)}
                    className="text-[11px] font-black text-blue-700 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>{showCustomPosInput ? 'લિસ્ટેડ આઇટમ' : '+ કસ્ટમ આઇટમ'}</span>
                    <span className="bg-blue-100 text-blue-900 text-[9px] px-1 rounded font-mono font-bold">[F4]</span>
                  </button>
                </div>

                {!showCustomPosInput ? (
                  /* Standard Product Dropdown Selector & Barcode Scanner */
                  <div className="space-y-2">
                    {/* BARCODE & ITEM CODE QUICK INPUT BOX */}
                    <div className="bg-amber-50 p-2 rounded-lg border border-amber-300 flex items-center gap-2">
                      <span className="text-sm">📷</span>
                      <input
                        type="text"
                        placeholder="કોડ #001-250 અથવા બારકોડ ટાઈપ કરો / સ્કેન કરો (Enter = સીધું ઉમેરો)..."
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            const code = (e.target as HTMLInputElement).value.trim();
                            if (code) {
                              const cleanCode = code.replace(/^#/, '').trim();
                              const found = currentPosItems.find(
                                (p, idx) =>
                                  p.barcode === code ||
                                  p.id === code ||
                                  productCodeMap.get(p.id) === cleanCode ||
                                  (p.itemCode && p.itemCode.trim() === code) ||
                                  String(idx + 1) === cleanCode ||
                                  String(idx + 1).padStart(3, '0') === cleanCode ||
                                  p.nameGu.toLowerCase().includes(code.toLowerCase()) ||
                                  p.nameEn.toLowerCase().includes(code.toLowerCase())
                              );
                              if (found) {
                                handlePosAddProductDirect(found, 1, false);
                                (e.target as HTMLInputElement).value = '';
                              } else {
                                showToast(`❌ કોડ કે બારકોડ '${code}' વાળી વસ્તુ મળી નથી!`);
                              }
                            }
                          }
                        }}
                        className="w-full text-xs font-mono font-bold p-1.5 bg-white border border-amber-400 rounded-md outline-none text-amber-950 placeholder:text-amber-700/60"
                        title="વસ્તુનો નંબર (દા.ત. 1, 42, 250) અથવા બારકોડ સ્કેન કરી એન્ટર દબાવો"
                      />
                    </div>

                    <select
                      id="pos-product-select"
                      value={posSelectedProdId}
                      onChange={e => {
                        setPosSelectedProdId(e.target.value);
                        setPosSellAsLoose(false);
                      }}
                      className="w-full text-xs font-bold p-2 bg-white border border-neutral-300 rounded-lg outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-400"
                    >
                      <option value="">-- લિસ્ટમાંથી વસ્તુ પસંદ કરો (કોડ #001-#250) --</option>
                      {(currentPosItems || []).filter(p => p).map((prod, idx) => {
                        const codeVal = productCodeMap.get(prod.id) || String(idx + 1).padStart(3, '0');
                        return (
                          <option key={prod.id} value={prod.id}>
                            #{codeVal} - {prod.nameGu} ({prod.nameEn}) - ₹{prod.price} (સ્ટોક: {prod.stock})
                          </option>
                        );
                      })}
                    </select>

                    {/* BOX VS LOOSE (છૂટક) SELECTION FOR PACKET/BOX ITEMS */}
                    {(() => {
                      const selectedProd = currentPosItems.find(p => p.id === posSelectedProdId);
                      if (!selectedProd) return null;
                      const hasBox = Boolean(
                        selectedProd.hasBoxOption ||
                        selectedProd.boxPackingQty ||
                        ['બોક્સ', 'પેકેટ', 'box', 'packet', 'pkt'].some(u => (selectedProd.unit || '').toLowerCase().includes(u.toLowerCase()))
                      );
                      if (!hasBox) return null;
                      const boxPacking = selectedProd.boxPackingQty || 10;
                      const loosePrice = typeof selectedProd.loosePrice === 'number' && selectedProd.loosePrice > 0
                        ? selectedProd.loosePrice
                        : Math.max(1, Math.round(selectedProd.price / boxPacking));
                      const looseUnit = selectedProd.looseUnit || 'નંગ';

                      return (
                        <div className="bg-amber-100/70 p-1.5 rounded-lg border border-amber-300 flex items-center justify-between gap-1 text-[11px] font-bold">
                          <span className="text-amber-950 font-black">વેચાણ પ્રકાર:</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setPosSellAsLoose(false)}
                              className={`px-2 py-1 rounded-md text-[10.5px] font-black border cursor-pointer transition-colors ${
                                !posSellAsLoose
                                  ? 'bg-[#0B1E48] text-white border-blue-900 shadow-2xs'
                                  : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-100'
                              }`}
                            >
                              📦 આખું {selectedProd.unit || 'બોક્સ'} (₹{selectedProd.price})
                            </button>
                            <button
                              type="button"
                              onClick={() => setPosSellAsLoose(true)}
                              className={`px-2 py-1 rounded-md text-[10.5px] font-black border cursor-pointer transition-colors ${
                                posSellAsLoose
                                  ? 'bg-emerald-700 text-white border-emerald-800 shadow-2xs'
                                  : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-100'
                              }`}
                            >
                              ✂️ ૧ છૂટક {looseUnit} (₹{loosePrice})
                            </button>
                          </div>
                        </div>
                      );
                    })()}

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <span className="text-xs font-bold text-neutral-600">જથ્થો:</span>
                        <input
                          type="number"
                          min="1"
                          value={posSelectedQty}
                          onChange={e => setPosSelectedQty(Math.max(1, Number(e.target.value) || 1))}
                          className="w-16 text-xs font-black p-1.5 bg-white border border-neutral-300 rounded-lg text-center outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handlePosAddProduct}
                        className="flex-1 bg-orange-500 hover:bg-orange-600 text-black text-xs font-black py-1.5 px-3 rounded-lg shadow-2xs flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{posSellAsLoose ? '✂️ છૂટક બિલમાં ઉમેરો' : '➕ બિલમાં ઉમેરો'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Custom Item Name & Price Input */
                  <form onSubmit={handlePosAddCustomItem} className="space-y-1.5">
                    <input
                      type="text"
                      placeholder="વસ્તુનું નામ (દા.ત. પાસપોર્ટ સાઈઝ ફોટો)"
                      value={customPosName}
                      onChange={e => setCustomPosName(e.target.value)}
                      className="w-full text-xs font-bold p-1.5 bg-white border border-neutral-300 rounded-lg outline-none"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        placeholder="ભાવ ₹"
                        value={customPosPrice}
                        onChange={e => setCustomPosPrice(e.target.value)}
                        className="w-16 text-xs font-bold p-1.5 bg-white border border-neutral-300 rounded-lg outline-none"
                      />
                      <input
                        type="number"
                        placeholder="જથ્થો"
                        value={customPosQty}
                        onChange={e => setCustomPosQty(e.target.value)}
                        className="w-14 text-xs font-bold p-1.5 bg-white border border-neutral-300 rounded-lg outline-none"
                      />
                      <select
                        value={customPosUnit}
                        onChange={e => setCustomPosUnit(e.target.value)}
                        className="text-xs font-black p-1.5 bg-amber-50 border border-amber-300 text-amber-950 rounded-lg cursor-pointer outline-none"
                        title="એકમ પસંદ કરો (નંગ / પેકેટ / સેટ / રીમ...)"
                      >
                        {STANDARD_PRODUCT_UNITS.map(u => (
                          <option key={u.id} value={u.id}>
                            {u.short}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="flex-1 bg-blue-800 hover:bg-blue-900 text-white text-xs font-black py-1.5 rounded-lg cursor-pointer"
                      >
                        + ઉમેરો
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* 2. In-Bill Live Items Table */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-neutral-500 px-1">
                  <span>બિલ આઇટમ્સ ({posBillItems.length})</span>
                  <span>
                    કુલ: ₹
                    {posBillItems.reduce((sum, item) => sum + item.price * item.qty, 0)}
                  </span>
                </div>

                <div className="max-h-44 overflow-y-auto border border-neutral-200 rounded-xl divide-y divide-neutral-100 bg-neutral-50/50">
                  {posBillItems.length === 0 ? (
                    <p className="text-center text-xs text-neutral-400 py-4 font-bold">
                      ઉપરથી વસ્તુ પસંદ કરી બિલમાં ઉમેરો
                    </p>
                  ) : (
                    posBillItems.map((item, idx) => {
                      const isLooseItem = item.id.includes('-loose') || item.name.includes('(છૂટક)');
                      const boxPacking = item.product?.boxPackingQty || 10;
                      const catalogPrice = item.product
                        ? (isLooseItem
                            ? (typeof item.product.loosePrice === 'number' && item.product.loosePrice > 0
                                ? item.product.loosePrice
                                : Math.max(1, Math.round(item.product.price / boxPacking)))
                            : item.product.price)
                        : undefined;
                      const isRateChanged = typeof catalogPrice === 'number' && catalogPrice > 0 && item.price !== catalogPrice;
                      return (
                      <div key={item.id} className="p-2 flex items-center justify-between gap-1 text-xs">
                        <div className="min-w-0 flex-1">
                          <p className="font-black text-neutral-900 truncate">{item.name}</p>
                          <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                            <span className="text-[10px] font-bold text-neutral-500">₹</span>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={item.price === 0 ? '' : item.price}
                              onChange={e => handlePosUpdateItemPrice(idx, parseFloat(e.target.value) || 0)}
                              title="આ વસ્તુનો ભાવ બદલો (જથ્થાબંધ / ખાસ ભાવ)"
                              className={`w-14 text-[10px] font-black px-1 py-0.5 rounded border outline-none text-right ${
                                isRateChanged
                                  ? 'border-amber-500 bg-amber-50 text-amber-900'
                                  : 'border-neutral-300 bg-white text-neutral-800 focus:border-blue-600'
                              }`}
                            />
                            <span className="text-[10px] text-neutral-500">/ {item.unit}</span>
                            {isRateChanged && (
                              <span className="text-[9px] text-neutral-400 line-through font-bold">
                                ₹{catalogPrice}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Qty Stepper */}
                        <div className="flex items-center gap-1 bg-white rounded border border-neutral-300 p-0.5">
                          <button
                            type="button"
                            onClick={() => handlePosUpdateItemQty(idx, -1)}
                            className="w-4 h-4 bg-neutral-100 hover:bg-neutral-200 rounded text-[10px] font-black flex items-center justify-center cursor-pointer"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min="1"
                            value={item.qty}
                            onChange={e => handlePosSetItemQtyDirect(idx, parseInt(e.target.value, 10))}
                            title="જથ્થો સીધો ટાઈપ કરો (દા.ત. 50)"
                            className="w-10 text-[11px] font-black text-center text-neutral-900 bg-neutral-50 border border-neutral-200 rounded outline-none focus:border-orange-500"
                          />
                          <button
                            type="button"
                            onClick={() => handlePosUpdateItemQty(idx, 1)}
                            className="w-4 h-4 bg-orange-400 hover:bg-orange-500 text-black rounded text-[10px] font-black flex items-center justify-center cursor-pointer"
                          >
                            +
                          </button>
                        </div>

                        <span className="font-black text-orange-700 w-16 text-right">
                          ₹{Number(fmtFixed(safeNum(item.price) * safeNum(item.qty)))}
                        </span>

                        <button
                          type="button"
                          onClick={() => handlePosRemoveItem(idx)}
                          className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                          title="કાઢી નાખો"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 3. Customer Info, Payment Mode, Discount, & Print Button */}
              <div className="space-y-2 pt-1 border-t">
                <input
                  type="text"
                  placeholder="ગ્રાહકનું નામ (Customer Name)"
                  value={posCustomerName}
                  onChange={e => setPosCustomerName(e.target.value)}
                  className="w-full text-xs font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-700"
                />
                <div className="flex gap-1.5">
                  <input
                    type="tel"
                    placeholder="મોબાઇલ નંબર (Mobile No)"
                    value={posCustomerMobile}
                    onChange={e => setPosCustomerMobile(e.target.value)}
                    className="flex-1 min-w-0 text-xs font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-700"
                  />
                  {isAdminUnlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerHistoryInitialQuery(posCustomerMobile.trim() || posCustomerName.trim());
                        setShowCustomerHistoryModal(true);
                      }}
                      className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-amber-300 rounded-lg text-[11px] font-black shrink-0 cursor-pointer flex items-center gap-1"
                      title="આ ગ્રાહકના જૂના બિલ અને હિસાબ જુઓ"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>હિસ્ટ્રી</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(['Cash', 'UPI', 'બાકી (Credit)'] as const).map(mode => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPosPaymentMode(mode)}
                      className={`p-1.5 rounded-lg text-xs font-black border transition-all cursor-pointer ${
                        posPaymentMode === mode
                          ? 'bg-[#0B1E48] text-white border-blue-900'
                          : 'bg-neutral-50 text-neutral-700 border-neutral-300 hover:bg-neutral-100'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                {/* Discount / Less Paid Box (₹ or % + Reason Note) */}
                <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black text-amber-950">ડિસ્કાઉન્ટ / ઓછા લીધા:</span>
                    <div className="flex items-center gap-1">
                      <div className="flex rounded-lg overflow-hidden border border-amber-300 bg-white">
                        <button
                          type="button"
                          onClick={() => setPosDiscountType('rs')}
                          className={`px-2 py-1 text-[11px] font-black cursor-pointer ${
                            posDiscountType === 'rs' ? 'bg-amber-500 text-black' : 'text-neutral-600 hover:bg-neutral-100'
                          }`}
                        >
                          ₹
                        </button>
                        <button
                          type="button"
                          onClick={() => setPosDiscountType('pct')}
                          className={`px-2 py-1 text-[11px] font-black cursor-pointer ${
                            posDiscountType === 'pct' ? 'bg-amber-500 text-black' : 'text-neutral-600 hover:bg-neutral-100'
                          }`}
                        >
                          %
                        </button>
                      </div>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={posDiscount || ''}
                        onChange={e => setPosDiscount(Math.max(0, parseFloat(e.target.value) || 0))}
                        placeholder="0"
                        className="w-20 text-xs font-black p-1 border border-amber-300 bg-white rounded-lg text-right outline-none focus:border-amber-600"
                      />
                      {posDiscount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPosDiscount(0);
                            setPosDiscountNote('');
                          }}
                          className="text-red-500 hover:text-red-700 text-xs font-black px-1 cursor-pointer"
                          title="ડિસ્કાઉન્ટ હટાવો"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={posDiscountNote}
                    onChange={e => setPosDiscountNote(e.target.value)}
                    placeholder="કારણ: જથ્થાબંધ ભાવ / ગ્રાહકે ઓછા આપ્યા / રાઉન્ડ ઓફ"
                    className="w-full text-[11px] font-bold px-2 py-1 border border-amber-200 bg-white rounded-lg outline-none focus:border-amber-500"
                  />
                </div>

                {(() => {
                  const activeItemsForSummary = posBillItems.length > 0
                    ? posBillItems.map(i => ({
                        price: i.price,
                        qty: i.qty,
                        product: i.product,
                        isLoose: i.id.includes('-loose') || i.name.includes('(છૂટક)')
                      }))
                    : cart.map(c => ({ price: c.product.price, qty: c.quantity, product: c.product, isLoose: false }));
                  const billSub = Number(fmtFixed(activeItemsForSummary.reduce((s, i) => s + safeNum(i.price) * safeNum(i.qty), 0)));
                  const rawDisc = posDiscountType === 'pct'
                    ? (billSub * Math.max(0, safeNum(posDiscount))) / 100
                    : Math.max(0, safeNum(posDiscount));
                  const actualDisc = Number(fmtFixed(Math.min(billSub, rawDisc)));
                  const finalPayable = Math.max(0, Number(fmtFixed(billSub - actualDisc)));
                  const grossProf = activeItemsForSummary.reduce((s, i) => {
                    if (i.product && typeof i.product.costPrice === 'number' && i.product.costPrice > 0) {
                      const effectiveCost = getEffectiveCostPrice(i.product, i.isLoose);
                      return s + ((safeNum(i.price) - effectiveCost) * safeNum(i.qty));
                    }
                    return s + (safeNum(i.price) * safeNum(i.qty) * 0.1);
                  }, 0);
                  const netBillProfit = Number(fmtFixed(grossProf - actualDisc));
                  const rateSavings = activeItemsForSummary.reduce((s, i) => {
                    if (i.product && typeof i.product.price === 'number') {
                      const boxPacking = i.product.boxPackingQty || 10;
                      const expectedPrice = i.isLoose
                        ? (typeof i.product.loosePrice === 'number' && i.product.loosePrice > 0
                            ? i.product.loosePrice
                            : Math.max(1, Math.round(i.product.price / boxPacking)))
                        : i.product.price;
                      if (expectedPrice > i.price) {
                        return s + ((expectedPrice - i.price) * i.qty);
                      }
                    }
                    return s;
                  }, 0);

                  return (
                    <div className="border-t pt-2 space-y-1">
                      {(actualDisc > 0 || rateSavings > 0) && (
                        <div className="flex items-center justify-between text-[11px] font-bold text-neutral-600">
                          <span>કુલ રકમ:</span>
                          <span>₹{billSub}</span>
                        </div>
                      )}
                      {rateSavings > 0 && (
                        <div className="flex items-center justify-between text-[10px] font-bold text-amber-700">
                          <span>ભાવમાં ઓછા કર્યા:</span>
                          <span>-₹{Number(fmtFixed(rateSavings))}</span>
                        </div>
                      )}
                      {actualDisc > 0 && (
                        <div className="flex items-center justify-between text-[11px] font-black text-red-600">
                          <span>
                            ડિસ્કાઉન્ટ / ઓછા લીધા{posDiscountType === 'pct' && posDiscount > 0 ? ` (${posDiscount}%)` : ''}:
                          </span>
                          <span>-₹{actualDisc}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between font-black text-sm">
                        <span>ચૂકવવાપાત્ર:</span>
                        <span className="text-base text-orange-700">
                          ₹{finalPayable}/-
                        </span>
                      </div>
                      {activeItemsForSummary.length > 0 && (
                        <div className="flex items-center justify-between text-[10px] font-black pt-0.5">
                          <span className="text-neutral-500">આ બિલનો નફો:</span>
                          <span className={netBillProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                            {netBillProfit >= 0 ? `+₹${netBillProfit}` : `-₹${Math.abs(netBillProfit)}`}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <button
                  type="button"
                  onClick={handleGeneratePOSBill}
                  className="w-full bg-[#0B1E48] hover:bg-blue-900 text-white font-black py-2.5 rounded-xl text-xs shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-orange-400" />
                  <span>કાઉન્ટર બિલ પ્રિન્ટ કરો</span>
                </button>
              </div>
            </div>

            {/* ORDERS LOGS & MANAGEMENT TABLE */}
            <div className="lg:col-span-2 bg-white p-4 rounded-2xl border border-neutral-300 shadow-2xs space-y-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b pb-2">
                <div>
                  <h3 className="text-sm font-black text-neutral-900 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-blue-700" />
                    <span>ઓર્ડર અને બિલિંગ મેનેજમેન્ટ ({currentOrders.length})</span>
                  </h3>
                  <p className="text-[11px] text-neutral-500 font-bold">
                    નવા ઓનલાઇન ઓર્ડર્સ પ્રોસેસ કરો, સ્ટેટસ બદલો, બિલ એડિટ/ડિલીટ કરો
                  </p>
                </div>

                {/* Filter Tabs: Pending, Completed, Online, Counter, All */}
                <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-xl flex-wrap">
                  <button
                    type="button"
                    onClick={() => setAdminOrderFilter('pending')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all flex items-center gap-1 ${
                      adminOrderFilter === 'pending'
                        ? 'bg-orange-600 text-white shadow-xs animate-pulse'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    <span>🔔 પેન્ડિંગ / નવા</span>
                    <span className="bg-black text-amber-300 px-1.5 py-0.2 rounded-full text-[10px] font-black">
                      {(currentOrders || []).filter(o => o && o.orderStatus !== 'delivered' && o.orderStatus !== 'cancelled').length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminOrderFilter('completed')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all ${
                      adminOrderFilter === 'completed'
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    પૂર્ણ થયેલ ({(currentOrders || []).filter(o => o && (o.orderStatus === 'delivered' || o.orderStatus === 'cancelled')).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminOrderFilter('online')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all ${
                      adminOrderFilter === 'online'
                        ? 'bg-blue-700 text-white shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    🌐 ઓનલાઇન ({(currentOrders || []).filter(o => o && o.orderType === 'online').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminOrderFilter('counter')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all ${
                      adminOrderFilter === 'counter'
                        ? 'bg-neutral-900 text-white shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    🏪 કાઉન્ટર ({(currentOrders || []).filter(o => o && o.orderType !== 'online').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminOrderFilter('all')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all ${
                      adminOrderFilter === 'all'
                        ? 'bg-neutral-700 text-white shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    બધા ({(currentOrders || []).length})
                  </button>
                </div>
              </div>

              {/* ORDERS LIST */}
              <div className="max-h-96 overflow-y-auto divide-y divide-neutral-200 pr-1 space-y-2">
                {(currentOrders || [])
                  .filter(o => {
                    if (!o) return false;
                    const isCompleted = o.orderStatus === 'delivered' || o.orderStatus === 'cancelled';
                    if (adminOrderFilter === 'pending') return !isCompleted;
                    if (adminOrderFilter === 'completed') return isCompleted;
                    if (adminOrderFilter === 'online') return o.orderType === 'online';
                    if (adminOrderFilter === 'counter') return o.orderType !== 'online';
                    return true;
                  })
                  .map(o => {
                    const orderAttachedFiles = (o.attachedFiles && o.attachedFiles.length > 0)
                      ? o.attachedFiles
                      : o.items
                          .filter(it => it.fileDataUrl)
                          .map(it => ({
                            fileName: it.fileName || it.name.match(/\[ફાઇલ:\s*([^\]]+)\]/)?.[1] || 'customer-document',
                            fileDataUrl: it.fileDataUrl!,
                            itemName: it.name
                          }));

                    return (
                    <div
                      key={o.id}
                      className="p-3 bg-neutral-50/70 hover:bg-neutral-100/80 rounded-xl border border-neutral-200 transition-colors space-y-2"
                    >
                      {/* Top Row: Invoice + Name + Total + Badges */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black text-blue-900 bg-blue-100 px-2 py-0.5 rounded border border-blue-300">
                            #{o.invoiceNo}
                          </span>
                          <span className="text-xs font-black text-neutral-900">
                            {o.customerName}
                          </span>
                          <span className="text-[11px] text-neutral-500 font-bold">
                            📞 {o.mobile}
                          </span>
                          {o.orderType === 'online' ? (
                            <span className="bg-purple-100 text-purple-800 text-[10px] font-black px-2 py-0.5 rounded border border-purple-300 flex items-center gap-0.5">
                              🌐 ઓનલાઇન ઓર્ડર
                            </span>
                          ) : (
                            <span className="bg-neutral-200 text-neutral-700 text-[10px] font-black px-2 py-0.5 rounded">
                              🏪 કાઉન્ટર
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-orange-700">
                            ₹{o.total}
                          </span>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded ${
                              o.paymentStatus === 'Paid'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-red-100 text-red-700 border border-red-300'
                            }`}
                          >
                            {o.paymentMode} ({o.paymentStatus})
                          </span>
                        </div>
                      </div>

                      {/* Items & Address details */}
                      <div className="text-[11px] text-neutral-600 bg-white p-2 rounded-lg border border-neutral-200">
                        <p className="font-bold">
                          🛒 <strong className="text-neutral-800">આઇટમ્સ:</strong>{' '}
                          {o.items.map(it => `${it.name} (${it.qty} ${it.unit})`).join(', ')}
                        </p>
                        {o.address && (
                          <p className="font-bold text-neutral-500 mt-0.5">
                            📍 <strong>સરનામું:</strong> {o.address}
                          </p>
                        )}
                        {(Number(o.discount) > 0 || o.notes) && (
                          <div className="mt-1 pt-1 border-t border-neutral-100 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] font-black">
                            {Number(o.discount) > 0 && (
                              <span className="text-red-600">
                                🏷️ ડિસ્કાઉન્ટ / ઓછા લીધા: -₹{Number(o.discount)} (મૂળ ₹{Number(o.subtotal || (Number(o.total) + Number(o.discount)))})
                              </span>
                            )}
                            {o.notes && (
                              <span className="text-amber-800">
                                📝 નોંધ: {o.notes}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Download Uploaded Documents / Files for Admin */}
                      {orderAttachedFiles.length > 0 && (
                        <div className="bg-blue-50/90 p-2.5 rounded-lg border border-blue-300 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-blue-950 flex items-center gap-1.5">
                              <FileText className="w-4 h-4 text-blue-700" />
                              <span>📥 ગ્રાહકે અપલોડ કરેલ ફાઇલ / ડોક્યુમેન્ટ:</span>
                            </span>
                            <span className="text-[10px] font-black bg-blue-200 text-blue-900 px-2 py-0.5 rounded">
                              {orderAttachedFiles.length} ફાઇલ
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {orderAttachedFiles.map((f, fIdx) => (
                              <div
                                key={fIdx}
                                className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-blue-400 shadow-2xs"
                              >
                                <span className="text-xs font-black text-neutral-900 truncate max-w-[200px]" title={f.fileName}>
                                  📄 {f.fileName}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => downloadDocumentFile(f.fileDataUrl, f.fileName, f.id, { invoiceNo: o.invoiceNo, customerName: o.customerName, mobile: o.mobile })}
                                  className="bg-blue-700 hover:bg-blue-800 text-white text-xs font-black px-2.5 py-1 rounded-md flex items-center gap-1 cursor-pointer transition-transform active:scale-95 shadow-xs"
                                  title="આ ફાઇલ તમારા કમ્પ્યુટર/મોબાઇલમાં ડાઉનલોડ કરો"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>ડાઉનલોડ કરો</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenOrderFile(f, o)}
                                  className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black px-2 py-1 rounded-md flex items-center gap-1 cursor-pointer shadow-xs active:scale-95"
                                  title="આ ફાઇલ સ્ક્રીન પર જુઓ"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>જુઓ</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Bottom Controls: Live Status Changer + Screenshot View + Edit + Delete + Print */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {/* Live Delivery Status Selector */}
                        <div className="flex items-center gap-1.5">
                          <label className="text-[10px] font-black text-neutral-700">
                            સ્ટેટસ:
                          </label>
                          <select
                            value={o.orderStatus || 'placed'}
                            onChange={e =>
                              handleUpdateOrderStatus(o.id, e.target.value as OrderRecord['orderStatus'])
                            }
                            className={`text-xs font-black px-2 py-1 rounded-lg border outline-none cursor-pointer ${
                              (o.orderStatus || 'placed') === 'delivered'
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-400'
                                : (o.orderStatus || 'placed') === 'cancelled'
                                ? 'bg-red-100 text-red-900 border-red-400'
                                : 'bg-blue-100 text-blue-900 border-blue-400'
                            }`}
                          >
                            <option value="placed">📝 ઓર્ડર મળ્યો (Placed)</option>
                            <option value="confirmed">💳 પેમેન્ટ મંજૂર (Confirmed)</option>
                            <option value="packed">📦 પેક થઈ ગયું (Packed)</option>
                            <option value="out_for_delivery">🚚 રવાના થયો (Out for Delivery)</option>
                            <option value="delivered">✅ ડિલિવરી પૂર્ણ (Delivered)</option>
                            <option value="cancelled">❌ રદ (Cancelled)</option>
                          </select>

                          {o.statusUpdatedAt && (
                            <span className="text-[9px] text-neutral-400 font-bold hidden sm:inline">
                              ({o.statusUpdatedAt})
                            </span>
                          )}
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center gap-1.5 ml-auto">
                          {/* Quick Document Download Button */}
                          {orderAttachedFiles.length > 0 && (
                            <button
                              type="button"
                              onClick={() => downloadDocumentFile(orderAttachedFiles[0].fileDataUrl, orderAttachedFiles[0].fileName)}
                              className="bg-blue-700 hover:bg-blue-800 text-white px-2.5 py-1 rounded-lg border border-blue-900 text-xs font-black flex items-center gap-1 cursor-pointer shadow-xs"
                              title="ડોક્યુમેન્ટ / ફાઇલ ડાઉનલોડ કરો"
                            >
                              <Download className="w-3.5 h-3.5 text-white" />
                              <span>ડોક્યુમેન્ટ</span>
                            </button>
                          )}

                          {/* Payment Screenshot Viewer Button */}
                          {o.paymentScreenshot && (
                            <button
                              type="button"
                              onClick={() => setViewingScreenshot(o.paymentScreenshot!)}
                              className="bg-purple-100 hover:bg-purple-200 text-purple-900 px-2.5 py-1 rounded-lg border border-purple-300 text-xs font-black flex items-center gap-1 cursor-pointer"
                              title="UPI પેમેન્ટ સ્ક્રીનશોટ જુઓ"
                            >
                              <ImageIcon className="w-3.5 h-3.5 text-purple-700" />
                              <span>સ્ક્રીનશોટ</span>
                            </button>
                          )}

                          {/* Print Invoice Button */}
                          <button
                            type="button"
                            onClick={() => {
                              setActiveInvoiceOrder(o);
                              setIsSuccessModal(false);
                            }}
                            className="bg-neutral-100 hover:bg-neutral-200 text-neutral-800 px-2.5 py-1 rounded-lg border border-neutral-300 text-xs font-black flex items-center gap-1 cursor-pointer"
                            title="બિલ પ્રિન્ટ / જુઓ"
                          >
                            <Printer className="w-3.5 h-3.5 text-neutral-700" />
                            <span>પ્રિન્ટ</span>
                          </button>

                          {/* Edit Bill Button */}
                          <button
                            type="button"
                            onClick={() => setEditingOrder(o)}
                            className="bg-blue-50 hover:bg-blue-100 text-blue-800 px-2.5 py-1 rounded-lg border border-blue-300 text-xs font-black flex items-center gap-1 cursor-pointer"
                            title="બિલ એડિટ કરો"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-blue-700" />
                            <span>એડિટ</span>
                          </button>

                          {/* Delete Bill with Auto-Restock Button */}
                          <button
                            type="button"
                            onClick={() => handleDeleteOrder(o.id)}
                            className="bg-red-50 hover:bg-red-100 text-red-700 px-2.5 py-1 rounded-lg border border-red-300 text-xs font-black flex items-center gap-1 cursor-pointer"
                            title="બિલ ડિલીટ કરો (માલ સ્ટોકમાં જમા થશે)"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-600" />
                            <span>ડિલીટ</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {currentOrders.length === 0 && (
                  <p className="text-center py-6 text-xs text-neutral-500 font-bold">
                    કોઈ ઓર્ડર ઉપલબ્ધ નથી.
                  </p>
                )}
              </div>
            </div>

          </div>

          {/* INVENTORY MANAGEMENT TABLE WITH DIRECT STOCK INPUT */}
          <div className="bg-white p-4 rounded-2xl border border-neutral-300 shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-neutral-900 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-emerald-600" />
                  <span>ઇન્વેન્ટરી સ્ટોક મેનેજમેન્ટ ({currentPosItems.length} આઇટમ્સ)</span>
                </h3>
                <p className="text-[11px] text-neutral-500 font-bold">
                  હાજર સ્ટોક ખાનામાં સીધો નંબર (દા.ત. 100) લખીને તરત સ્ટોક અપડેટ કરો
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    forceCloudSyncAll();
                    showToast(`🔄 ફાયરબેઝ ક્લાઉડ સાથે સિંક ચાલુ છે... હાલ ${currentPosItems.length} આઇટમ્સ સુરક્ષિત છે!`);
                  }}
                  className="bg-purple-100 hover:bg-purple-200 text-purple-900 border border-purple-300 px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 shadow-2xs cursor-pointer transition-all"
                  title="Vercel અને ફાયરબેઝમાંથી તાજેતરની તમામ વસ્તુઓ તાત્કાલિક લોડ કરો"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-purple-700" />
                  <span>ક્લાઉડ સિંક ({currentPosItems.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddingNewItem(true)}
                  className="bg-[#0B1E48] hover:bg-blue-900 text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-orange-400" />
                  <span>નવી પ્રોડક્ટ ઉમેરો</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-neutral-100 text-neutral-700 border-b font-black">
                    <th className="p-2 text-center w-16" title="ગ્રાહકને દેખાડો (ચાલુ) / છુપાવો (બંધ)">દુકાને દેખાડો</th>
                    <th className="p-2 text-center w-28">ક્રમ (ઉપર/નીచే)</th>
                    <th className="p-2">પ્રોડક્ટ</th>
                    <th className="p-2">કેટેગરી</th>
                    <th className="p-2">વેચાણ ભાવ</th>
                    <th className="p-2 text-center">ડિસ્કાઉન્ટ %</th>
                    <th className="p-2">ખરીદ ભાવ</th>
                    <th className="p-2">હોલસેલ વિગત</th>
                    <th className="p-2 text-center">એકમ (Unit)</th>
                    <th className="p-2 text-center">હાજર સ્ટોક (ડાયરેક્ટ અપડેટ)</th>
                    <th className="p-2 text-right">એક્શન</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {currentPosItems
                    .slice()
                    .sort((a, b) => (a.orderIdx ?? 9999) - (b.orderIdx ?? 9999))
                    .map((item, posIndex, sortedArr) => (
                    <tr key={item.id} className="hover:bg-neutral-50 transition-colors">
                      <td className="p-2 text-center">
                        <input
                          type="checkbox"
                          checked={!item.isHidden}
                          onChange={e => {
                            const show = e.target.checked;
                            const updatedList = currentPosItems.map(p => p.id === item.id ? { ...p, isHidden: !show, updatedAt: Date.now() } : p);
                            persistProductChanges(updatedList);
                            showToast(show ? `✅ "${item.nameGu}" ગ્રાહકને દેખાશે.` : `👁️‍🗨️ "${item.nameGu}" ગ્રાહકથી છુપાવવામાં આવી.`);
                          }}
                          className="w-4 h-4 accent-emerald-600 cursor-pointer rounded"
                          title="ટીક કરો = ગ્રાહકને દેખાડો | અનટીક કરો = ગ્રાહકથી છુપાવો"
                        />
                      </td>
                      {/* ORDER / UP-DOWN BUTTONS */}
                      <td className="p-2 text-center">
                        <div className="flex items-center justify-center gap-1 bg-white/80 p-1 rounded-lg border border-neutral-200 shadow-2xs">
                          <button
                            type="button"
                            onClick={e => handleMoveItem(item.id, 'up', e)}
                            disabled={posIndex === 0}
                            className={`w-6 h-6 rounded-md font-black text-xs flex items-center justify-center transition-all ${
                              posIndex === 0
                                ? 'text-neutral-300 bg-neutral-100 cursor-not-allowed'
                                : 'text-blue-700 bg-blue-50 hover:bg-blue-600 hover:text-white border border-blue-200 cursor-pointer shadow-2xs active:scale-95'
                            }`}
                            title="આ વસ્તુને ૧ સ્થાન ઉપર ખસેડો"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>

                          <input
                            type="number"
                            min="1"
                            key={posIndex}
                            defaultValue={posIndex + 1}
                            onBlur={e => {
                              const val = parseInt(e.target.value, 10);
                              if (!isNaN(val)) handleSetItemOrder(item.id, val);
                            }}
                            onKeyDown={e => {
                              if (e.key === 'Enter') {
                                const val = parseInt((e.target as HTMLInputElement).value, 10);
                                if (!isNaN(val)) handleSetItemOrder(item.id, val);
                                (e.target as HTMLInputElement).blur();
                              }
                            }}
                            className="w-11 font-mono font-black text-xs text-center py-1 px-1 bg-white border border-blue-400 rounded-md focus:border-blue-600 outline-none shadow-2xs text-blue-950"
                            title="અહીં સીધો નંબર (દા.ત. 1, 2, 5) લખીને એન્ટર દબાવો જેથી વસ્તુ તરત તે ક્રમ પર ગોઠવાઈ જાય"
                          />

                          <button
                            type="button"
                            onClick={e => handleMoveItem(item.id, 'down', e)}
                            disabled={posIndex === sortedArr.length - 1}
                            className={`w-6 h-6 rounded-md font-black text-xs flex items-center justify-center transition-all ${
                              posIndex === sortedArr.length - 1
                                ? 'text-neutral-300 bg-neutral-100 cursor-not-allowed'
                                : 'text-blue-700 bg-blue-50 hover:bg-blue-600 hover:text-white border border-blue-200 cursor-pointer shadow-2xs active:scale-95'
                            }`}
                            title="આ વસ્તુને ૧ સ્થાન નીચે ખસેડો"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="p-2 font-black text-neutral-900 flex items-center gap-2">
                        {item.imageUrl && !item.imageUrl.includes('[IDB_STORED]') && item.imageUrl.length > 20 ? (
                          <img
                            src={item.imageUrl}
                            alt={item.nameGu}
                            className="w-8 h-8 rounded-lg object-contain bg-white border border-neutral-300 shrink-0"
                            onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                          />
                        ) : (
                          <span className="text-lg">{item.icon || '📦'}</span>
                        )}
                        <div>
                          <span>{item.nameGu}</span>
                          <span className="block text-[10px] text-neutral-400 font-bold">{item.nameEn}</span>
                          {item.isHidden && <span className="inline-block mt-0.5 px-1.5 py-0.5 bg-red-100 text-red-700 text-[9px] font-black rounded border border-red-200">Hidden</span>}
                        </div>
                      </td>
                      <td className="p-2 font-bold text-neutral-600">{item.category}</td>
                      <td className="p-2 font-black text-orange-700">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] font-bold text-neutral-400">₹</span>
                            <input
                              type="number"
                              value={item.price}
                              onChange={e => handlePriceOrDiscountUpdate(item.id, 'price', e.target.value)}
                              className="w-16 font-black text-xs py-0.5 border border-transparent hover:border-neutral-300 focus:border-blue-500 outline-none bg-transparent"
                            />
                          </div>
                          {item.mrp && <span className="block text-[10px] text-neutral-400 font-bold line-through">MRP ₹{item.mrp}</span>}
                        </div>
                      </td>
                      <td className="p-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <input
                            type="number"
                            value={item.discountPercent || ''}
                            onChange={e => handlePriceOrDiscountUpdate(item.id, 'discount', e.target.value)}
                            className="w-12 text-center font-black text-xs py-1 border border-neutral-300 rounded-md focus:border-blue-500 outline-none"
                            placeholder="0"
                          />
                          <span className="text-[10px] font-bold text-neutral-500">%</span>
                        </div>
                      </td>
                      <td className="p-2 font-bold text-neutral-600">
                        {showCostPrices ? (
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] font-bold text-neutral-400">₹</span>
                            <input
                              type="number"
                              value={item.costPrice}
                              onChange={e => {
                                const val = parseFloat(e.target.value);
                                const newCost = isNaN(val) ? 0 : val;
                                const updateCostFn = (prev: ProductItem[]) =>
                                  prev.map(p => (p.id === item.id ? { ...p, costPrice: newCost, updatedAt: Date.now() } : p));
                                getActivePosSetter()(updateCostFn);
                              }}
                              className="w-16 font-bold text-xs py-0.5 border border-transparent hover:border-neutral-300 focus:border-blue-500 outline-none bg-transparent"
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={handleToggleCostPrices}
                            className="flex items-center gap-1 text-neutral-400 hover:text-indigo-600 px-1 py-0.5 rounded hover:bg-indigo-50 cursor-pointer transition-colors"
                            title="ખરીદ ભાવ જોવા માટે ક્લિક કરી પાસવર્ડ દાખલ કરો"
                          >
                            <span className="text-[10px] font-bold">₹</span>
                            <span className="text-xs font-black tracking-widest">****</span>
                            <Lock className="w-3 h-3 text-neutral-400 shrink-0" />
                          </button>
                        )}
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={item.bulkPricing || ''}
                          onChange={e => {
                            const val = e.target.value;
                            getActivePosSetter()(prev => prev.map(p => p.id === item.id ? { ...p, bulkPricing: val || undefined, updatedAt: Date.now() } : p));
                          }}
                          placeholder="5 નંગ: ₹..."
                          className="w-24 font-bold text-[10px] py-1 border border-transparent hover:border-neutral-300 focus:border-blue-500 outline-none bg-transparent"
                        />
                      </td>
                      
                      {/* QUICK UNIT SELECTOR (નંગ / પેકેટ / સેટ / રીમ / બોક્સ / વગેરે) */}
                      <td className="p-2 text-center">
                        <select
                          value={item.unit || 'નંગ'}
                          onChange={e => handleQuickUnitChange(item.id, e.target.value)}
                          className="text-[11px] font-black px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 shadow-2xs cursor-pointer outline-none transition-colors"
                          title="આ વસ્તુનો એકમ બદલો (સેટ / પેકેટ / નંગ / રીમ / વગેરે)"
                        >
                          {STANDARD_PRODUCT_UNITS.map(u => (
                            <option key={u.id} value={u.id}>
                              {u.short}
                            </option>
                          ))}
                          {!STANDARD_PRODUCT_UNITS.some(u => u.id === (item.unit || 'નંગ')) && (
                            <option value={item.unit}>{item.unit}</option>
                          )}
                        </select>
                      </td>

                      {/* DIRECT STOCK NUMBER INPUT + QUICK +/- BUTTONS */}
                      <td className="p-2 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={e => modifyStock(item.id, -1, e)}
                            className="w-6 h-6 bg-neutral-200 hover:bg-neutral-300 rounded-md font-black text-xs cursor-pointer flex items-center justify-center"
                            title="1 ઘટાડો"
                          >
                            -
                          </button>
                          
                          <input
                            type="number"
                            key={item.stock}
                            defaultValue={item.stock}
                            onBlur={e => handleDirectStockUpdate(item.id, e.target.value)}
                            onKeyDown={e => {
                              if (e.key === 'Enter') {
                                handleDirectStockUpdate(item.id, (e.target as HTMLInputElement).value);
                                (e.target as HTMLInputElement).blur();
                              }
                            }}
                            className="w-16 text-center font-black text-xs py-1 px-1.5 border-2 border-neutral-300 rounded-md focus:border-orange-500 outline-none bg-white text-neutral-900"
                            title="અહીં સીધો સ્ટોક નંબર લખો (દા.ત. 100)"
                          />

                          <span className="text-[10px] font-black text-neutral-500 shrink-0">
                            {item.unit || 'નંગ'}
                          </span>

                          <button
                            type="button"
                            onClick={e => modifyStock(item.id, 1, e)}
                            className="w-6 h-6 bg-orange-500 hover:bg-orange-600 text-black rounded-md font-black text-xs cursor-pointer flex items-center justify-center"
                            title="1 વધારો"
                          >
                            +
                          </button>

                          {!item.isService && (
                            <button
                              type="button"
                              onClick={e => handleOpenStockBatch(item, e)}
                              className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md font-black text-[10px] cursor-pointer whitespace-nowrap shadow-2xs"
                              title="નવો સ્ટોક & સરેરાશ ખરીદ ભાવ ઉમેરો"
                            >
                              +બેચ
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="p-2 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEditItemRequest(item)}
                            className="text-blue-700 hover:text-blue-900 p-1 font-bold text-xs cursor-pointer"
                            title="એડિટ"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={e => handleDeleteItem(item.id, item.nameGu, e)}
                            className="text-red-600 hover:text-red-800 p-1 font-bold text-xs cursor-pointer"
                            title="ડિલીટ"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </main>
      ) : null}

      {/* ========================================================================= */}
      {/* 6. SIDE DRAWER CART & CHECKOUT MODAL */}
      {/* ========================================================================= */}
      <CartDrawer
        isOpen={isCartDrawerOpen}
        onClose={() => setIsCartDrawerOpen(false)}
        cart={cart}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
        onClearCart={() => setCart([])}
        storeSettings={activeStoreSettings}
        onConfirmOrder={handleCustomerConfirmOrder}
        isAdminUnlocked={isAdminUnlocked}
      />

      {/* ========================================================================= */}
      {/* 7. PRINTABLE INVOICE & ORDER SUCCESS MODAL */}
      {/* ========================================================================= */}
      {activeInvoiceOrder && (
        <InvoiceModal
          order={activeInvoiceOrder}
          storeSettings={activeStoreSettings}
          onClose={() => {
            setActiveInvoiceOrder(null);
            setIsSuccessModal(false);
          }}
          isSuccessView={isSuccessModal}
          isAdminUnlocked={isAdminUnlocked}
        />
      )}

      {/* ========================================================================= */}
      {/* 8. ADMIN STORE & BILL SETTINGS MODAL (Now unified in BillSettingsModal) */}
      {/* ========================================================================= */}
      {showSettingsModal && (
        <BillSettingsModal
          isOpen={showSettingsModal}
          onClose={() => setShowSettingsModal(false)}
          settings={storeSettings}
          onSave={updatedSettings => {
            updateStoreSettings(updatedSettings);
            showToast('✅ બિલ સેટિંગ્સ & કસ્ટમાઇઝેશન સાચવાઈ ગયું!');
          }}
          onUploadImage={handleImageFileUpload}
        />
      )}

      {/* ========================================================================= */}
      {/* 9. FAST NEW PRODUCT MODAL */}
      {/* ========================================================================= */}
      {isAddingNewItem && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-2xl p-5 max-w-md w-full border-2 border-black shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-black text-sm text-neutral-900 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-emerald-600" />
                <span>+ નવી પ્રોડક્ટ / સેવા ઉમેરો</span>
              </h3>
              <button onClick={() => setIsAddingNewItem(false)} className="text-neutral-400 hover:text-black">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddNewProduct} className="space-y-3 text-xs">
              <div>
                <label className="font-bold block mb-1">આઇટમ નામ (ગુજરાતી) *</label>
                <input
                  type="text"
                  placeholder="દા.ત. ક્લાસમેટ નોટબુક"
                  value={newProdName}
                  onChange={e => setNewProdName(e.target.value)}
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none"
                  required
                />
              </div>

              <div>
                <label className="font-bold block mb-1">English Name</label>
                <input
                  type="text"
                  placeholder="e.g. Classmate Notebook"
                  value={newProdEnName}
                  onChange={e => setNewProdEnName(e.target.value)}
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-bold block mb-1">વેચાણ ભાવ (₹) *</label>
                  <input
                    type="number"
                    value={newProdPrice}
                    onChange={e => {
                      const price = parseFloat(e.target.value);
                      setNewProdPrice(e.target.value);
                      const mrp = parseFloat(newProdMrp);
                      if (mrp > 0 && !isNaN(price)) {
                        setNewProdDiscount(Math.round(((mrp - price) / mrp) * 100).toString());
                      }
                    }}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">ડિસ્કાઉન્ટ %</label>
                  <input
                    type="number"
                    value={newProdDiscount}
                    onChange={e => {
                      const disc = parseFloat(e.target.value);
                      setNewProdDiscount(e.target.value);
                      const mrp = parseFloat(newProdMrp);
                      if (mrp > 0 && !isNaN(disc)) {
                        setNewProdPrice(Math.round(mrp * (1 - disc / 100)).toString());
                      }
                    }}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-500 bg-blue-50"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">ખરીદ ભાવ (₹)</label>
                  <input
                    type="number"
                    value={newProdCost}
                    onChange={e => setNewProdCost(e.target.value)}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-500 bg-orange-50"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1 text-neutral-600">છાપેલી કિંમત (MRP ₹)</label>
                  <input
                    type="number"
                    value={newProdMrp}
                    onChange={e => {
                      const mrp = parseFloat(e.target.value);
                      setNewProdMrp(e.target.value);
                      const disc = parseFloat(newProdDiscount);
                      if (!isNaN(mrp)) {
                        if (disc > 0) {
                          setNewProdPrice(Math.round(mrp * (1 - disc / 100)).toString());
                        } else {
                          const price = parseFloat(newProdPrice);
                          if (price > 0) {
                            setNewProdDiscount(Math.round(((mrp - price) / mrp) * 100).toString());
                          }
                        }
                      }
                    }}
                    placeholder="દા.ત. 100"
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">
                    સ્ટોક જથ્થો ({newProdUnit || 'નંગ'})
                  </label>
                  <input
                    type="number"
                    value={newProdStock}
                    onChange={e => setNewProdStock(e.target.value)}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1 text-neutral-800">📷 બારકોડ નંબર (Barcode / Scan ID)</label>
                <input
                  type="text"
                  placeholder="દા.ત. 8901030... અથવા ગનથી સ્કેન કરો"
                  value={newProdBarcode}
                  onChange={e => setNewProdBarcode(e.target.value)}
                  className="w-full font-mono font-bold p-2 border border-neutral-300 rounded-lg outline-none bg-neutral-50"
                />
              </div>

              <div>
                <label className="font-bold block mb-1 text-neutral-600">હોલસેલ ભાવ / ઓફર વિગત (Wholesale)</label>
                <input
                  type="text"
                  value={newProdBulkPricing}
                  onChange={e => setNewProdBulkPricing(e.target.value)}
                  placeholder='દા.ત. "5 નંગ: ₹200, 10 નંગ: ₹350"'
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none text-[11px]"
                />
              </div>

              {/* UNIT SELECTION - સેટ / પેકેટ / નંગ / રીમ / બોક્સ / વગેરે */}
              <div className="p-3 bg-amber-50/80 rounded-xl border-2 border-amber-300 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-black text-amber-950 flex items-center gap-1.5 text-xs">
                    <span>🏷️ વસ્તુનો એકમ (Unit) સેટ કરો *</span>
                  </label>
                  <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-400 text-black border border-amber-500 shadow-2xs">
                    પસંદ કરેલ: {newProdUnit || 'નંગ'}
                  </span>
                </div>

                <p className="text-[10px] text-amber-900 font-bold">
                  વસ્તુ મુજબ યોગ્ય એકમ પસંદ કરો (જેમ કે પેન સેટ હોય તો &apos;સેટ&apos;, નોટબુક પેકેટ હોય તો &apos;પેકેટ&apos;, છૂટક હોય તો &apos;નંગ&apos;):
                </p>

                {/* 1-Click Fast Buttons for All Common Units */}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 pt-0.5">
                  {STANDARD_PRODUCT_UNITS.map(u => {
                    const isSelected = (newProdUnit || 'નંગ') === u.id;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setNewProdUnit(u.id)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-black border transition-all cursor-pointer flex items-center justify-center gap-1 text-center ${
                          isSelected
                            ? 'bg-amber-500 text-black border-amber-600 shadow-xs ring-2 ring-amber-400 font-black scale-[1.02]'
                            : 'bg-white text-neutral-800 border-neutral-300 hover:bg-neutral-100 hover:border-neutral-400'
                        }`}
                      >
                        {isSelected && <span className="text-black font-black">✓</span>}
                        <span>{u.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Custom unit input fallback */}
                <div className="pt-1 flex items-center gap-2">
                  <span className="text-[10px] font-bold text-neutral-600 shrink-0">અન્ય એકમ લખો:</span>
                  <input
                    list="new-unit-list"
                    type="text"
                    value={newProdUnit}
                    onChange={e => setNewProdUnit(e.target.value)}
                    placeholder="દા.ત. સેટ, પેકેટ, નંગ, બોક્સ, રીમ"
                    className="flex-1 font-bold p-1.5 bg-white border border-amber-300 rounded-lg outline-none text-xs focus:ring-1 focus:ring-amber-500"
                  />
                  <datalist id="new-unit-list">
                    {STANDARD_PRODUCT_UNITS.map(u => (
                      <option key={u.id} value={u.id}>{u.label}</option>
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1">કેટેગરી</label>
                <input
                  list="category-list"
                  type="text"
                  value={newProdCategory}
                  onChange={e => setNewProdCategory(e.target.value)}
                  placeholder="નવી કેટેગરી લખો અથવા પસંદ કરો"
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none bg-white"
                />
                <datalist id="category-list">
                  {Array.from(new Set((currentPosItems || []).filter(p => p && p.category).map(p => p.category))).map(cat => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>

              {/* GST & HSN Tax Master Configuration */}
              <div className="p-2.5 bg-blue-50/80 rounded-xl border border-blue-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-black text-blue-950 flex items-center gap-1 text-xs">
                    <span>🏛️ GST દર & HSN કોડ (ઓટોમેટિક ટેક્સ)</span>
                  </label>
                  {(() => {
                    const detected = detectHsnAndGst(newProdName, newProdCategory);
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          setNewProdHsn(detected.hsnCode);
                          setNewProdGstRate(detected.gstRate);
                        }}
                        className="text-[10px] font-black text-blue-800 bg-blue-100 hover:bg-blue-200 px-2 py-0.5 rounded cursor-pointer border border-blue-300"
                        title="ઓટો-ડિટેક્ટ કરેલ HSN અને GST લાગુ કરો"
                      >
                        ⚡ ઓટો: {detected.hsnCode} ({detected.gstRate}%)
                      </button>
                    );
                  })()}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold block mb-0.5 text-neutral-700 text-[11px]">HSN / SAC કોડ</label>
                    <input
                      list="hsn-directory-list"
                      type="text"
                      value={newProdHsn}
                      onChange={e => setNewProdHsn(e.target.value)}
                      placeholder={detectHsnAndGst(newProdName, newProdCategory).hsnCode}
                      className="w-full font-bold p-1.5 border border-blue-300 rounded-lg outline-none bg-white text-xs"
                    />
                    <datalist id="hsn-directory-list">
                      {HSN_SAC_DIRECTORY.map(h => (
                        <option key={h.code} value={h.code}>
                          {h.code} - {h.nameGu} ({h.gstRate}%)
                        </option>
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="font-bold block mb-0.5 text-neutral-700 text-[11px]">GST દર (%)</label>
                    <div className="flex items-center gap-1">
                      {[0, 5, 12, 18, 28].map(rate => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setNewProdGstRate(rate)}
                          className={`flex-1 py-1 rounded text-[11px] font-black border cursor-pointer transition-all ${
                            newProdGstRate === rate
                              ? 'bg-blue-800 text-white border-blue-900 shadow-xs'
                              : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-100'
                          }`}
                        >
                          {rate}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              
              <div>
                <label className="font-bold block mb-1 text-neutral-600">હોલસેલ ભાવ / ઓફર વિગત</label>
                <input
                  type="text"
                  value={newProdBulkPricing}
                  onChange={e => setNewProdBulkPricing(e.target.value)}
                  placeholder='દા.ત. "5 નંગ: ₹200, 10 નંગ: ₹350"'
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none text-[11px]"
                />
              </div>

              <div>
                <label className="font-bold block mb-1 text-neutral-600">પ્રોડક્ટ ટેગ / બેજ (Badge / Tag)</label>
                <div className="flex flex-wrap gap-1 mb-1.5">
                  {['નવો સ્ટોક', 'બેસ્ટ સેલર', 'લો પ્રાઈસ', 'હોટ ડીલ'].map(b => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setNewProdBadge(newProdBadge === b ? '' : b)}
                      className={`px-2 py-0.5 rounded text-[11px] font-bold border transition-all cursor-pointer ${
                        newProdBadge === b
                          ? 'bg-orange-500 text-black border-orange-600 shadow-xs'
                          : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border-neutral-300'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                  {newProdBadge && (
                    <button
                      type="button"
                      onClick={() => setNewProdBadge('')}
                      className="px-2 py-0.5 rounded text-[11px] font-bold bg-red-100 text-red-700 border border-red-300"
                    >
                      ✕ હટાવો
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={newProdBadge}
                  onChange={e => setNewProdBadge(e.target.value)}
                  placeholder='અથવા કસ્ટમ ટેગ લખો (દા.ત. "સ્પેશિયલ ઓફર")'
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none text-xs bg-white"
                />
              </div>

              <div className="flex items-center gap-2 mt-2">
                <input 
                  type="checkbox" 
                  id="hideNewProduct" 
                  checked={newProdIsHidden}
                  onChange={e => setNewProdIsHidden(e.target.checked)}
                  className="w-4 h-4 accent-orange-600 cursor-pointer"
                />
                <label htmlFor="hideNewProduct" className="font-bold text-red-600 cursor-pointer">
                  આ પ્રોડક્ટ ગ્રાહકને ન બતાવો (Hide from Customer)
                </label>
              </div>

              <div>
                <label className="font-bold block mb-1">મુખ્ય ફોટો (Main Photo):</label>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={e => handleImageFileUpload(e, 'newProduct')}
                    className="w-full text-xs"
                  />
                  {newProdImage && (
                    <button
                      type="button"
                      onClick={() =>
                        setCropModalData({
                          isOpen: true,
                          imageSrc: newProdImage,
                          title: 'નવી પ્રોડક્ટ ફોટો ક્રોપ અને ઝૂમ કરો',
                          aspectPreset: 'square',
                          target: 'newProduct'
                        })
                      }
                      className="px-2.5 py-1 bg-neutral-800 text-white rounded text-[11px] font-bold whitespace-nowrap"
                    >
                      🔍 ફરી ક્રોપ કરો
                    </button>
                  )}
                </div>
                {newProdImage && (
                  <div className="mt-2 w-16 h-16 rounded-lg border border-neutral-300 overflow-hidden bg-slate-100">
                    <img src={newProdImage} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t">
                <button
                  type="button"
                  onClick={() => setIsAddingNewItem(false)}
                  className="px-3.5 py-2 border rounded-xl font-bold text-neutral-600"
                >
                  રદ કરો
                </button>
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl font-black shadow"
                >
                  ઉમેરો (Add Product)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 10. EDIT PRODUCT MODAL */}
      {/* ========================================================================= */}
      {editingItem && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-2xl p-5 max-w-md w-full border-2 border-black shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-black text-sm text-neutral-900 flex items-center gap-1.5">
                <Edit3 className="w-4 h-4 text-blue-700" />
                <span>આઇટમ એડિટ કરો: {editingItem.nameGu}</span>
              </h3>
              <button onClick={() => setEditingItem(null)} className="text-neutral-400 hover:text-black">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs max-h-[75vh] overflow-y-auto pr-1">
              <div>
                <label className="font-bold block mb-1 text-neutral-800">આઇટમ નામ (ગુજરાતી) *</label>
                <input
                  type="text"
                  value={editingItem.nameGu}
                  onChange={e => setEditingItem({ ...editingItem, nameGu: e.target.value })}
                  placeholder="દા.ત. સાયન્ટિફિક કેલ્ક્યુલેટર"
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 bg-white"
                />
              </div>

              <div>
                <label className="font-bold block mb-1 text-neutral-800">
                  અંગ્રેજી નામ (English Name - કાર્ડ પર દેખાશે) *
                </label>
                <input
                  type="text"
                  value={editingItem.nameEn || ''}
                  onChange={e => setEditingItem({ ...editingItem, nameEn: e.target.value })}
                  placeholder="દા.ત. Citizen / Casio 12 Digit Calculator"
                  className="w-full font-bold p-2 border border-blue-300 bg-blue-50/50 rounded-lg outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                />
                <span className="text-[10px] text-neutral-500 font-medium">આ નામ હવે તમે ઇચ્છો તે મુજબ બદલી શકો છો.</span>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-neutral-800">કેટેગરી પસંદ કરો અથવા લખો *</label>
                  <span className="text-[10px] text-blue-700 font-bold">વર્તમાન: {editingItem.category}</span>
                </div>

                {/* Quick Category Preset Buttons */}
                <div className="flex flex-wrap gap-1 mb-2">
                  {[
                    { id: 'stationery', label: '✏️ સ્ટેશનરી' },
                    { id: 'books', label: '📚 ચોપડા/બુક્સ' },
                    { id: 'service', label: '⚡ સેવા (Service)' },
                    { id: 'printing', label: '🖨️ ઝેરોક્ષ/પ્રિન્ટ' },
                    { id: 'office', label: '🏢 ઓફિસ' },
                    { id: 'bags', label: '🎒 બેગ/કંપાસ' },
                    { id: 'other', label: '📦 અન્ય' }
                  ].map(c => {
                    const isSelected = editingItem.category === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          const isService = c.id === 'service';
                          setEditingItem({
                            ...editingItem,
                            category: c.id as any,
                            isService,
                            stock: isService ? 'સેવા' : (typeof editingItem.stock === 'number' && editingItem.stock > 0 ? editingItem.stock : 10)
                          });
                        }}
                        className={`px-2 py-1 rounded-md text-[11px] font-bold border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-blue-700 text-white border-blue-800 shadow-xs'
                            : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border-neutral-300'
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>

                <input
                  list="edit-category-list"
                  type="text"
                  value={editingItem.category}
                  onChange={e => {
                    const val = e.target.value;
                    const isService = val === 'service';
                    setEditingItem({
                      ...editingItem,
                      category: val as any,
                      isService,
                      stock: isService ? 'સેવા' : (editingItem.stock === 'સેવા' ? 10 : editingItem.stock)
                    });
                  }}
                  placeholder="અથવા અહીં પોતાની કસ્ટમ કેટેગરી લખો..."
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none bg-white focus:border-blue-600"
                />
                <datalist id="edit-category-list">
                  {Array.from(new Set((currentPosItems || []).filter(p => p && p.category).map(p => p.category))).map(cat => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="font-bold block mb-1 text-neutral-800">📷 બારકોડ નંબર (Barcode / Scan ID)</label>
                <input
                  type="text"
                  value={editingItem.barcode || ''}
                  onChange={e => setEditingItem({ ...editingItem, barcode: e.target.value })}
                  placeholder="દા.ત. 8901030... અથવા ગનથી સ્કેન કરો"
                  className="w-full font-mono font-bold p-2 border border-neutral-300 rounded-lg outline-none bg-neutral-50 text-xs"
                />
              </div>

              {/* GST & HSN Tax Master Configuration */}
              <div className="p-2.5 bg-blue-50/80 rounded-xl border border-blue-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-black text-blue-950 flex items-center gap-1 text-xs">
                    <span>🏛️ GST દર & HSN કોડ (ઓટોમેટિક ટેક્સ)</span>
                  </label>
                  {(() => {
                    const detected = detectHsnAndGst(editingItem.nameGu || '', editingItem.category as string);
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem({
                            ...editingItem,
                            hsnCode: detected.hsnCode,
                            gstRate: detected.gstRate
                          });
                        }}
                        className="text-[10px] font-black text-blue-800 bg-blue-100 hover:bg-blue-200 px-2 py-0.5 rounded cursor-pointer border border-blue-300"
                        title="ઓટો-ડિટેક્ટ કરેલ HSN અને GST લાગુ કરો"
                      >
                        ⚡ ઓટો: {detected.hsnCode} ({detected.gstRate}%)
                      </button>
                    );
                  })()}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold block mb-0.5 text-neutral-700 text-[11px]">HSN / SAC કોડ</label>
                    <input
                      list="edit-hsn-directory-list"
                      type="text"
                      value={editingItem.hsnCode || ''}
                      onChange={e => setEditingItem({ ...editingItem, hsnCode: e.target.value })}
                      placeholder={detectHsnAndGst(editingItem.nameGu || '', editingItem.category as string).hsnCode}
                      className="w-full font-bold p-1.5 border border-blue-300 rounded-lg outline-none bg-white text-xs"
                    />
                    <datalist id="edit-hsn-directory-list">
                      {HSN_SAC_DIRECTORY.map(h => (
                        <option key={h.code} value={h.code}>
                          {h.code} - {h.nameGu} ({h.gstRate}%)
                        </option>
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="font-bold block mb-0.5 text-neutral-700 text-[11px]">GST દર (%)</label>
                    <div className="flex items-center gap-1">
                      {[0, 5, 12, 18, 28].map(rate => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setEditingItem({ ...editingItem, gstRate: rate })}
                          className={`flex-1 py-1 rounded text-[11px] font-black border cursor-pointer transition-all ${
                            (editingItem.gstRate !== undefined ? editingItem.gstRate : 18) === rate
                              ? 'bg-blue-800 text-white border-blue-900 shadow-xs'
                              : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-100'
                          }`}
                        >
                          {rate}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-bold block mb-1">વેચાણ ભાવ (₹)</label>
                  <input
                    type="number"
                    value={editingItem.price}
                    onChange={e => {
                      const price = Number(e.target.value) || 0;
                      const mrp = editingItem.mrp || 0;
                      const discount = mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : (editingItem.discountPercent || 0);
                      setEditingItem({ ...editingItem, price, discountPercent: discount });
                    }}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">ડિસ્કાઉન્ટ %</label>
                  <input
                    type="number"
                    value={editingItem.discountPercent || ''}
                    onChange={e => {
                      const disc = Number(e.target.value) || 0;
                      const mrp = editingItem.mrp || 0;
                      const price = mrp > 0 ? Math.round(mrp * (1 - disc / 100)) : editingItem.price;
                      setEditingItem({ ...editingItem, discountPercent: disc, price });
                    }}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-500 bg-blue-50"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">ખરીદ કિંમત (₹)</label>
                  <input
                    type="number"
                    value={editingItem.costPrice}
                    onChange={e => setEditingItem({ ...editingItem, costPrice: Number(e.target.value) || 0 })}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-500 bg-orange-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1 text-neutral-600">છાપેલી કિંમત (MRP ₹)</label>
                  <input
                    type="number"
                    value={editingItem.mrp || ''}
                    onChange={e => setEditingItem({ ...editingItem, mrp: e.target.value ? Number(e.target.value) : undefined })}
                    placeholder="દા.ત. 100"
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">
                    {editingItem.category === 'service' || editingItem.isService ? 'સેવા પ્રકાર (Service)' : `હાજર સ્ટોક જથ્થો (${editingItem.unit || 'નંગ'})`}
                  </label>
                  {editingItem.category === 'service' || editingItem.isService ? (
                    <div className="p-2 border border-blue-200 bg-blue-50 text-blue-800 rounded-lg font-black text-xs flex items-center gap-1">
                      <span>⚡ સેવા (અનલિમિટેડ સ્ટોક)</span>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          value={typeof editingItem.stock === 'number' ? editingItem.stock : (Number(editingItem.stock) || 0)}
                          onChange={e => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setEditingItem({ ...editingItem, stock: val });
                          }}
                          className={`w-full font-mono font-bold p-2 border rounded-lg outline-none ${
                            Number(editingItem.stock) <= 0
                              ? 'border-red-500 bg-red-50 text-red-700 ring-1 ring-red-400'
                              : 'border-neutral-300 focus:border-blue-600'
                          }`}
                        />
                        <span className="font-bold text-neutral-600 text-xs shrink-0">{editingItem.unit || 'નંગ'}</span>
                      </div>
                      <div className="flex items-center gap-1 mt-1">
                        <button
                          type="button"
                          onClick={() => setEditingItem({ ...editingItem, stock: 10 })}
                          className="px-1.5 py-0.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded text-[10px] font-bold border border-neutral-300 cursor-pointer"
                        >
                          10
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingItem({ ...editingItem, stock: 25 })}
                          className="px-1.5 py-0.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded text-[10px] font-bold border border-neutral-300 cursor-pointer"
                        >
                          25
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingItem({ ...editingItem, stock: 50 })}
                          className="px-1.5 py-0.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded text-[10px] font-bold border border-neutral-300 cursor-pointer"
                        >
                          50
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingItem({ ...editingItem, stock: 0 })}
                          className="px-1.5 py-0.5 bg-red-100 hover:bg-red-200 text-red-800 rounded text-[10px] font-bold border border-red-300 cursor-pointer"
                        >
                          ખલાસ (0)
                        </button>
                      </div>
                      {Number(editingItem.stock) <= 0 && (
                        <p className="text-[10px] text-red-600 font-bold mt-1">
                          ⚠️ સ્ટોક ૦ છે જેથી કાર્ડ પર &quot;❌ ખલાસ&quot; દેખાય છે. સ્ટોક ઉમેરવા ઉપર 10 કે 25 બટન દબાવો.
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const target = currentPosItems.find(p => p.id === editingItem.id) || editingItem;
                          setEditingItem(null);
                          setStockBatchProduct(target);
                        }}
                        className="mt-2 w-full py-1.5 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-black shadow-2xs cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <span>📦 અલગ ભાવે નવો સ્ટોક આવ્યો છે? (+ નવો બેચ &amp; સરેરાશ ભાવ)</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* UNIT SELECTION - સેટ / પેકેટ / નંગ / રીમ / બોક્સ / વગેરે */}
              <div className="p-3 bg-amber-50/80 rounded-xl border-2 border-amber-300 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-black text-amber-950 flex items-center gap-1.5 text-xs">
                    <span>🏷️ વસ્તુનો એકમ (Unit) બદલો: સેટ / પેકેટ / નંગ *</span>
                  </label>
                  <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-400 text-black border border-amber-500 shadow-2xs">
                    હાલનો એકમ: {editingItem.unit || 'નંગ'}
                  </span>
                </div>

                <p className="text-[10px] text-amber-900 font-bold">
                  જો આ આઇટમમાં નંગ/પેકેટનો લોચો હોય, તો નીચેથી સાચો એકમ (સેટ, પેકેટ, નંગ વગેરે) સિલેક્ટ કરો:
                </p>

                {/* 1-Click Fast Buttons for All Common Units */}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 pt-0.5">
                  {STANDARD_PRODUCT_UNITS.map(u => {
                    const isSelected = (editingItem.unit || 'નંગ') === u.id;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setEditingItem({ ...editingItem, unit: u.id })}
                        className={`py-1.5 px-2 rounded-lg text-xs font-black border transition-all cursor-pointer flex items-center justify-center gap-1 text-center ${
                          isSelected
                            ? 'bg-amber-500 text-black border-amber-600 shadow-xs ring-2 ring-amber-400 font-black scale-[1.02]'
                            : 'bg-white text-neutral-800 border-neutral-300 hover:bg-neutral-100 hover:border-neutral-400'
                        }`}
                      >
                        {isSelected && <span className="text-black font-black">✓</span>}
                        <span>{u.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Custom unit input fallback */}
                <div className="pt-1 flex items-center gap-2">
                  <span className="text-[10px] font-bold text-neutral-600 shrink-0">અન્ય એકમ લખો:</span>
                  <input
                    list="edit-unit-list"
                    type="text"
                    value={editingItem.unit || ''}
                    onChange={e => setEditingItem({ ...editingItem, unit: e.target.value })}
                    placeholder="દા.ત. સેટ, પેકેટ, નંગ, બોક્સ, રીમ"
                    className="flex-1 font-bold p-1.5 bg-white border border-amber-300 rounded-lg outline-none text-xs focus:ring-1 focus:ring-amber-500"
                  />
                  <datalist id="edit-unit-list">
                    {STANDARD_PRODUCT_UNITS.map(u => (
                      <option key={u.id} value={u.id}>{u.label}</option>
                    ))}
                  </datalist>
                </div>
              </div>
              
              {/* ITEM CODE / CRUM NUMBER */}
              <div className="grid grid-cols-2 gap-2 p-2.5 bg-blue-50/70 border border-blue-200 rounded-xl">
                <div>
                  <label className="font-black text-blue-950 text-xs block mb-1">
                    🏷️ વસ્તુ કોડ / ક્રમ નંબર (Item Code / Serial #)
                  </label>
                  <input
                    type="text"
                    value={editingItem.itemCode || ''}
                    onChange={e => setEditingItem({ ...editingItem, itemCode: e.target.value })}
                    placeholder={`દા.ત. #${productCodeMap.get(editingItem.id) || '042'}`}
                    className="w-full font-mono font-bold p-1.5 border border-blue-300 rounded-lg outline-none text-xs bg-white text-blue-950"
                  />
                  <p className="text-[10px] text-blue-700 font-bold mt-0.5">
                    ડિફોલ્ટ ક્રમ: #{productCodeMap.get(editingItem.id)}
                  </p>
                </div>
                <div>
                  <label className="font-bold text-neutral-700 text-xs block mb-1">
                    બારકોડ (Barcode Gun)
                  </label>
                  <input
                    type="text"
                    value={editingItem.barcode || ''}
                    onChange={e => setEditingItem({ ...editingItem, barcode: e.target.value })}
                    placeholder="દા.ત. 890123456789"
                    className="w-full font-mono font-bold p-1.5 border border-neutral-300 rounded-lg outline-none text-xs bg-white"
                  />
                </div>
              </div>

              {/* BOX PACKING & LOOSE SELLING OPTION (બોક્સમાંથી છૂટક વેચાણ સેટિંગ્સ) */}
              <div className="p-3 bg-emerald-50/80 rounded-xl border-2 border-emerald-300 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="font-black text-emerald-950 flex items-center gap-1.5 text-xs">
                    <span>📦 બોક્સ અને છૂટક વેચાણ (Box vs Loose Selling)</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer text-xs font-black text-emerald-900 bg-white px-2 py-0.5 rounded-lg border border-emerald-300 shadow-2xs">
                    <input
                      type="checkbox"
                      checked={Boolean(editingItem.hasBoxOption || editingItem.boxPackingQty)}
                      onChange={e => setEditingItem({ ...editingItem, hasBoxOption: e.target.checked })}
                      className="w-3.5 h-3.5 accent-emerald-600 cursor-pointer"
                    />
                    <span>છૂટક વેચાણ સક્રિય કરો</span>
                  </label>
                </div>

                <p className="text-[10.5px] text-emerald-900 font-bold">
                  જો આ આઇટમ પેકેટ/બોક્સમાં આવે છે અને દુકાને ૧-૧ નંગ છૂટક પણ વેચવી હોય (દા.ત. પેન, પેન્સિલ, રબર, ચોક):
                </p>

                {(editingItem.hasBoxOption || editingItem.boxPackingQty) && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-emerald-200">
                    <div>
                      <label className="text-[10px] font-black text-emerald-950 block mb-0.5">
                        ૧ બોક્સમાં કેટલા નંગ?
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={editingItem.boxPackingQty || ''}
                        onChange={e => setEditingItem({ ...editingItem, boxPackingQty: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                        placeholder="દા.ત. 10"
                        className="w-full font-mono font-bold p-1.5 bg-white border border-emerald-300 rounded-lg outline-none text-xs text-center"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-emerald-950 block mb-0.5">
                        છૂટક ૧ નંગ વેચાણ ભાવ (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={editingItem.loosePrice || ''}
                        onChange={e => setEditingItem({ ...editingItem, loosePrice: Math.max(0, parseFloat(e.target.value) || 0) })}
                        placeholder={`દા.ત. ₹${Math.round(editingItem.price / (editingItem.boxPackingQty || 10))}`}
                        className="w-full font-mono font-bold p-1.5 bg-white border border-emerald-300 rounded-lg outline-none text-xs text-right"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-neutral-600 block mb-0.5">
                        છૂટક ૧ નંગ ખરીદ ભાવ (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={editingItem.looseCostPrice || ''}
                        onChange={e => setEditingItem({ ...editingItem, looseCostPrice: Math.max(0, parseFloat(e.target.value) || 0) })}
                        placeholder="ઓપ્શનલ"
                        className="w-full font-mono font-bold p-1.5 bg-white border border-neutral-300 rounded-lg outline-none text-xs text-right"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-emerald-950 block mb-0.5">
                        છૂટક એકમનું નામ
                      </label>
                      <input
                        type="text"
                        value={editingItem.looseUnit || ''}
                        onChange={e => setEditingItem({ ...editingItem, looseUnit: e.target.value })}
                        placeholder="દા.ત. નંગ"
                        className="w-full font-bold p-1.5 bg-white border border-emerald-300 rounded-lg outline-none text-xs text-center"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="font-bold block mb-1 text-neutral-600">હોલસેલ ભાવ / ઓફર વિગત</label>
                <input
                  type="text"
                  value={editingItem.bulkPricing || ''}
                  onChange={e => setEditingItem({ ...editingItem, bulkPricing: e.target.value })}
                  placeholder='દા.ત. "5 નંગ: ₹200, 10 નંગ: ₹350"'
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none text-[11px]"
                />
              </div>

              <div>
                <label className="font-bold block mb-1 text-neutral-600">પ્રોડક્ટ ટેગ / બેજ (Badge / Tag)</label>
                <div className="flex flex-wrap gap-1 mb-1.5">
                  {['નવો સ્ટોક', 'બેસ્ટ સેલર', 'લો પ્રાઈસ', 'હોટ ડીલ'].map(b => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setEditingItem({ ...editingItem, badge: editingItem.badge === b ? undefined : b })}
                      className={`px-2 py-0.5 rounded text-[11px] font-bold border transition-all cursor-pointer ${
                        editingItem.badge === b
                          ? 'bg-orange-500 text-black border-orange-600 shadow-xs'
                          : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border-neutral-300'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                  {editingItem.badge && (
                    <button
                      type="button"
                      onClick={() => setEditingItem({ ...editingItem, badge: undefined })}
                      className="px-2 py-0.5 rounded text-[11px] font-bold bg-red-100 text-red-700 border border-red-300"
                    >
                      ✕ હટાવો
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={editingItem.badge || ''}
                  onChange={e => setEditingItem({ ...editingItem, badge: e.target.value || undefined })}
                  placeholder='અથવા કસ્ટમ ટેગ લખો (દા.ત. "સ્પેશિયલ ઓફર")'
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none text-xs bg-white"
                />
              </div>
              
              <div className="flex items-center gap-2 mt-2">
                <input 
                  type="checkbox" 
                  id="hideProduct" 
                  checked={editingItem.isHidden || false}
                  onChange={e => setEditingItem({ ...editingItem, isHidden: e.target.checked })}
                  className="w-4 h-4 accent-orange-600 cursor-pointer"
                />
                <label htmlFor="hideProduct" className="font-bold text-red-600 cursor-pointer">
                  આ પ્રોડક્ટ ગ્રાહકને ન બતાવો (Hide from Customer)
                </label>
              </div>

              <div>
                <label className="font-bold block mb-1">મુખ્ય ફોટો (Main Photo):</label>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={e => handleImageFileUpload(e, 'editingProduct')}
                    className="w-full text-xs"
                  />
                  {editingItem.imageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setCropModalData({
                          isOpen: true,
                          imageSrc: editingItem.imageUrl || '',
                          title: `"${editingItem.nameGu}" ફોટો ક્રોપ અને ઝૂમ કરો`,
                          aspectPreset: 'square',
                          target: 'editingProduct'
                        })
                      }
                      className="px-2.5 py-1 bg-neutral-800 text-white rounded text-[11px] font-bold whitespace-nowrap"
                    >
                      🔍 ફરી ક્રોપ કરો
                    </button>
                  )}
                </div>
                {editingItem.imageUrl && (
                  <div className="mt-2 w-16 h-16 rounded-lg border border-neutral-300 overflow-hidden bg-slate-100">
                    <img src={editingItem.imageUrl} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <div>
                <label className="font-bold block mb-1 text-neutral-600">વધારાના ફોટા (Product Gallery):</label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={async (e) => {
                    const files = e.target.files;
                    if (!files || files.length === 0) return;
                    const urls: string[] = [];
                    for (let i = 0; i < files.length; i++) {
                      try {
                        const reader = new FileReader();
                        const base64 = await new Promise<string>((resolve) => {
                          reader.onload = (ev) => resolve(ev.target?.result as string);
                          reader.readAsDataURL(files[i]);
                        });
                        urls.push(base64);
                      } catch (err) { }
                    }
                    setEditingItem({
                      ...editingItem,
                      galleryImages: [...(editingItem.galleryImages || []), ...urls]
                    });
                  }}
                  className="w-full font-bold p-1 border border-neutral-300 rounded-lg text-xs"
                />
                {(editingItem.galleryImages && editingItem.galleryImages.length > 0) && (
                  <div className="mt-2 flex gap-2 overflow-x-auto no-scrollbar">
                    {editingItem.galleryImages.map((img, idx) => (
                      <div key={idx} className="relative w-12 h-12 rounded-lg border overflow-hidden shrink-0 group">
                        <img src={img} alt={`Gallery ${idx}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setEditingItem({
                            ...editingItem,
                            galleryImages: editingItem.galleryImages?.filter((_, i) => i !== idx)
                          })}
                          className="absolute inset-0 bg-black/50 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-all"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-3.5 py-2 border rounded-xl font-bold text-neutral-600"
                >
                  રદ કરો
                </button>
                <button
                  type="button"
                  onClick={handleSaveItemEdit}
                  className="bg-blue-800 hover:bg-blue-900 text-white px-5 py-2 rounded-xl font-black shadow"
                >
                  સેવ કરો (Save Changes)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 11. BANNER TEXT EDIT MODAL */}
      {/* ========================================================================= */}
      {showBannerEditModal && (
        <div
          className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-3"
          onClick={() => setShowBannerEditModal(false)}
        >
          <div
            className="bg-white rounded-2xl p-5 max-w-md w-full border-2 border-black shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-black text-sm text-neutral-900">🖼️ બેનર ટેક્સ્ટ એડિટ કરો</h3>
              <button
                type="button"
                onClick={() => setShowBannerEditModal(false)}
                className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-red-100 text-neutral-700 hover:text-red-700 flex items-center justify-center cursor-pointer"
                title="બંધ કરો"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">મુખ્ય હેડિંગ (Title):</label>
              <input
                type="text"
                value={storeSettings.bannerTitle}
                onChange={e => setStoreSettings({ ...storeSettings, bannerTitle: e.target.value })}
                className="w-full text-xs font-bold p-2 border border-neutral-300 rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">વિગત (Subtitle):</label>
              <textarea
                rows={2}
                value={storeSettings.bannerSubtitle}
                onChange={e => setStoreSettings({ ...storeSettings, bannerSubtitle: e.target.value })}
                className="w-full text-xs font-bold p-2 border border-neutral-300 rounded-lg resize-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBannerEditModal(false)}
                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-neutral-100 hover:bg-neutral-200 text-neutral-700 cursor-pointer"
              >
                બંધ કરો
              </button>
              <button
                type="button"
                onClick={() => setShowBannerEditModal(false)}
                className="bg-[#0B1E48] text-white px-4 py-1.5 rounded-lg text-xs font-black cursor-pointer"
              >
                સાચવો
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 12. IMAGE CROPPER & ZOOM MODAL (For Product Photos, Logos, Banner & QR) */}
      {/* ========================================================================= */}
      {cropModalData.isOpen && (
        <ImageCropModal
          imageSrc={cropModalData.imageSrc}
          title={cropModalData.title}
          aspectPreset={cropModalData.aspectPreset}
          onClose={() => setCropModalData(prev => ({ ...prev, isOpen: false }))}
          onCropComplete={handleCropComplete}
        />
      )}

      {/* ========================================================================= */}
      {/* 13. SECURE ADMIN PASSWORD CHANGE MODAL (Requires 8140430395 Verification) */}
      {/* ========================================================================= */}
      {showChangePasswordModal && (
        <ChangePasswordModal
          currentStoredPassword={storeSettings.adminPassword}
          ownerSecretNumber="8140430395"
          secondaryPasswords={storeSettings.secondaryPasswords || []}
          onPasswordChanged={newPass => {
            setStoreSettings(prev => ({ ...prev, adminPassword: newPass }));
            showToast('✅ એડમિન પાસવર્ડ સફળતાપૂર્વક બદલાઈ ગયો!');
          }}
          onUpdateSecondaryPasswords={passwords => {
            setStoreSettings(prev => ({ ...prev, secondaryPasswords: passwords }));
            showToast('✅ સેકન્ડરી પાસવર્ડ્સ લિસ્ટ અપડેટ થઈ ગયું!');
          }}
          onClose={() => setShowChangePasswordModal(false)}
        />
      )}

      {/* ========================================================================= */}
      {/* 14. CUSTOMER LIVE ORDER TRACKING MODAL */}
      {/* ========================================================================= */}
      {showTrackingModal && (
        <OrderTrackingModal
          isOpen={showTrackingModal}
          onClose={() => setShowTrackingModal(false)}
          orders={currentOrders}
          onViewInvoice={order => {
            setActiveInvoiceOrder(order);
            setIsSuccessModal(false);
          }}
          storeSettings={activeStoreSettings}
        />
      )}

      {/* ========================================================================= */}
      {/* 15. TRASH / RECYCLE BIN MODAL */}
      {/* ========================================================================= */}
      {showTrashModal && (
        <TrashModal
          isOpen={showTrashModal}
          onClose={() => setShowTrashModal(false)}
          trashList={currentTrashList}
          onRestore={handleRestoreTrashRecord}
          onPermanentDelete={handlePermanentDeleteTrash}
          onEmptyTrash={handleEmptyAllTrash}
        />
      )}


      {/* ========================================================================= */}
      {/* 17. PAYMENT SCREENSHOT FULLSCREEN VIEWER MODAL */}
      {/* ========================================================================= */}
      {viewingScreenshot && (
        <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-3 animate-fade-in no-print">
          <div className="bg-white rounded-2xl max-w-lg w-full p-4 border-2 border-neutral-800 shadow-2xl space-y-3 relative">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-black text-neutral-900 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-purple-700" />
                <span>UPI પેમેન્ટ સ્ક્રીનશોટ વેરિફિકેશન</span>
              </h3>
              <button
                type="button"
                onClick={() => setViewingScreenshot(null)}
                className="w-7 h-7 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-auto rounded-xl border border-neutral-300 bg-neutral-900 flex items-center justify-center p-2">
              <img
                src={viewingScreenshot}
                alt="Payment Screenshot"
                className="max-h-[65vh] w-auto object-contain rounded-lg shadow"
              />
            </div>

            <div className="flex justify-between items-center gap-2 pt-1 border-t">
              <span className="text-[11px] text-neutral-500 font-bold">
                પેમેન્ટ ચેક કરી ઓર્ડર કન્ફર્મ કરો
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setViewingScreenshot(null)}
                  className="px-4 py-2 bg-neutral-900 hover:bg-black text-white text-xs font-black rounded-xl cursor-pointer"
                >
                  બંધ કરો (Close)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 16. EDIT BILL / ORDER MODAL */}
      {/* ========================================================================= */}
      {editingOrder && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-3 animate-fade-in no-print">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border-2 border-neutral-800 shadow-2xl space-y-3 relative">
            <div className="flex items-center justify-between border-b pb-2">
              <div>
                <h3 className="text-sm font-black text-neutral-900 flex items-center gap-1.5">
                  <Edit3 className="w-4 h-4 text-blue-700" />
                  <span>બિલ એડિટ કરો #{editingOrder.invoiceNo}</span>
                </h3>
                <p className="text-[11px] text-neutral-500 font-bold">{editingOrder.date}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="w-7 h-7 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs font-bold">
              <div className="grid grid-cols-2 gap-2 bg-blue-50/60 p-2.5 rounded-xl border border-blue-200">
                <div>
                  <label className="block text-blue-950 mb-1 flex items-center gap-1">
                    <span>🧾 બિલ નંબર (Invoice No):</span>
                  </label>
                  <input
                    type="text"
                    value={editingOrder.invoiceNo}
                    onChange={e =>
                      setEditingOrder({ ...editingOrder, invoiceNo: e.target.value.trim() })
                    }
                    className="w-full p-2 border border-blue-400 bg-white rounded-lg font-mono font-black text-blue-900 outline-none focus:border-blue-700"
                    placeholder="દા.ત. prisha000001"
                  />
                  <span className="text-[9px] text-blue-700 font-medium">બિલ નંબર બદલી શકાય છે</span>
                </div>

                <div>
                  <label className="block text-blue-950 mb-1 flex items-center gap-1">
                    <span>📅 તારીખ & સમય (Date):</span>
                  </label>
                  <input
                    type="text"
                    value={editingOrder.date}
                    onChange={e =>
                      setEditingOrder({ ...editingOrder, date: e.target.value })
                    }
                    className="w-full p-2 border border-blue-400 bg-white rounded-lg font-mono font-bold text-neutral-800 outline-none focus:border-blue-700 text-xs"
                    placeholder="DD/MM/YYYY HH:MM"
                  />
                  <span className="text-[9px] text-blue-700 font-medium">તારીખ બદલી શકાય છે</span>
                </div>
              </div>

              <div>
                <label className="block text-neutral-700 mb-1">ગ્રાહકનું નામ:</label>
                <input
                  type="text"
                  value={editingOrder.customerName}
                  onChange={e =>
                    setEditingOrder({ ...editingOrder, customerName: e.target.value })
                  }
                  className="w-full p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <label className="block text-neutral-700 mb-1">મોબાઇલ નંબર:</label>
                <input
                  type="tel"
                  value={editingOrder.mobile}
                  onChange={e =>
                    setEditingOrder({ ...editingOrder, mobile: e.target.value })
                  }
                  className="w-full p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <label className="block text-neutral-700 mb-1">સરનામું:</label>
                <input
                  type="text"
                  value={editingOrder.address || ''}
                  onChange={e =>
                    setEditingOrder({ ...editingOrder, address: e.target.value })
                  }
                  className="w-full p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-neutral-700 mb-1">પેમેન્ટ મોડ:</label>
                  <select
                    value={editingOrder.paymentMode}
                    onChange={e =>
                      setEditingOrder({
                        ...editingOrder,
                        paymentMode: e.target.value as OrderRecord['paymentMode']
                      })
                    }
                    className="w-full p-2 border border-neutral-300 rounded-lg outline-none"
                  >
                    <option value="Cash">Cash (રોકડ)</option>
                    <option value="UPI">UPI QR</option>
                    <option value="બાકી (Credit)">બાકી (Credit)</option>
                    <option value="Online">Online</option>
                  </select>
                </div>

                <div>
                  <label className="block text-neutral-700 mb-1">પેમેન્ટ સ્ટેટસ:</label>
                  <select
                    value={editingOrder.paymentStatus}
                    onChange={e =>
                      setEditingOrder({
                        ...editingOrder,
                        paymentStatus: e.target.value as OrderRecord['paymentStatus']
                      })
                    }
                    className="w-full p-2 border border-neutral-300 rounded-lg outline-none"
                  >
                    <option value="Paid">Paid (ચૂકવાઈ ગયું)</option>
                    <option value="બાકી">બાકી (Pending)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-neutral-700 mb-1">ડિલિવરી સ્ટેટસ:</label>
                <select
                  value={editingOrder.orderStatus || 'placed'}
                  onChange={e =>
                    setEditingOrder({
                      ...editingOrder,
                      orderStatus: e.target.value as OrderRecord['orderStatus']
                    })
                  }
                  className="w-full p-2 border border-neutral-300 rounded-lg outline-none"
                >
                  <option value="placed">📝 ઓર્ડર મળ્યો (Placed)</option>
                  <option value="confirmed">💳 પેમેન્ટ મંજૂર (Confirmed)</option>
                  <option value="packed">📦 પેક થઈ ગયું (Packed)</option>
                  <option value="out_for_delivery">🚚 રવાના થયો (Out for Delivery)</option>
                  <option value="delivered">✅ ડિલિવરી પૂર્ણ (Delivered)</option>
                  <option value="cancelled">❌ રદ (Cancelled)</option>
                </select>
              </div>

              {/* Bill Amount & Discount Customization (ગ્રાહકને બિલમાં ડિસ્કાઉન્ટ આપવા માટે) */}
              <div className="bg-emerald-50/80 p-3 rounded-xl border border-emerald-300 space-y-2">
                <div className="flex items-center justify-between text-xs font-black text-neutral-800">
                  <span>કુલ માલ રકમ (Subtotal):</span>
                  <span className="font-mono">₹{editingOrder.subtotal || (editingOrder.total + (editingOrder.discount || 0))}</span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-black text-emerald-950 flex items-center gap-1">
                    <span>🏷️ ડિસ્કાઉન્ટ / છૂટ (Discount ₹):</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-black text-neutral-600">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={editingOrder.discount || 0}
                      onChange={e => {
                        const newDisc = Math.max(0, parseFloat(e.target.value) || 0);
                        const baseSubtotal = editingOrder.subtotal || (editingOrder.total + (editingOrder.discount || 0));
                        const newTotal = Math.max(0, baseSubtotal - newDisc);
                        setEditingOrder({
                          ...editingOrder,
                          subtotal: baseSubtotal,
                          discount: newDisc,
                          total: newTotal
                        });
                      }}
                      className="w-24 p-1.5 border border-emerald-400 rounded-lg text-xs font-black font-mono bg-white text-emerald-900 outline-none"
                    />
                  </div>
                </div>

                {/* Quick discount buttons */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] text-neutral-600 font-bold">ઝડપી છૂટ:</span>
                  {[0, 10, 20, 50, 100].map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => {
                        const baseSubtotal = editingOrder.subtotal || (editingOrder.total + (editingOrder.discount || 0));
                        const newTotal = Math.max(0, baseSubtotal - amt);
                        setEditingOrder({
                          ...editingOrder,
                          subtotal: baseSubtotal,
                          discount: amt,
                          total: newTotal
                        });
                      }}
                      className={`text-[10px] font-black px-2 py-0.5 rounded border transition-all cursor-pointer ${
                        (editingOrder.discount || 0) === amt
                          ? 'bg-emerald-700 text-white border-emerald-800'
                          : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-100'
                      }`}
                    >
                      {amt === 0 ? '₹0' : `₹${amt}`}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between text-xs font-black text-blue-950 pt-1.5 border-t border-emerald-200">
                  <span>આખરી ચૂકવવાપાત્ર રકમ (Final Bill):</span>
                  <span className="text-base text-orange-600 font-mono font-black">₹{editingOrder.total}</span>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t">
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="px-3.5 py-2 border rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                રદ કરો
              </button>
              <button
                type="button"
                onClick={() => handleSaveOrderEdit(editingOrder)}
                className="px-5 py-2 bg-blue-800 hover:bg-blue-900 text-white rounded-xl text-xs font-black shadow cursor-pointer"
              >
                બિલ સેવ કરો
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 18. BILL / INVOICE DESIGN & CUSTOMIZATION MODAL (Admin Bill Editor) */}
      {/* ========================================================================= */}
      {showBillSettingsModal && (
        <BillSettingsModal
          isOpen={showBillSettingsModal}
          onClose={() => setShowBillSettingsModal(false)}
          settings={storeSettings}
          onSave={updatedSettings => {
            updateStoreSettings(updatedSettings);
            showToast('✅ બિલ સેટિંગ્સ & કસ્ટમાઇઝેશન સાચવાઈ ગયું!');
          }}
          onUploadImage={handleImageFileUpload}
        />
      )}

      {/* ========================================================================= */}
      {/* 19. RELIABLE IN-APP DELETE CONFIRMATION MODAL */}
      {/* ========================================================================= */}
      {deleteConfirmTarget && (
        <ConfirmDeleteModal
          isOpen={!!deleteConfirmTarget}
          target={deleteConfirmTarget}
          onCancel={() => setDeleteConfirmTarget(null)}
          onConfirm={handleExecuteConfirmedDelete}
        />
      )}

      {/* ========================================================================= */}
      {/* 20. MULTI-PLATFORM ECOSYSTEM & REAL-TIME SYNC MODAL */}
      {/* ========================================================================= */}
      {showMultiPlatformSyncModal && (
        <MultiPlatformSyncModal
          isOpen={showMultiPlatformSyncModal}
          onClose={() => setShowMultiPlatformSyncModal(false)}
          printJobCount={printJobs.length}
        />
      )}

      {/* ========================================================================= */}
      {/* 20B. DEDICATED ONLINE ORDERS & DELIVERIES MODAL */}
      {/* ========================================================================= */}
      {showOnlineOrdersModal && (
        <OnlineOrdersModal
          isOpen={showOnlineOrdersModal}
          onClose={() => setShowOnlineOrdersModal(false)}
          orders={currentOrders}
          storeSettings={activeStoreSettings}
          onUpdateOrderStatus={handleUpdateOrderStatus}
          onDeleteOrder={handleDeleteOrder}
          onPrintInvoice={(ord) => {
            setActiveInvoiceOrder(ord);
            setIsSuccessModal(false);
          }}
          onEditOrder={(ord) => {
            setEditingOrder(ord);
          }}
        />
      )}

      {/* ========================================================================= */}
      {/* 20C. DEDICATED BANK CURRENT ACCOUNT & UPI PASSBOOK MODAL */}
      {/* ========================================================================= */}
      {showBankCurrentAccountModal && (
        <BankCurrentAccountModal
          isOpen={showBankCurrentAccountModal}
          onClose={() => setShowBankCurrentAccountModal(false)}
          bankEntries={currentBankEntries}
          onAddBankEntry={(entry) => {
            const newEntry: BankAccountEntry = {
              ...entry,
              id: `bank-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
              createdAt: Date.now()
            };
            getActiveBankEntriesSetter()(prev => [newEntry, ...prev]);
          }}
          onUpdateBankEntry={(id, updates) => {
            getActiveBankEntriesSetter()(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
          }}
          onDeleteBankEntry={(id) => {
            const entry = currentBankEntries.find(e => e.id === id);
            saveDeletedIds(currentBankEntriesLocalKey, id);
            if (entry) {
              getActiveTrashSetter()(prev => [{
                id: 'trash-bank-' + Date.now(),
                type: 'bank_entry',
                title: 'બેંક એન્ટ્રી: ' + entry.particulars + ' (₹' + entry.amount + ')',
                deletedAt: new Date().toLocaleString(),
                summary: 'પ્રકાર: ' + (entry.type === 'deposit' ? 'જમા' : 'ઉપાડ') + ', તારીખ: ' + entry.date,
                data: entry
              }, ...prev]);
            }
            getActiveBankEntriesSetter()(prev => prev.filter(e => e.id !== id));
            showToast('🗑️ બેંક એન્ટ્રી ટ્રેશ બિનમાં ખસેડાઈ.');
          }}
          orders={currentOrders}
          storeSettings={activeStoreSettings}
          showToast={showToast}
        />
      )}

      {/* ========================================================================= */}
      {/* 21. ADMIN PRINT JOBS & CUSTOMER DOCUMENTS MODAL (PDF, JPG, PNG, EXCEL) */}
      {/* ========================================================================= */}
      {isAdminUnlocked && showPrintJobsModal && (
        <AdminPrintJobsModal
          isOpen={showPrintJobsModal}
          onClose={() => setShowPrintJobsModal(false)}
          printJobs={currentPrintJobs}
          storeSettings={activeStoreSettings}
          cloudFiles={activeShopMode === 'professional' ? [] : cloudPrintFiles.filter(cf => !isPurgedOrDeletedCloudFile(cf))}
          onClearAllCloudFiles={() => {
            setCloudPrintFiles([]);
            getActivePrintJobsSetter()([]);
          }}
          onUpdateJob={(jobId, updates) => {
            getActivePrintJobsSetter()(prev => prev.map(j => j.id === jobId ? { ...j, ...updates } : j));
          }}
          onDeleteJob={(jobId) => {
            markCloudFileAsDeleted(jobId);
            getActivePrintJobsSetter()(prev => prev.filter(j => j.id !== jobId));
            setCloudPrintFiles(prev => prev.filter(cf => cf.id !== jobId && cf.jobId !== jobId));
            showToast('🗑️ પ્રિન્ટ જોબ ડિલીટ થઈ!');
          }}
          onConvertToInvoice={(job, billItems, total) => {
            const newOrder: OrderRecord = {
              id: `ord-${Date.now()}`,
              invoiceNo: getNextOrderNumber(),
              date: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
              customerName: job.customerName || 'ગ્રાહક',
              mobile: job.mobile || '9999999999',
              address: job.address || '',
              items: billItems,
              subtotal: total,
              discount: 0,
              tax: 0,
              total: total,
              paymentMode: 'Cash',
              paymentStatus: 'Paid',
              orderType: 'online',
              orderStatus: 'confirmed',
              profit: Math.round(total * 0.4),
              notes: `પ્રિન્ટ જોબ #${job.jobNo}`,
              attachedFiles: (job.files || []).map(f => ({
                id: f.id,
                fileName: f.fileName,
                fileDataUrl: f.fileDataUrl || f.dataUrl || '',
                fileSize: f.fileSize,
                fileType: f.fileType,
                itemName: `પ્રિન્ટ જોબ #${job.jobNo}`
              }))
            };
            getActiveOrdersSetter()(prev => [newOrder, ...prev]);
            showToast(`✅ પ્રિન્ટ જોબ #${job.jobNo} નું બિલ બની ગયું!`);
          }}
        />
      )}

      {/* ========================================================================= */}
      {/* 23. ROJMEL & KHATA ERP MODAL */}
      {/* ========================================================================= */}
      {isAdminUnlocked && showRojmelModal && (
        <RojmelKhataModal
          isOpen={showRojmelModal}
          onClose={() => setShowRojmelModal(false)}
          rojmelEntries={currentRojmel}
          onAddRojmelEntry={(entry) => {
            const newEntry = {
              ...entry,
              id: `rojmel-${Date.now()}`,
              createdAt: Date.now()
            };
            getActiveRojmelSetter()(prev => [...prev, newEntry]);
          }}
          onOpenTrash={() => setShowTrashModal(true)}
          onDeleteRojmelEntry={(id) => {
            const entry = currentRojmel.find(e => e.id === id);
            saveDeletedIds(currentRojmelLocalKey, id);
            if (entry) {
              getActiveTrashSetter()(prev => [{
                id: 'trash-rojmel-' + Date.now(),
                type: 'rojmel',
                title: 'રોજમેળ: ' + entry.category + ' (₹' + entry.amount + ')',
                deletedAt: new Date().toLocaleString(),
                summary: 'પ્રકાર: ' + (entry.type === 'aavak' ? 'આવક' : 'જાવક') + ', તારીખ: ' + entry.date + ', વ્યક્તિ: ' + (entry.personName || '-'),
                data: entry
              }, ...prev]);
            }
            getActiveRojmelSetter()(prev => prev.filter(e => e.id !== id));
            showToast('🗑️ રોજમેળ એન્ટ્રી ટ્રેશ બિનમાં ખસેડાઈ.');
          }}
          khataAccounts={currentKhataAccounts}
          onAddKhataAccount={(acc) => {
            const newAcc = {
              ...acc,
              id: `khata-acc-${Date.now()}`,
              balance: 0,
              totalGiven: 0,
              totalReceived: 0,
              lastTransactionDate: new Date().toISOString()
            };
            getActiveKhataAccountsSetter()(prev => [...prev, newAcc]);
          }}
          khataTransactions={currentKhataTransactions}
          onAddKhataTransaction={(tx) => {
            // Find account to calculate balanceAfter
            const acc = currentKhataAccounts.find(a => a.id === tx.accountId);
            const currentBalance = acc?.balance || 0;
            const txAmt = tx.type === 'jama' ? tx.amount : -tx.amount;
            const balanceAfter = currentBalance + txAmt;

            const newTx = {
              ...tx,
              id: `khata-tx-${Date.now()}`,
              createdAt: Date.now(),
              balanceAfter
            };
            
            // Update account balance
            getActiveKhataTransactionsSetter()(prev => [...prev, newTx]);
            getActiveKhataAccountsSetter()(prev => prev.map(a => {
              if (a.id === tx.accountId) {
                return {
                  ...a,
                  balance: balanceAfter,
                  totalGiven: tx.type === 'udhar' ? (a.totalGiven || 0) + tx.amount : (a.totalGiven || 0),
                  totalReceived: tx.type === 'jama' ? (a.totalReceived || 0) + tx.amount : (a.totalReceived || 0),
                  lastTransactionDate: new Date().toISOString()
                };
              }
              return a;
            }));
          }}
          onDeleteKhataAccount={(id) => {
            const acc = currentKhataAccounts.find(a => a.id === id);
            const txs = currentKhataTransactions.filter(t => t.accountId === id);
            saveDeletedIds(currentKhataAccountsLocalKey, id);
            if (txs.length > 0) {
              saveDeletedIds(currentKhataTxLocalKey, new Set(txs.map(t => t.id)));
            }
            if (acc) {
              getActiveTrashSetter()(prev => [{
                id: `trash-khata-acc-${Date.now()}`,
                type: 'khata_account',
                title: `ખાતું: ${acc.name} (${acc.type === 'customer' ? 'ગ્રાહક' : 'વેપારી'})`,
                deletedAt: new Date().toLocaleString(),
                summary: `બાકી: ₹${acc.balance}, ફોન: ${acc.phone || 'નથી'}`,
                data: { account: acc, transactions: txs }
              }, ...prev]);
            }
            getActiveKhataAccountsSetter()(prev => prev.filter(a => a.id !== id));
            getActiveKhataTransactionsSetter()(prev => prev.filter(t => t.accountId !== id));
            showToast('🗑️ ખાતું અને વ્યવહારો ટ્રેશ બિનમાં ખસેડાયા.');
          }}
          onDeleteKhataTransaction={(id, accountId) => {
            const tx = currentKhataTransactions.find(t => t.id === id);
            if (!tx) return;
            saveDeletedIds(currentKhataTxLocalKey, id);

            getActiveTrashSetter()(prev => [{
              id: `trash-khata-tx-${Date.now()}`,
              type: 'khata_transaction',
              title: `વ્યવહાર: ${tx.accountName} (₹${tx.amount})`,
              deletedAt: new Date().toLocaleString(),
              summary: `પ્રકાર: ${tx.type}, વિગત: ${tx.description || '-'}`,
              data: tx
            }, ...prev]);
            
            getActiveKhataTransactionsSetter()(prev => prev.filter(t => t.id !== id));
            
            // Reverse the balance
            getActiveKhataAccountsSetter()(prev => prev.map(a => {
              if (a.id === accountId) {
                const reverseAmt = tx.type === 'jama' ? -tx.amount : tx.amount;
                return {
                  ...a,
                  balance: a.balance + reverseAmt,
                  totalGiven: tx.type === 'udhar' ? (a.totalGiven || 0) - tx.amount : (a.totalGiven || 0),
                  totalReceived: tx.type === 'jama' ? (a.totalReceived || 0) - tx.amount : (a.totalReceived || 0)
                };
              }
              return a;
            }));
            showToast('🗑️ વ્યવહાર ટ્રેશ બિનમાં ગયો.');
          }}
          onEditKhataAccount={(id, newName, newPhone, newAddress) => {
             getActiveKhataAccountsSetter()(prev => prev.map(a => a.id === id ? { ...a, name: newName, phone: newPhone, address: newAddress } : a));
             showToast('✅ ખાતાની વિગત (નામ, ફોન, સરનામું) અપડેટ થઈ ગઈ!');
          }}
          onEditKhataTransaction={(id, newAmount, newDesc) => {
            const tx = currentKhataTransactions.find(t => t.id === id);
            if (!tx) return;
            
            const amountDiff = newAmount - tx.amount;
            
            getActiveKhataTransactionsSetter()(prev => prev.map(t => {
               if(t.id === id) {
                 return { ...t, amount: newAmount, description: newDesc };
               }
               return t;
            }));
            
            getActiveKhataAccountsSetter()(prev => prev.map(a => {
               if (a.id === tx.accountId) {
                 const balanceDiff = tx.type === 'jama' ? amountDiff : -amountDiff;
                 return {
                   ...a,
                   balance: a.balance + balanceDiff,
                   totalGiven: tx.type === 'udhar' ? (a.totalGiven || 0) + amountDiff : (a.totalGiven || 0),
                   totalReceived: tx.type === 'jama' ? (a.totalReceived || 0) + amountDiff : (a.totalReceived || 0)
                 };
               }
               return a;
            }));
            showToast('✅ વ્યવહાર અપડેટ થયો.');
          }}
          storeSettings={activeStoreSettings}
          showToast={showToast}
        />
      )}

      {/* ========================================================================= */}
      {/* 24. SHOP RENT & BILLS LEDGER MODAL */}
      {/* ========================================================================= */}
      {isAdminUnlocked && showShopRentModal && (
        <ShopRentAndBillsModal
          isOpen={showShopRentModal}
          onClose={() => setShowShopRentModal(false)}
          shopBills={currentShopBills}
          onAddShopBill={(bill) => {
            const newBill = {
              ...bill,
              id: `bill-${Date.now()}`,
              createdAt: Date.now()
            };
            getActiveShopBillsSetter()(prev => [newBill, ...prev]);
            
            // Sync to Rojmel if requested
            if (bill.syncToRojmel) {
              const rojmelEntry: RojmelEntry = {
                id: `rojmel-bill-${Date.now()}`,
                date: bill.paymentDate || bill.dueDate || new Date().toLocaleDateString('en-GB'),
                type: 'javak',
                category: bill.categoryLabel,
                amount: bill.amount,
                paymentMode: bill.paymentMode === 'Current_Bank' ? 'Bank' : (bill.paymentMode as any),
                notes: `બિલ ચૂકવ્યું: ${bill.title} (${bill.recipientName})`,
                createdAt: Date.now()
              };
              getActiveRojmelSetter()(prev => [...prev, rojmelEntry]);
            }
          }}
          onUpdateShopBill={(id, updates) => {
            getActiveShopBillsSetter()(prev => prev.map(b => b.id === id ? { ...b, ...updates } : b));
          }}
          onDeleteShopBill={(id) => {
            const bill = currentShopBills.find(b => b.id === id);
            saveDeletedIds(currentShopBillsLocalKey, id);
            if (bill) {
              getActiveTrashSetter()(prev => [{
                id: 'trash-shop-bill-' + Date.now(),
                type: 'expense', // Using expense type for trash display
                title: 'દુકાન બિલ: ' + bill.title,
                deletedAt: new Date().toLocaleString(),
                summary: 'રકમ: ₹' + bill.amount + ', કેટેગરી: ' + bill.categoryLabel,
                data: bill
              }, ...prev]);
            }
            getActiveShopBillsSetter()(prev => prev.filter(b => b.id !== id));
            showToast('🗑️ બિલ રેકોર્ડ ટ્રેશ બિનમાં ખસેડાયો.');
          }}
          showToast={showToast}
          storeSettings={activeStoreSettings}
        />
      )}

      {/* 13.B CA AUDIT & GST REPORT MODAL */}
      {isAdminUnlocked && showCaAuditModal && (
        <CaAuditModal
          isOpen={showCaAuditModal}
          onClose={() => setShowCaAuditModal(false)}
          orders={currentOrders}
          products={currentPosItems}
          purchases={currentPurchases}
          expenses={currentExpenses}
          rojmelEntries={currentRojmel}
          khataAccounts={currentKhataAccounts}
          storeSettings={activeStoreSettings}
          onDeleteExpense={(expenseId, title) => {
            const exp = currentExpenses.find(e => e.id === expenseId);
            setDeleteConfirmTarget({
              type: 'expense',
              id: expenseId,
              title: `ખર્ચ: ${title || exp?.title || 'ખર્ચ એન્ટ્રી'}`,
              subtitle: `રકમ: ₹${exp?.amount || ''} | તારીખ: ${exp?.date || ''} | કેટેગરી: ${exp?.category || ''}`,
              data: exp
            });
          }}
          onDeletePurchase={(purchaseId, billNo) => {
            const pur = currentPurchases.find(p => p.id === purchaseId);
            setDeleteConfirmTarget({
              type: 'purchase',
              id: purchaseId,
              title: `ખરીદી બિલ #${billNo || pur?.billNo || ''}`,
              subtitle: `સપ્લાયર: ${pur?.supplierName || ''} | રકમ: ₹${pur?.totalAmount || ''} | તારીખ: ${pur?.date || ''}`,
              data: pur
            });
          }}
          onClearAllExpenses={() => {
            const idsToDelete = new Set((currentExpenses || []).map(e => e?.id).filter(Boolean) as string[]);
            if (idsToDelete.size > 0) saveDeletedIds(currentExpensesLocalKey, idsToDelete);
            getActiveExpensesSetter()([]);
            showToast('🧹 તમામ ખર્ચ એન્ટ્રીઓ સાફ થઈ ગઈ!');
          }}
          onClearAllPurchases={() => {
            const idsToDelete = new Set((currentPurchases || []).map(p => p?.id).filter(Boolean) as string[]);
            if (idsToDelete.size > 0) saveDeletedIds(currentPurchasesLocalKey, idsToDelete);
            getActivePurchasesSetter()([]);
            showToast('🧹 તમામ ખરીદી બિલ્સ સાફ થઈ ગયા!');
          }}
        />
      )}

      {/* 13.C DAILY CASH DRAWER CLOSING MODAL */}
      {isAdminUnlocked && showDailyCashClosingModal && (
        <DailyCashClosingModal
          isOpen={showDailyCashClosingModal}
          onClose={() => setShowDailyCashClosingModal(false)}
          orders={currentOrders}
          expenses={currentExpenses}
          rojmelEntries={currentRojmel}
          storeSettings={activeStoreSettings}
          showToast={showToast}
        />
      )}

      {/* WELCOME MODAL */}
      {showWelcomeModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white p-8 rounded-3xl shadow-2xl max-w-sm w-full text-center border-4 border-orange-400 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-orange-100 to-emerald-100 opacity-50"></div>
            <div className="relative z-10">
              <div className="text-5xl mb-4">🎉</div>
              <h2 className="text-2xl font-black text-blue-900 mb-2">સ્વાગત છે,</h2>
              <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-red-600 mb-6">
                ભરતભાઈ ચૌધરી
              </h1>
              <button
                type="button"
                onClick={() => setShowWelcomeModal(false)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-neutral-100 hover:bg-red-100 text-neutral-600 hover:text-red-700 flex items-center justify-center cursor-pointer"
                title="બંધ કરો"
              >
                <X className="w-4 h-4" />
              </button>
              <button
                onClick={() => setShowWelcomeModal(false)}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-full shadow-lg transition-transform active:scale-95 cursor-pointer"
              >
                OK (બંધ કરો)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 14. PROFESSIONAL FOOTER WITH REAL VISITOR COUNTER */}
      {/* ========================================================================= */}
      <footer className="bg-[#0B1E48] text-white border-t border-blue-900 mt-8 py-6 px-4 no-print text-xs">
        <div className="max-w-[1550px] mx-auto grid grid-cols-1 md:grid-cols-4 gap-6">
          
          {/* Col 1: Store Brand */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xl">🏪</span>
              <h3 className="font-black text-sm text-orange-400">
                {activeStoreSettings.storeNameGu}
              </h3>
            </div>
            <p className="text-[11px] text-neutral-300">
              {activeStoreSettings.storeNameEn}
            </p>
            <p className="text-[10px] text-neutral-400">
              {activeStoreSettings.tagline} • સંચાલક: {activeStoreSettings.ownerName}
            </p>
          </div>

          {/* Col 2: Address & Location */}
          <div className="space-y-1.5">
            <h4 className="font-black text-orange-400 text-xs">📍 દુકાન સરનામું</h4>
            <p className="text-[11px] text-neutral-300 leading-relaxed">
              {storeSettings.address}
            </p>
            <p className="text-[11px] font-bold text-neutral-300">
              📞 હેલ્પલાઇન: <a href={`tel:+91${storeSettings.phone}`} className="text-orange-400 hover:underline">{storeSettings.phoneDisplay}</a>
            </p>
          </div>

          {/* Col 3: CSC & Online Services */}
          <div className="space-y-1.5">
            <h4 className="font-black text-orange-400 text-xs">⚡ ઉપલબ્ધ સેવાઓ</h4>
            <ul className="text-[11px] text-neutral-300 space-y-1">
              <li>✓ તમામ સરકારી ભરતી ઓનલાઇન ફોર્મ</li>
              <li>✓ આધાર સ્માર્ટ કાર્ડ પ્રિન્ટિંગ & અપડેટ</li>
              <li>✓ પાન કાર્ડ નવું & નામ સુધારો</li>
              <li>✓ સ્કૂલ/ઓફિસ સ્ટેશનરી હોલસેલ ભાવે</li>
            </ul>
            <div className="pt-1">
              <a
                href={storeSettings.googleReviewUrl || 'https://maps.google.com/?q=Prisha+Stationery+Tharad'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-black font-black text-[11px] shadow-xs transition-transform active:scale-95"
                title="Google પર 5-Star રિવ્યૂ આપો"
              >
                <span>⭐ Google પર 5-Star રિવ્યૂ આપો</span>
              </a>
            </div>
          </div>

          {/* Col 4: Real Visitor Counter */}
          <div className="space-y-2 bg-blue-950/80 p-3 rounded-xl border border-blue-900">
            <div className="flex items-center justify-between">
              <span className="font-black text-xs text-orange-400">🌐 કુલ મુલાકાતીઓ (Visitors)</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            </div>
            
            <div className="bg-neutral-900 p-2 rounded-lg border border-neutral-700 flex items-center justify-center gap-1 font-mono text-base font-black text-emerald-400 tracking-widest shadow-inner">
              {visitorCount.split('').map((digit, idx) => (
                <span key={idx} className="bg-neutral-800 px-1.5 py-0.5 rounded border border-neutral-700">
                  {digit}
                </span>
              ))}
            </div>
            <p className="text-[9px] text-neutral-400 text-center">
              લાસ્ટ અપડેટ: 12/09/2026 • ડેવલપર: {storeSettings.developerCredit}
            </p>
          </div>

        </div>

        <div className="max-w-[1550px] mx-auto border-t border-blue-900/60 mt-6 pt-4 text-center text-[10px] text-neutral-400">
          © 2026 {activeStoreSettings.storeNameEn}. All Rights Reserved. • Powered by AI Studio
        </div>
      </footer>

      {/* OFFLINE STATE NOTIFICATION TOAST */}
      <OfflineIndicator />

      {/* PRODUCT DETAIL MODAL WITH RELATED PRODUCTS */}
      {selectedProductForModal && (
        <ProductDetailModal
          product={selectedProductForModal}
          onClose={() => setSelectedProductForModal(null)}
          onAddToCart={addToCart}
          cartQuantity={cart.find(c => c.product.id === selectedProductForModal.id)?.quantity || 0}
          relatedProducts={currentPosItems.filter(p => p.category === selectedProductForModal.category && p.id !== selectedProductForModal.id).slice(0, 4)}
          onSelectProduct={(p) => setSelectedProductForModal(p)}
          storeSettings={activeStoreSettings}
          isAdminUnlocked={isAdminUnlocked}
        />
      )}

      {/* SMART IMPORT CONFIRMATION MODAL */}
      {pendingImportData && (
        <div className="fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-4 no-print animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full border-4 border-orange-500 shadow-2xl space-y-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-5">
              <Database className="w-32 h-32 text-orange-500" />
            </div>
            
            <div className="flex items-center justify-between gap-3 border-b pb-4 relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center">
                  <Database className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-black text-lg text-neutral-900">📥 બેકઅપ ઇમ્પોર્ટ કન્ફર્મેશન</h3>
                  <p className="text-xs text-neutral-500 font-bold">Smart Import & Merge System</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingImportData(null)}
                className="w-9 h-9 rounded-full bg-neutral-100 hover:bg-red-100 text-neutral-700 hover:text-red-700 flex items-center justify-center cursor-pointer"
                title="બંધ કરો"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 relative z-10">
              <div className="p-4 bg-blue-50 rounded-2xl border border-blue-200 text-center">
                <p className="text-[10px] font-black text-blue-600 uppercase mb-1">ફાઇલમાં આઇટમ્સ</p>
                <p className="text-2xl font-black text-blue-900 font-mono">
                  {(pendingImportData.products || pendingImportData.prisha_products_v4 || pendingImportData.data?.products || []).length}
                </p>
              </div>
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-center">
                <p className="text-[10px] font-black text-emerald-600 uppercase mb-1">તમારી હાલની આઇટમ્સ</p>
                <p className="text-2xl font-black text-emerald-900 font-mono">{currentPosItems.length}</p>
              </div>
            </div>

            <div className="bg-amber-50 p-4 rounded-2xl border-2 border-amber-300 space-y-2 relative z-10">
              <h4 className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <span>તમે શું કરવા માંગો છો?</span>
              </h4>
              <p className="text-[11px] text-amber-900 font-bold leading-relaxed">
                જો તમે <b className="text-emerald-700">"Merge (સુરક્ષિત જોડાણ - Recommended)"</b> પસંદ કરશો તો તમારો હાલનો લાઈવ સ્ટોક, વેચાણ બિલ અને રોજમેળ સંપૂર્ણ સુરક્ષિત રહેશે — જૂના બેકઅપમાંથી ફક્ત ખૂટતી આઇટમ્સ, બિલ કે ફોટા જ ઉમેરાશે (વેચાયેલો સ્ટોક પાછો પ્લસ નહીં થાય).
                જો <b className="text-red-700">"Overwrite"</b> કરશો તો હાલનો બધો ડેટા બદલાઈને ફક્ત બેકઅપ ફાઇલ મુજબ થઈ જશે.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 relative z-10">
              <button
                type="button"
                onClick={() => processImport('merge')}
                className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-sm shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Merge (ભેગું કરો - Recommended)</span>
              </button>
              <button
                type="button"
                onClick={() => processImport('overwrite')}
                className="flex-1 py-3 bg-white hover:bg-red-50 text-red-600 border-2 border-red-200 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Overwrite (બધું બદલી નાખો)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPendingImportData(null)}
              className="w-full py-2 text-neutral-400 font-bold text-xs hover:text-neutral-600 cursor-pointer"
            >
              રદ કરો (Cancel)
            </button>
          </div>
        </div>
      )}

      {/* ORDER ATTACHED FILE IN-SCREEN PREVIEW MODAL */}
      {viewingOrderFile && (
        <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-2 sm:p-4 animate-fade-in no-print">
          <div className="bg-white rounded-2xl max-w-4xl w-full h-[85vh] flex flex-col border border-neutral-300 shadow-2xl overflow-hidden relative">
            <div className="bg-neutral-900 text-white p-3 sm:p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="font-black text-sm sm:text-base text-white truncate max-w-[250px] sm:max-w-md">
                    {viewingOrderFile.fileName}
                  </h3>
                  <p className="text-[11px] text-neutral-400">
                    ઓર્ડર #{viewingOrderFile.invoiceNo || 'N/A'} • ગ્રાહક: {viewingOrderFile.customerName}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadDocumentFile(viewingOrderFile.fileDataUrl, viewingOrderFile.fileName, viewingOrderFile.id)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Download className="w-4 h-4" />
                  <span className="hidden sm:inline">ડાઉનલોડ</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewingOrderFile(null);
                    setOrderFileBlobUrl(null);
                  }}
                  className="w-8 h-8 rounded-full bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center text-neutral-300 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-900 p-2 sm:p-4 overflow-auto flex items-center justify-center relative">
              {orderFileLoading ? (
                <div className="text-center p-8 bg-slate-800 rounded-2xl border border-slate-700 text-white max-w-sm shadow-xl">
                  <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                  <h4 className="font-bold text-sm mb-1">ફાઇલ ડાઉનલોડ થઈ રહી છે...</h4>
                  <p className="text-xs text-slate-300 mb-3">{orderFileProgress}% પ્રગતિ</p>
                  <div className="w-full bg-slate-700 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-emerald-500 h-full transition-all duration-200" style={{ width: `${orderFileProgress}%` }} />
                  </div>
                </div>
              ) : orderFileBlobUrl ? (
                viewingOrderFile.fileName.match(/\.(jpg|jpeg|png|webp|bmp|gif|ico|svg)$/i) ? (
                  <div className="w-full h-full flex flex-col items-center justify-center relative">
                    <img
                      src={orderFileBlobUrl}
                      alt={viewingOrderFile.fileName}
                      className="max-h-full max-w-full object-contain rounded-lg shadow-2xl"
                    />
                  </div>
                ) : (
                  <iframe
                    src={`${orderFileBlobUrl}#toolbar=1`}
                    className="w-full h-full rounded-xl bg-white"
                    title={viewingOrderFile.fileName}
                  />
                )
              ) : (
                <div className="text-center p-8 bg-slate-800 rounded-2xl border border-slate-700 text-white max-w-md shadow-xl">
                  <AlertCircle className="w-12 h-12 text-amber-400 mx-auto mb-3" />
                  <h4 className="font-bold text-sm mb-1">{viewingOrderFile.fileName}</h4>
                  <p className="text-xs text-slate-300 mb-4">
                    આ ફાઇલ બ્રાઉઝરમાં સીધી ડિસ્પ્લે થઈ શકી નથી. તમે નીચેના બટનથી તેને ઓરિજિનલ ક્વોલિટીમાં ડાઉનલોડ કરી શકો છો.
                  </p>
                  <button
                    type="button"
                    onClick={() => downloadDocumentFile(viewingOrderFile.fileDataUrl, viewingOrderFile.fileName, viewingOrderFile.id)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-2 mx-auto cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>ડાઉનલોડ કરો</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MOBILE FILE UPLOAD QR & DIRECT LINK MODAL */}
      <CustomerUploadQrModal
        isOpen={showCustomerUploadQrModal}
        onClose={() => setShowCustomerUploadQrModal(false)}
        showToast={showToast}
      />

      {/* DEDICATED GeM PORTAL BILL GENERATOR MODAL */}
      {showGemBillModal && (
        <GemBillGeneratorModal
          storeSettings={activeStoreSettings}
          orders={currentOrders}
          onSaveOrder={(newOrder) => {
            getActiveOrdersSetter()(prev => [newOrder, ...prev.filter(o => o.id !== newOrder.id)]);
          }}
          onClose={() => setShowGemBillModal(false)}
          showToast={showToast}
        />
      )}

      {/* 5-FIRM MULTI-VENDOR TENDER QUOTATION MODAL */}
      {showMultiQuotationModal && (
        <MultiQuotationModal
          storeSettings={activeStoreSettings}
          onClose={() => setShowMultiQuotationModal(false)}
          showToast={showToast}
        />
      )}

      {/* STOCK POPUP MODAL */}
      <StockPopupModal
        isOpen={showStockPopupModal}
        onClose={() => setShowStockPopupModal(false)}
        products={currentPosItems}
        orders={currentOrders}
        storeKey={currentProductLocalKey}
        storeLabel={currentStoreLabel}
        onUpdateStock={(id, newStock) => {
          const existing = currentPosItems.find(p => p.id === id);
          if (existing && Number(existing.stock) === newStock) return;
          applyInventoryUpdate(
            prev => prev.map(p => p.id === id ? { ...p, stock: newStock, updatedAt: Date.now() } : p),
            { reason: 'સ્ટોક પોપઅપ અપડેટ' }
          );
          showToast(`✅ સ્ટોક સફળતાપૂર્વક અપડેટ થયો (${newStock})`);
        }}
        onAddBatch={(prod) => setStockBatchProduct(prod)}
        showToast={showToast}
        storeSettings={activeStoreSettings}
        isAdminUnlocked={isAdminUnlocked}
      />

      {/* ADD STOCK BATCH + WEIGHTED AVERAGE COST MODAL */}
      <AddStockBatchModal
        isOpen={Boolean(stockBatchProduct)}
        product={stockBatchProduct}
        onClose={() => setStockBatchProduct(null)}
        onConfirm={handleConfirmStockBatch}
      />

      {/* SALES, PRODUCT REORDER & BAZAAR MARKET PRINT SHEET MODAL */}
      {isAdminUnlocked && showBusinessReportsModal && (
        <BusinessReportsModal
          isOpen={showBusinessReportsModal}
          onClose={() => setShowBusinessReportsModal(false)}
          orders={currentOrders}
          products={currentPosItems}
          storeSettings={activeStoreSettings}
          storeLabel={currentStoreLabel}
          storeFileSlug={storeFileSlug}
          showToast={showToast}
          initialTab={businessReportsInitialTab}
        />
      )}

      {/* ADMIN-ONLY CUSTOMER HISTORY & MOBILE SEARCH MODAL */}
      {isAdminUnlocked && showCustomerHistoryModal && (
        <CustomerHistoryModal
          isOpen={showCustomerHistoryModal}
          onClose={() => setShowCustomerHistoryModal(false)}
          orders={currentOrders}
          khataAccounts={currentKhataAccounts}
          khataTransactions={currentKhataTransactions}
          storeSettings={activeStoreSettings}
          storeLabel={currentStoreLabel}
          onViewInvoice={(order) => setActiveInvoiceOrder(order)}
          onRepeatOrder={handleRepeatOrderToPos}
          showToast={showToast}
          initialSearchQuery={customerHistoryInitialQuery}
        />
      )}
      {/* CUSTOMER-VIEW-STYLE POS PRODUCT PICKER POPUP */}
      <PosProductPickerModal
        isOpen={showPosPickerModal}
        onClose={() => setShowPosPickerModal(false)}
        products={currentPosItems}
        billItems={posBillItems}
        onAddProduct={handlePosAddProductDirect}
        onSetProductQty={handlePosSetProductQty}
        onUpdateItemPrice={handlePosUpdateItemPrice}
        onSetItemQtyIndex={handlePosSetItemQtyDirect}
        onRemoveProduct={handlePosRemoveProductById}
        onRemoveItemIndex={handlePosRemoveItem}
        onAddCustomItem={handlePosAddCustomItemDirect}
        onClearBill={handlePosClearBill}
        customerName={posCustomerName}
        setCustomerName={setPosCustomerName}
        customerMobile={posCustomerMobile}
        setCustomerMobile={setPosCustomerMobile}
        paymentMode={posPaymentMode}
        setPaymentMode={setPosPaymentMode}
        discount={posDiscount}
        setDiscount={setPosDiscount}
        discountType={posDiscountType}
        setDiscountType={setPosDiscountType}
        discountNote={posDiscountNote}
        setDiscountNote={setPosDiscountNote}
        onGenerateBill={handleGeneratePOSBill}
        showToast={showToast}
        storeLabel={currentStoreLabel}
      />
    </div>
  );
}
