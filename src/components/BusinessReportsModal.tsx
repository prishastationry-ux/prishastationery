import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  X,
  FileSpreadsheet,
  Printer,
  Search,
  Calendar,
  Package,
  Receipt,
  ShoppingBag
} from 'lucide-react';
import { OrderRecord, ProductItem, StoreSettings } from '../types';
import { fmtFixed, safeNum } from '../lib/numberUtils';

interface BusinessReportsModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: OrderRecord[];
  products: ProductItem[];
  storeSettings: StoreSettings;
  storeLabel: string;
  storeFileSlug: string;
  showToast: (msg: string) => void;
  initialTab?: ReportTab;
}

export type ReportTab = 'sales' | 'products' | 'bazaar';
type PeriodFilter =
  | 'today'
  | 'current_month'
  | 'last_month'
  | 'pick_month'
  | 'current_year'
  | 'fy_current'
  | 'custom'
  | 'all';

type BazaarFilter = 'all' | 'sold_only' | 'low_stock';
type ProductSort = 'sold_desc' | 'stock_asc' | 'name_asc';

const MONTH_NAMES_GU = [
  'જાન્યુઆરી',
  'ફેબ્રુઆરી',
  'માર્ચ',
  'એપ્રિલ',
  'મે',
  'જૂન',
  'જુલાઈ',
  'ઓગસ્ટ',
  'સપ્ટેમ્બર',
  'ઓક્ટોબર',
  'નવેમ્બર',
  'ડિસેમ્બર'
];

function parseOrderDate(order: OrderRecord): Date | null {
  if (order.timestamp && !isNaN(Number(order.timestamp))) {
    const d = new Date(Number(order.timestamp));
    if (!isNaN(d.getTime())) return d;
  }
  if (order.id && typeof order.id === 'string' && order.id.startsWith('ord-')) {
    const ms = parseInt(order.id.split('-')[1], 10);
    if (!isNaN(ms) && ms > 1500000000000) {
      const d = new Date(ms);
      if (!isNaN(d.getTime())) return d;
    }
  }
  if (order.date) {
    const datePart = String(order.date).split(',')[0].trim().split(' ')[0].trim();
    if (datePart.includes('/')) {
      const parts = datePart.split('/');
      if (parts.length === 3) {
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const rawYear = parseInt(parts[2], 10);
        const year = rawYear < 100 ? 2000 + rawYear : rawYear;
        const d = new Date(year, month, day);
        if (!isNaN(d.getTime())) return d;
      }
    }
    const iso = new Date(order.date);
    if (!isNaN(iso.getTime())) return iso;
  }
  return null;
}

function getStockNumber(stock: number | string | undefined, isService?: boolean): number {
  if (isService || stock === 'સેવા') return 0;
  if (typeof stock === 'number') return isNaN(stock) ? 0 : stock;
  const n = Number(stock);
  return isNaN(n) ? 0 : n;
}

export const BusinessReportsModal: React.FC<BusinessReportsModalProps> = ({
  isOpen,
  onClose,
  orders = [],
  products = [],
  storeSettings,
  storeLabel,
  storeFileSlug,
  showToast,
  initialTab = 'sales'
}) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const defaultMonthInput = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;

  const [activeTab, setActiveTab] = useState<ReportTab>(initialTab);
  const [period, setPeriod] = useState<PeriodFilter>('current_month');
  const [pickedMonth, setPickedMonth] = useState<string>(defaultMonthInput);
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [bazaarFilter, setBazaarFilter] = useState<BazaarFilter>('all');
  const [productSort, setProductSort] = useState<ProductSort>('sold_desc');
  const [showCostOnPrint, setShowCostOnPrint] = useState<boolean>(true);
  const [showBlankMarketCols, setShowBlankMarketCols] = useState<boolean>(true);

  const fyStartYear = currentMonth >= 3 ? currentYear : currentYear - 1;
  const fyStartDate = new Date(fyStartYear, 3, 1, 0, 0, 0, 0);
  const fyEndDate = new Date(fyStartYear + 1, 2, 31, 23, 59, 59, 999);

  const periodLabel = useMemo(() => {
    if (period === 'today') return `આજ (${now.toLocaleDateString('en-GB')})`;
    if (period === 'current_month') return `${MONTH_NAMES_GU[currentMonth]} ${currentYear}`;
    if (period === 'last_month') {
      const m = currentMonth === 0 ? 11 : currentMonth - 1;
      const y = currentMonth === 0 ? currentYear - 1 : currentYear;
      return `${MONTH_NAMES_GU[m]} ${y}`;
    }
    if (period === 'pick_month' && pickedMonth) {
      const [yStr, mStr] = pickedMonth.split('-');
      const mIdx = Math.max(0, Math.min(11, parseInt(mStr, 10) - 1));
      return `${MONTH_NAMES_GU[mIdx]} ${yStr}`;
    }
    if (period === 'current_year') return `વર્ષ ${currentYear}`;
    if (period === 'fy_current') return `નાણાકીય વર્ષ FY ${fyStartYear}-${String(fyStartYear + 1).slice(2)}`;
    if (period === 'custom') return `${customStart || 'શરૂઆત'} થી ${customEnd || 'અંત'}`;
    return 'સમગ્ર સમય (All Time)';
  }, [period, pickedMonth, customStart, customEnd, currentMonth, currentYear, fyStartYear]);

  const validOrders = useMemo(() => {
    return (orders || []).filter(o => {
      if (!o || o.orderStatus === 'cancelled') return false;
      if (period === 'all') return true;
      const d = parseOrderDate(o);
      if (!d) return false;
      if (period === 'today') {
        return (
          d.getFullYear() === currentYear &&
          d.getMonth() === currentMonth &&
          d.getDate() === now.getDate()
        );
      }
      if (period === 'current_month') {
        return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
      }
      if (period === 'last_month') {
        const m = currentMonth === 0 ? 11 : currentMonth - 1;
        const y = currentMonth === 0 ? currentYear - 1 : currentYear;
        return d.getFullYear() === y && d.getMonth() === m;
      }
      if (period === 'pick_month' && pickedMonth) {
        const [yStr, mStr] = pickedMonth.split('-');
        return d.getFullYear() === parseInt(yStr, 10) && d.getMonth() === parseInt(mStr, 10) - 1;
      }
      if (period === 'current_year') {
        return d.getFullYear() === currentYear;
      }
      if (period === 'fy_current') {
        return d >= fyStartDate && d <= fyEndDate;
      }
      if (period === 'custom') {
        if (customStart) {
          const s = new Date(customStart);
          s.setHours(0, 0, 0, 0);
          if (d < s) return false;
        }
        if (customEnd) {
          const e = new Date(customEnd);
          e.setHours(23, 59, 59, 999);
          if (d > e) return false;
        }
        return true;
      }
      return true;
    });
  }, [orders, period, pickedMonth, customStart, customEnd, currentYear, currentMonth]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    (products || []).forEach(p => {
      if (p?.category) set.add(p.category);
    });
    return ['all', ...Array.from(set)];
  }, [products]);

  const productById = useMemo(() => {
    const map = new Map<string, ProductItem>();
    (products || []).forEach(p => {
      if (p?.id) map.set(p.id, p);
    });
    return map;
  }, [products]);

  const productByName = useMemo(() => {
    const map = new Map<string, ProductItem>();
    (products || []).forEach(p => {
      if (p?.nameGu) map.set(p.nameGu.trim().toLowerCase(), p);
      if (p?.nameEn) map.set(p.nameEn.trim().toLowerCase(), p);
    });
    return map;
  }, [products]);

  const findProduct = (productId?: string, name?: string): ProductItem | undefined => {
    if (productId && productById.has(productId)) return productById.get(productId);
    if (name) {
      const k = name.trim().toLowerCase();
      if (productByName.has(k)) return productByName.get(k);
    }
    return undefined;
  };

  // Sales Rows (Customer + Mobile + Items + Profit)
  const salesRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return validOrders
      .map(o => {
        const items = Array.isArray(o.items) ? o.items : [];
        let costTotal = 0;
        let qtyTotal = 0;
        const itemsSummary = items
          .map(it => {
            const qty = Number(it.qty) || 0;
            const rate = Number(it.price) || 0;
            const prod = findProduct(it.productId, it.name);
            const isLoose = Boolean(it.isLoose || (it.name && String(it.name).includes('(છૂટક)')));
            const boxPacking = prod?.boxPackingQty || 10;
            const snapshotCost = Number(it.costPrice) || 0;
            const unitCost = snapshotCost > 0
              ? snapshotCost
              : prod && Number(prod.costPrice) > 0
                ? (isLoose
                    ? (typeof prod.looseCostPrice === 'number' && prod.looseCostPrice > 0 ? prod.looseCostPrice : Number(prod.costPrice) / boxPacking)
                    : Number(prod.costPrice))
                : 0;
            costTotal += unitCost * qty;
            qtyTotal += qty;
            return `${it.name || 'Item'} × ${qty} (₹${rate})`;
          })
          .join(', ');
        const total = Number(o.total) || 0;
        const discountAmt = Number(o.discount) || 0;
        const profit = o.profit !== undefined && !isNaN(Number(o.profit))
          ? Number(o.profit)
          : total - costTotal - discountAmt;
        return {
          id: o.id,
          invoiceNo: o.invoiceNo || o.id,
          date: o.date || '',
          customerName: o.customerName || 'ગ્રાહક',
          mobile: o.mobile || '-',
          orderType: o.orderType === 'online' ? 'ઓનલાઇન' : 'કાઉન્ટર',
          paymentMode: o.paymentMode || '-',
          paymentStatus: o.paymentStatus || '-',
          itemsSummary,
          qtyTotal,
          total,
          costTotal,
          profit
        };
      })
      .filter(r => {
        if (!q) return true;
        return (
          r.invoiceNo.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q) ||
          r.mobile.toLowerCase().includes(q) ||
          r.itemsSummary.toLowerCase().includes(q)
        );
      });
  }, [validOrders, searchQuery, productById, productByName]);

  // Product-wise Aggregation + Bazaar Sheet Rows
  const productReportRows = useMemo(() => {
    interface AggRow {
      key: string;
      name: string;
      category: string;
      unit: string;
      isService: boolean;
      currentStock: number;
      costPrice: number;
      salePrice: number;
      soldQty: number;
      soldRevenue: number;
      soldPriceWeightedSum: number;
      billCount: number;
    }

    const map = new Map<string, AggRow>();

    // Seed all current products so unsold & low-stock items also appear on Bazaar Sheet!
    (products || []).forEach(p => {
      if (!p || !p.id) return;
      const isService = Boolean(p.isService || p.stock === 'સેવા');
      map.set(p.id, {
        key: p.id,
        name: p.nameGu || p.nameEn || p.id,
        category: p.category || 'જનરલ',
        unit: p.unit || 'નંગ',
        isService,
        currentStock: getStockNumber(p.stock, isService),
        costPrice: Number(p.costPrice) || 0,
        salePrice: Number(p.price || p.mrp) || 0,
        soldQty: 0,
        soldRevenue: 0,
        soldPriceWeightedSum: 0,
        billCount: 0
      });
    });

    validOrders.forEach(o => {
      const seenInOrder = new Set<string>();
      (o.items || []).forEach(it => {
        if (!it) return;
        const prod = findProduct(it.productId, it.name);
        const isLoose = Boolean(it.isLoose || (it.name && String(it.name).includes('(છૂટક)')));
        const key = prod?.id
          ? (isLoose ? `${prod.id}__loose` : prod.id)
          : `custom:${(it.name || 'Item').trim().toLowerCase()}`;
        const qty = Number(it.qty) || 0;
        const rate = Number(it.price) || 0;
        const boxPacking = prod?.boxPackingQty || 10;
        const snapshotCost = Number(it.costPrice) || 0;
        const effectiveCost = snapshotCost > 0
          ? snapshotCost
          : prod && Number(prod.costPrice) > 0
            ? (isLoose
                ? (typeof prod.looseCostPrice === 'number' && prod.looseCostPrice > 0 ? prod.looseCostPrice : Number(prod.costPrice) / boxPacking)
                : Number(prod.costPrice))
            : 0;

        if (!map.has(key)) {
          map.set(key, {
            key,
            name: it.name || prod?.nameGu || 'Item',
            category: prod?.category || 'અન્ય',
            unit: it.unit || prod?.unit || 'નંગ',
            isService: false,
            currentStock: 0,
            costPrice: effectiveCost,
            salePrice: rate,
            soldQty: 0,
            soldRevenue: 0,
            soldPriceWeightedSum: 0,
            billCount: 0
          });
        }
        const row = map.get(key)!;
        row.soldQty += qty;
        row.soldRevenue += qty * rate;
        row.soldPriceWeightedSum += qty * rate;
        if (!seenInOrder.has(key)) {
          row.billCount += 1;
          seenInOrder.add(key);
        }
      });
    });

    const q = searchQuery.trim().toLowerCase();
    let list = Array.from(map.values()).map(r => {
      const avgSoldRate = r.soldQty > 0 ? r.soldPriceWeightedSum / r.soldQty : r.salePrice;
      const estimatedCost = r.soldQty * r.costPrice;
      const profit = r.costPrice > 0 ? r.soldRevenue - estimatedCost : 0;
      const marginPerUnit = avgSoldRate - r.costPrice;
      const status: 'out' | 'low' | 'ok' | 'service' = r.isService
        ? 'service'
        : r.currentStock <= 0
          ? 'out'
          : r.currentStock <= 5
            ? 'low'
            : 'ok';
      return {
        ...r,
        avgSoldRate,
        estimatedCost,
        profit,
        marginPerUnit,
        status
      };
    });

    if (selectedCategory !== 'all') {
      list = list.filter(r => r.category === selectedCategory);
    }
    if (q) {
      list = list.filter(
        r =>
          r.name.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.key.toLowerCase().includes(q)
      );
    }

    if (activeTab === 'bazaar') {
      if (bazaarFilter === 'sold_only') list = list.filter(r => r.soldQty > 0);
      if (bazaarFilter === 'low_stock') list = list.filter(r => !r.isService && r.currentStock <= 5);
    }

    list.sort((a, b) => {
      if (productSort === 'sold_desc') {
        if (b.soldQty !== a.soldQty) return b.soldQty - a.soldQty;
        return a.name.localeCompare(b.name);
      }
      if (productSort === 'stock_asc') {
        if (a.isService !== b.isService) return a.isService ? 1 : -1;
        if (a.currentStock !== b.currentStock) return a.currentStock - b.currentStock;
        return b.soldQty - a.soldQty;
      }
      return a.name.localeCompare(b.name);
    });

    return list;
  }, [products, validOrders, searchQuery, selectedCategory, activeTab, bazaarFilter, productSort, productById, productByName]);

  // KPI totals
  const totalSalesAmount = salesRows.reduce((s, r) => s + r.total, 0);
  const totalSalesQty = productReportRows.reduce((s, r) => s + r.soldQty, 0);
  const totalSalesProfit = salesRows.reduce((s, r) => s + r.profit, 0);
  const totalCurrentStockUnits = products.reduce(
    (s, p) => s + getStockNumber(p.stock, Boolean(p.isService || p.stock === 'સેવા')),
    0
  );
  const totalStockCostValue = products.reduce(
    (s, p) => s + getStockNumber(p.stock, Boolean(p.isService || p.stock === 'સેવા')) * (Number(p.costPrice) || 0),
    0
  );

  if (!isOpen) return null;

  const safeDateStr = new Date().toISOString().slice(0, 10);

  const buildSalesSheet = () =>
    salesRows.map((r, i) => ({
      'ક્રમ': i + 1,
      'બિલ નં.': r.invoiceNo,
      'તારીખ': r.date,
      'ગ્રાહકનું નામ': r.customerName,
      'મોબાઈલ નં.': r.mobile,
      'પ્રકાર': r.orderType,
      'વેચેલ વસ્તુઓ (નામ × નંગ × ભાવ)': r.itemsSummary,
      'કુલ નંગ': r.qtyTotal,
      'પેમેન્ટ મોડ': r.paymentMode,
      'સ્ટેટસ': r.paymentStatus,
      'વેચાણ રકમ (₹)': Number(fmtFixed(r.total, 2)),
      'ખરીદ કિંમત (₹)': Number(fmtFixed(r.costTotal, 2)),
      'અંદાજિત નફો (₹)': Number(fmtFixed(r.profit, 2))
    }));

  const buildProductsSheet = () =>
    productReportRows.map((r, i) => ({
      'ક્રમ': i + 1,
      'વસ્તુનું નામ': r.name,
      'કેટેગરી': r.category,
      'એકમ': r.unit,
      'કેટલી વેચાઈ (Qty)': r.soldQty,
      'હાલનો સ્ટોક': r.isService ? 'સેવા' : r.currentStock,
      'ખરીદ ભાવ / કેટલામાં આવી (₹)': safeNum(r.costPrice),
      'વેચાણ ભાવ / કેટલામાં વેચી (₹)': Number(fmtFixed(r.avgSoldRate, 2)),
      'નફો / નંગ (₹)': safeNum(r.costPrice) > 0 ? Number(fmtFixed(r.marginPerUnit, 2)) : 0,
      'કુલ વેચાણ રકમ (₹)': Number(fmtFixed(r.soldRevenue, 2)),
      'કુલ નફો (₹)': Number(fmtFixed(r.profit, 2)),
      'સ્થિતિ': r.status === 'service' ? 'સેવા' : r.status === 'out' ? 'ખલાસ (લાવો)' : r.status === 'low' ? 'ઓછો સ્ટોક' : 'હાજર'
    }));

  const buildBazaarSheet = () =>
    productReportRows.map((r, i) => {
      const base: Record<string, any> = {
        'ક્રમ': i + 1,
        'વસ્તુનું નામ': r.name,
        'કેટેગરી': r.category,
        'વેચાયેલ નંગ': r.soldQty,
        'હાલનો સ્ટોક': r.isService ? 'સેવા' : r.currentStock
      };
      if (showCostOnPrint) {
        base['ખરીદ ભાવ (આવી ₹)'] = safeNum(r.costPrice);
      }
      base['વેચાણ ભાવ (વેચી ₹)'] = Number(fmtFixed(r.avgSoldRate, 2));
      if (showCostOnPrint) {
        base['નફો / નંગ (₹)'] = safeNum(r.costPrice) > 0 ? Number(fmtFixed(r.marginPerUnit, 2)) : '';
      }
      if (showBlankMarketCols) {
        base['લાવવાના નંગ'] = '';
        base['બજાર નવો ભાવ (₹)'] = '';
      }
      return base;
    });

  const handleExportCurrentExcel = () => {
    try {
      const wb = XLSX.utils.book_new();
      if (activeTab === 'sales') {
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(buildSalesSheet()), 'વેચાણ હિસાબ');
      } else if (activeTab === 'products') {
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(buildProductsSheet()), 'વસ્તુવાર વેચાણ');
      } else {
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(buildBazaarSheet()), 'બજાર ખરીદી શીટ');
      }
      XLSX.writeFile(wb, `${storeFileSlug}_${activeTab}_${safeDateStr}.xlsx`);
      showToast('📊 Excel ફાઈલ સફળતાપૂર્વક ડાઉનલોડ થઈ ગઈ!');
    } catch (e) {
      console.error(e);
      showToast('❌ Excel ડાઉનલોડમાં ભૂલ આવી.');
    }
  };

  const handleExportFullWorkbook = () => {
    try {
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(buildSalesSheet()), 'વેચાણ હિસાબ');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(buildProductsSheet()), 'વસ્તુવાર વેચાણ');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(buildBazaarSheet()), 'બજાર ખરીદી શીટ');
      XLSX.writeFile(wb, `${storeFileSlug}_Full_Report_${safeDateStr}.xlsx`);
      showToast('📊 બધા ૩ રિપોર્ટ એકસાથે Excel માં ડાઉનલોડ થયા!');
    } catch (e) {
      console.error(e);
      showToast('❌ Excel ડાઉનલોડમાં ભૂલ આવી.');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="report-print-overlay fixed inset-0 z-[9999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="report-print-card bg-white w-full max-w-6xl max-h-[94vh] rounded-3xl shadow-2xl border-4 border-indigo-700 overflow-hidden flex flex-col">

        {/* Top Modal Header (Hidden on Print) */}
        <div className="no-print bg-gradient-to-r from-[#0B1E48] via-indigo-900 to-blue-950 text-white p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-400 text-black flex items-center justify-center text-xl font-black shadow">
              📑
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-xl font-black">વેચાણ હિસાબ & બજાર ખરીદી રિપોર્ટ</h2>
                <span className="bg-amber-400 text-black text-[10px] font-black px-2 py-0.5 rounded-full">
                  {storeLabel}
                </span>
              </div>
              <p className="text-xs text-blue-200 font-bold">
                માસિક/વાર્ષિક ગ્રાહક હિસાબ • કઈ વસ્તુ કેટલી વેચાઈ • બજારમાં લઈ જવા A4 પ્રિન્ટ શીટ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleExportFullWorkbook}
              className="bg-emerald-500 hover:bg-emerald-600 text-black px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>બધા ૩ Excel</span>
            </button>
            <button
              type="button"
              onClick={handleExportCurrentExcel}
              className="bg-white/15 hover:bg-white/25 text-white px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer border border-white/20"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
              <span>આ શીટ Excel</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="bg-orange-500 hover:bg-orange-600 text-black px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow"
            >
              <Printer className="w-4 h-4" />
              <span>A4 પ્રિન્ટ</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip (Hidden on Print) */}
        <div className="no-print grid grid-cols-2 sm:grid-cols-5 gap-2 p-2.5 bg-neutral-100 border-b border-neutral-200 text-center text-xs">
          <div className="bg-white rounded-xl p-2 border">
            <span className="text-[10px] font-bold text-neutral-500 block">કુલ બિલ ({periodLabel})</span>
            <span className="text-sm sm:text-base font-black text-blue-900">{salesRows.length}</span>
          </div>
          <div className="bg-white rounded-xl p-2 border">
            <span className="text-[10px] font-bold text-neutral-500 block">કુલ વેચાણ</span>
            <span className="text-sm sm:text-base font-black text-emerald-700">₹{fmtFixed(totalSalesAmount, 0)}</span>
          </div>
          <div className="bg-white rounded-xl p-2 border">
            <span className="text-[10px] font-bold text-neutral-500 block">વેચાયેલ નંગ</span>
            <span className="text-sm sm:text-base font-black text-amber-700">{totalSalesQty}</span>
          </div>
          <div className="bg-white rounded-xl p-2 border">
            <span className="text-[10px] font-bold text-neutral-500 block">અંદાજિત નફો</span>
            <span className="text-sm sm:text-base font-black text-indigo-700">₹{fmtFixed(totalSalesProfit, 0)}</span>
          </div>
          <div className="bg-white rounded-xl p-2 border col-span-2 sm:col-span-1">
            <span className="text-[10px] font-bold text-neutral-500 block">હાજર સ્ટોક ({products.length})</span>
            <span className="text-sm sm:text-base font-black text-neutral-900">{totalCurrentStockUnits} નંગ</span>
          </div>
        </div>

        {/* Report Tabs (Hidden on Print) */}
        <div className="no-print flex items-center gap-1.5 px-3 pt-2.5 pb-2 bg-white border-b border-neutral-200 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('sales')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'sales'
                ? 'bg-blue-900 text-white shadow'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>📅 વેચાણ હિસાબ (ગ્રાહક + વસ્તુ)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'products'
                ? 'bg-emerald-700 text-white shadow'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>📦 વસ્તુવાર વેચાણ (નવો સ્ટોક)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bazaar')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'bazaar'
                ? 'bg-orange-500 text-black shadow'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>🛍️ બજાર પ્રિન્ટ શીટ (Market Sheet)</span>
          </button>
        </div>

        {/* Period & Filter Controls (Hidden on Print) */}
        <div className="no-print p-3 bg-neutral-50 border-b border-neutral-200 space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-black text-neutral-700 flex items-center gap-1 mr-1">
              <Calendar className="w-3.5 h-3.5 text-indigo-700" /> સમયગાળો:
            </span>
            {(
              [
                ['today', 'આજ'],
                ['current_month', 'આ મહિનો'],
                ['last_month', 'ગયો મહિનો'],
                ['pick_month', 'મહિનો પસંદ'],
                ['current_year', 'આ વર્ષ'],
                ['fy_current', 'FY વર્ષ'],
                ['custom', 'તારીખ મુજબ'],
                ['all', 'બધા']
              ] as Array<[PeriodFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer border ${
                  period === key
                    ? 'bg-indigo-700 text-white border-indigo-700'
                    : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-100'
                }`}
              >
                {label}
              </button>
            ))}

            {period === 'pick_month' && (
              <input
                type="month"
                value={pickedMonth}
                onChange={(e) => setPickedMonth(e.target.value)}
                className="px-2 py-1 border border-indigo-400 rounded-lg text-xs font-bold bg-white"
              />
            )}

            {period === 'custom' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="px-2 py-1 border border-indigo-400 rounded-lg text-xs font-bold bg-white"
                />
                <span className="text-xs font-black">થી</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="px-2 py-1 border border-indigo-400 rounded-lg text-xs font-bold bg-white"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 justify-between">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === 'sales'
                    ? 'ગ્રાહકનું નામ, મોબાઈલ, બિલ નં. કે વસ્તુ...'
                    : 'વસ્તુનું નામ કે કેટેગરી શોધો...'
                }
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-neutral-300 bg-white text-xs font-bold focus:outline-none focus:border-indigo-500"
              />
            </div>

            {activeTab !== 'sales' && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-neutral-300 bg-white text-xs font-bold"
                >
                  {categories.map(cat => (
                    <option key={cat} value={cat}>
                      {cat === 'all' ? 'બધી કેટેગરી' : cat}
                    </option>
                  ))}
                </select>

                <select
                  value={productSort}
                  onChange={(e) => setProductSort(e.target.value as ProductSort)}
                  className="px-2.5 py-1.5 rounded-xl border border-neutral-300 bg-white text-xs font-bold"
                >
                  <option value="sold_desc">સૌથી વધુ વેચાયેલ પહેલા</option>
                  <option value="stock_asc">ઓછો સ્ટોક પહેલા</option>
                  <option value="name_asc">નામ મુજબ (A–Z)</option>
                </select>

                {activeTab === 'bazaar' && (
                  <>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          ['all', 'બધી વસ્તુઓ'],
                          ['sold_only', 'ફક્ત વેચાયેલી'],
                          ['low_stock', 'ઓછો/0 સ્ટોક']
                        ] as Array<[BazaarFilter, string]>
                      ).map(([k, lbl]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setBazaarFilter(k)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer border ${
                            bazaarFilter === k
                              ? 'bg-orange-500 text-black border-orange-600'
                              : 'bg-white text-neutral-700 border-neutral-300'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>

                    <label className="flex items-center gap-1 text-[11px] font-black text-neutral-800 cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-neutral-300">
                      <input
                        type="checkbox"
                        checked={showCostOnPrint}
                        onChange={(e) => setShowCostOnPrint(e.target.checked)}
                      />
                      <span>ખરીદ ભાવ બતાવો</span>
                    </label>

                    <label className="flex items-center gap-1 text-[11px] font-black text-neutral-800 cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-neutral-300">
                      <input
                        type="checkbox"
                        checked={showBlankMarketCols}
                        onChange={(e) => setShowBlankMarketCols(e.target.checked)}
                      />
                      <span>બજાર લખવા ખાલી ખાના</span>
                    </label>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Printable Report Content */}
        <div id="printable-report-area" className="flex-1 overflow-y-auto p-3 sm:p-4 bg-white">
          {/* Print Header (Visible cleanly on print and subtle preview) */}
          <div className="mb-3 pb-2 border-b-2 border-black flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-black">
                {storeSettings.storeNameGu || storeSettings.storeNameEn} — {storeLabel}
              </h3>
              <p className="text-[11px] font-bold text-neutral-700">
                {activeTab === 'sales'
                  ? '📅 વેચાણ હિસાબ (ગ્રાહકનું નામ, મોબાઈલ નંબર અને વસ્તુ વિગત)'
                  : activeTab === 'products'
                    ? '📦 વસ્તુવાર વેચાણ & નવો સ્ટોક લાવવાનો રિપોર્ટ'
                    : '🛍️ બજાર ખરીદી & ભાવ સરખામણી શીટ (Market Purchase Sheet)'}
                {' • '}સમયગાળો: {periodLabel}
              </p>
            </div>
            <div className="text-right text-[11px] font-bold text-neutral-700">
              <div>તારીખ: {now.toLocaleDateString('en-GB')}</div>
              <div>
                કુલ વસ્તુઓ: {activeTab === 'sales' ? salesRows.length : productReportRows.length} | કુલ સ્ટોક મૂલ્ય: ₹{fmtFixed(totalStockCostValue, 0)}
              </div>
            </div>
          </div>

          {/* TAB 1: SALES REPORT */}
          {activeTab === 'sales' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse border border-neutral-400 text-[11px]">
                <thead>
                  <tr className="bg-neutral-900 text-white">
                    <th className="p-2 border border-neutral-400 text-center w-8">#</th>
                    <th className="p-2 border border-neutral-400 whitespace-nowrap">બિલ નં.</th>
                    <th className="p-2 border border-neutral-400 whitespace-nowrap">તારીખ</th>
                    <th className="p-2 border border-neutral-400">ગ્રાહકનું નામ</th>
                    <th className="p-2 border border-neutral-400 whitespace-nowrap">મોબાઈલ</th>
                    <th className="p-2 border border-neutral-400">વેચેલ વસ્તુઓ (નામ × નંગ × ભાવ)</th>
                    <th className="p-2 border border-neutral-400 text-center">પેમેન્ટ</th>
                    <th className="p-2 border border-neutral-400 text-right whitespace-nowrap">કુલ રકમ</th>
                    <th className="p-2 border border-neutral-400 text-right whitespace-nowrap">નફો</th>
                  </tr>
                </thead>
                <tbody>
                  {salesRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center py-10 text-neutral-500 font-bold">
                        આ સમયગાળા માટે કોઈ વેચાણ બિલ મળ્યું નથી.
                      </td>
                    </tr>
                  ) : (
                    salesRows.map((r, i) => (
                      <tr key={r.id || r.invoiceNo} className="hover:bg-blue-50/40">
                        <td className="p-1.5 border border-neutral-300 text-center font-bold">{i + 1}</td>
                        <td className="p-1.5 border border-neutral-300 font-mono font-black whitespace-nowrap">
                          {r.invoiceNo}
                        </td>
                        <td className="p-1.5 border border-neutral-300 whitespace-nowrap">{r.date}</td>
                        <td className="p-1.5 border border-neutral-300 font-black">{r.customerName}</td>
                        <td className="p-1.5 border border-neutral-300 font-mono whitespace-nowrap">{r.mobile}</td>
                        <td className="p-1.5 border border-neutral-300">{r.itemsSummary}</td>
                        <td className="p-1.5 border border-neutral-300 text-center whitespace-nowrap">
                          {r.paymentMode} ({r.orderType})
                        </td>
                        <td className="p-1.5 border border-neutral-300 text-right font-black whitespace-nowrap">
                          ₹{fmtFixed(r.total)}
                        </td>
                        <td className="p-1.5 border border-neutral-300 text-right font-bold text-emerald-800 whitespace-nowrap">
                          ₹{fmtFixed(r.profit)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {salesRows.length > 0 && (
                  <tfoot>
                    <tr className="bg-neutral-100 font-black">
                      <td colSpan={7} className="p-2 border border-neutral-400 text-right">
                        કુલ સરવાળો ({salesRows.length} બિલ):
                      </td>
                      <td className="p-2 border border-neutral-400 text-right">
                        ₹{fmtFixed(totalSalesAmount)}
                      </td>
                      <td className="p-2 border border-neutral-400 text-right text-emerald-800">
                        ₹{fmtFixed(totalSalesProfit)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}

          {/* TAB 2: PRODUCT-WISE SALES REPORT */}
          {activeTab === 'products' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse border border-neutral-400 text-[11px]">
                <thead>
                  <tr className="bg-emerald-900 text-white">
                    <th className="p-2 border border-neutral-400 text-center w-8">#</th>
                    <th className="p-2 border border-neutral-400">વસ્તુનું નામ</th>
                    <th className="p-2 border border-neutral-400">કેટેગરી</th>
                    <th className="p-2 border border-neutral-400 text-center">કેટલી વેચાઈ</th>
                    <th className="p-2 border border-neutral-400 text-center">હાલનો સ્ટોક</th>
                    <th className="p-2 border border-neutral-400 text-right">ખરીદ ભાવ</th>
                    <th className="p-2 border border-neutral-400 text-right">વેચાણ ભાવ</th>
                    <th className="p-2 border border-neutral-400 text-right">કુલ વેચાણ</th>
                    <th className="p-2 border border-neutral-400 text-right">નફો</th>
                    <th className="p-2 border border-neutral-400 text-center">સ્થિતિ</th>
                  </tr>
                </thead>
                <tbody>
                  {productReportRows.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="text-center py-10 text-neutral-500 font-bold">
                        કોઈ વસ્તુ મળી નથી.
                      </td>
                    </tr>
                  ) : (
                    productReportRows.map((r, i) => (
                      <tr key={r.key} className="hover:bg-emerald-50/40">
                        <td className="p-1.5 border border-neutral-300 text-center font-bold">{i + 1}</td>
                        <td className="p-1.5 border border-neutral-300 font-black">{r.name}</td>
                        <td className="p-1.5 border border-neutral-300">{r.category}</td>
                        <td className="p-1.5 border border-neutral-300 text-center font-black text-blue-900">
                          {r.soldQty} {r.unit}
                        </td>
                        <td className="p-1.5 border border-neutral-300 text-center font-black">
                          {r.isService ? 'સેવા' : `${r.currentStock} ${r.unit}`}
                        </td>
                        <td className="p-1.5 border border-neutral-300 text-right font-mono">
                          ₹{fmtFixed(r.costPrice)}
                        </td>
                        <td className="p-1.5 border border-neutral-300 text-right font-mono">
                          ₹{fmtFixed(r.avgSoldRate)}
                        </td>
                        <td className="p-1.5 border border-neutral-300 text-right font-black">
                          ₹{fmtFixed(r.soldRevenue)}
                        </td>
                        <td className="p-1.5 border border-neutral-300 text-right font-bold text-emerald-800">
                          ₹{fmtFixed(r.profit)}
                        </td>
                        <td className="p-1.5 border border-neutral-300 text-center font-black whitespace-nowrap">
                          {r.status === 'service'
                            ? 'સેવા'
                            : r.status === 'out'
                              ? 'ખલાસ (લાવો)'
                              : r.status === 'low'
                                ? 'ઓછો સ્ટોક'
                                : 'હાજર'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 3: BAZAAR PURCHASE & RATE COMPARISON PRINT SHEET */}
          {activeTab === 'bazaar' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse border-2 border-black text-[11px] text-black">
                <thead>
                  <tr className="bg-neutral-200 text-black font-black">
                    <th className="p-1.5 border border-black text-center w-8">#</th>
                    <th className="p-1.5 border border-black">વસ્તુનું નામ (Item Name)</th>
                    <th className="p-1.5 border border-black text-center w-16">વેચાયેલ</th>
                    <th className="p-1.5 border border-black text-center w-16">હાલ સ્ટોક</th>
                    {showCostOnPrint && (
                      <th className="p-1.5 border border-black text-right w-20">ખરીદ ભાવ (આવી)</th>
                    )}
                    <th className="p-1.5 border border-black text-right w-20">વેચાણ ભાવ (વેચી)</th>
                    {showCostOnPrint && (
                      <th className="p-1.5 border border-black text-right w-16">નફો/નંગ</th>
                    )}
                    {showBlankMarketCols && (
                      <>
                        <th className="p-1.5 border border-black text-center w-20">લાવવાના નંગ</th>
                        <th className="p-1.5 border border-black text-center w-24">બજાર નવો ભાવ</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {productReportRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="text-center py-10 text-neutral-600 font-bold border border-black"
                      >
                        આ ફિલ્ટર માટે કોઈ વસ્તુ મળી નથી.
                      </td>
                    </tr>
                  ) : (
                    productReportRows.map((r, i) => (
                      <tr key={r.key} className={r.status === 'out' || r.status === 'low' ? 'bg-neutral-50' : ''}>
                        <td className="p-1.5 border border-black text-center font-bold">{i + 1}</td>
                        <td className="p-1.5 border border-black font-bold">
                          {r.name}
                          <span className="text-[9px] text-neutral-600 ml-1">({r.category})</span>
                        </td>
                        <td className="p-1.5 border border-black text-center font-black">
                          {r.soldQty}
                        </td>
                        <td className="p-1.5 border border-black text-center font-black">
                          {r.isService ? 'સેવા' : r.currentStock}
                        </td>
                        {showCostOnPrint && (
                          <td className="p-1.5 border border-black text-right font-mono font-bold">
                            ₹{fmtFixed(r.costPrice, 0)}
                          </td>
                        )}
                        <td className="p-1.5 border border-black text-right font-mono font-bold">
                          ₹{fmtFixed(r.avgSoldRate, 0)}
                        </td>
                        {showCostOnPrint && (
                          <td className="p-1.5 border border-black text-right font-mono">
                            {safeNum(r.costPrice) > 0 ? `₹${fmtFixed(r.marginPerUnit, 0)}` : '-'}
                          </td>
                        )}
                        {showBlankMarketCols && (
                          <>
                            <td className="p-1.5 border border-black h-7"></td>
                            <td className="p-1.5 border border-black h-7"></td>
                          </>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <div className="mt-4 pt-2 border-t border-black flex items-center justify-between text-[11px] font-bold">
                <span>નોંધ: _______________________________________________________________</span>
                <span>સહી: ___________________</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
