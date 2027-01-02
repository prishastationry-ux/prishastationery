import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ProductItem } from '../types';
import { fmtFixed, safeNum } from '../lib/numberUtils';
import {
  Search,
  X,
  Plus,
  Minus,
  ShoppingBag,
  Trash2,
  CheckCircle2,
  Package,
  AlertTriangle,
  Printer,
  Eye,
  Receipt
} from 'lucide-react';

export interface PosBillItemEntry {
  id: string;
  product?: ProductItem;
  name: string;
  qty: number;
  price: number;
  unit: string;
}

interface PosProductPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: ProductItem[];
  billItems: PosBillItemEntry[];
  onAddProduct: (product: ProductItem, qty?: number, isLoose?: boolean) => void;
  onSetProductQty: (product: ProductItem, qty: number, isLoose?: boolean) => void;
  onUpdateItemPrice: (index: number, price: number) => void;
  onSetItemQtyIndex: (index: number, qty: number) => void;
  onRemoveProduct: (productId: string) => void;
  onRemoveItemIndex: (index: number) => void;
  onAddCustomItem: (name: string, price: number, qty: number, unit: string) => void;
  onClearBill: () => void;
  customerName: string;
  setCustomerName: (v: string) => void;
  customerMobile: string;
  setCustomerMobile: (v: string) => void;
  paymentMode: 'Cash' | 'UPI' | 'બાકી (Credit)' | 'Online';
  setPaymentMode: (m: 'Cash' | 'UPI' | 'બાકી (Credit)' | 'Online') => void;
  discount: number;
  setDiscount: (v: number) => void;
  discountType: 'rs' | 'pct';
  setDiscountType: (t: 'rs' | 'pct') => void;
  discountNote: string;
  setDiscountNote: (v: string) => void;
  onGenerateBill: () => void;
  showToast: (msg: string) => void;
  storeLabel?: string;
}

type StockFilterMode = 'all' | 'in_stock' | 'low_stock' | 'in_bill';

export const PosProductPickerModal: React.FC<PosProductPickerModalProps> = ({
  isOpen,
  onClose,
  products,
  billItems,
  onAddProduct,
  onSetProductQty,
  onUpdateItemPrice,
  onSetItemQtyIndex,
  onRemoveProduct,
  onRemoveItemIndex,
  onAddCustomItem,
  onClearBill,
  customerName,
  setCustomerName,
  customerMobile,
  setCustomerMobile,
  paymentMode,
  setPaymentMode,
  discount,
  setDiscount,
  discountType,
  setDiscountType,
  discountNote,
  setDiscountNote,
  onGenerateBill,
  showToast,
  storeLabel = 'Prisha Stationery'
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<StockFilterMode>('all');
  const [showCustomRow, setShowCustomRow] = useState(false);
  const [showMobileBillSheet, setShowMobileBillSheet] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [customUnit, setCustomUnit] = useState('નંગ');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        searchRef.current?.focus();
      }, 60);
    } else {
      setShowCustomRow(false);
      setShowMobileBillSheet(false);
    }
  }, [isOpen]);

  // Master product code map (#001 to #250)
  const productCodeMap = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p, idx) => {
      if (!p) return;
      const code = p.itemCode?.trim() || (p.itemCodeNum ? String(p.itemCodeNum).padStart(3, '0') : (p.orderIdx ? String(p.orderIdx).padStart(3, '0') : String(idx + 1).padStart(3, '0')));
      map.set(p.id, code);
    });
    return map;
  }, [products]);

  // Maps for regular and loose bill items
  const billItemMaps = useMemo(() => {
    const regularMap = new Map<string, PosBillItemEntry>();
    const looseMap = new Map<string, PosBillItemEntry>();
    billItems.forEach(item => {
      const pid = item.product?.id || (item.id.includes('-loose') ? item.id.replace('-loose', '') : item.id);
      if (item.name.includes('(છૂટક)') || item.id.includes('-loose')) {
        looseMap.set(pid, item);
      } else {
        regularMap.set(pid, item);
      }
    });
    return { regularMap, looseMap };
  }, [billItems]);

  // Categories sorted Alphabetically (ABCD ક્રમ) with product counts
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach(p => {
      if (!p || !p.category) return;
      counts.set(p.category, (counts.get(p.category) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0], 'en', { sensitivity: 'base' }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cleanCodeQ = q.replace(/^#/, '').trim();
    return products.filter(p => {
      if (!p) return false;
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;

      const isService = Boolean(p.isService) || p.stock === 'સેવા';
      const stockNum = typeof p.stock === 'number' ? p.stock : Number(p.stock);
      const hasNumericStock = !isService && !isNaN(stockNum);

      if (stockFilter === 'in_stock' && hasNumericStock && stockNum <= 0) return false;
      if (stockFilter === 'low_stock' && (!hasNumericStock || stockNum <= 0 || stockNum > (p.minStockAlert || 5))) return false;
      if (stockFilter === 'in_bill' && !billItemMaps.regularMap.has(p.id) && !billItemMaps.looseMap.has(p.id)) return false;

      if (!q) return true;
      const pCode = productCodeMap.get(p.id) || '';
      return (
        (p.nameGu || '').toLowerCase().includes(q) ||
        (p.nameEn || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.id || '').toLowerCase().includes(q) ||
        (p.badge || '').toLowerCase().includes(q) ||
        pCode.toLowerCase() === cleanCodeQ ||
        pCode.toLowerCase().includes(cleanCodeQ) ||
        `#${pCode}`.toLowerCase() === q
      );
    });
  }, [products, searchQuery, selectedCategory, stockFilter, billItemMaps, productCodeMap]);

  const billTotalQty = useMemo(
    () => billItems.reduce((sum, i) => sum + (Number(i.qty) || 0), 0),
    [billItems]
  );

  const billSubtotal = useMemo(
    () => Number(fmtFixed(billItems.reduce((sum, i) => sum + safeNum(i.price) * safeNum(i.qty), 0))),
    [billItems]
  );

  const rawDiscountRs = discountType === 'pct'
    ? (billSubtotal * Math.max(0, safeNum(discount))) / 100
    : Math.max(0, safeNum(discount));
  const actualDiscountRs = Number(fmtFixed(Math.min(billSubtotal, rawDiscountRs)));
  const finalPayable = Math.max(0, Number(fmtFixed(billSubtotal - actualDiscountRs)));
  const grossProfit = useMemo(() => {
    return billItems.reduce((s, i) => {
      if (i.product && typeof i.product.costPrice === 'number' && i.product.costPrice > 0) {
        const isLoose = i.id.includes('-loose') || i.name.includes('(છૂટક)');
        const boxPacking = safeNum(i.product.boxPackingQty, 10) || 10;
        const effectiveCost = isLoose
          ? (typeof i.product.looseCostPrice === 'number' && i.product.looseCostPrice > 0
              ? i.product.looseCostPrice
              : i.product.costPrice / boxPacking)
          : i.product.costPrice;
        return s + ((safeNum(i.price) - effectiveCost) * safeNum(i.qty));
      }
      return s + (safeNum(i.price) * safeNum(i.qty) * 0.1);
    }, 0);
  }, [billItems]);
  const netBillProfit = Number(fmtFixed(grossProfit - actualDiscountRs));

  if (!isOpen) return null;

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const code = searchQuery.trim();
      if (!code) return;
      const cleanCode = code.replace(/^#/, '').trim();
      const exactMatch = products.find(
        (p, idx) =>
          p.barcode === code ||
          p.id === code ||
          productCodeMap.get(p.id) === cleanCode ||
          (p.itemCode && p.itemCode.trim() === code) ||
          String(idx + 1) === cleanCode ||
          String(idx + 1).padStart(3, '0') === cleanCode
      );
      if (exactMatch) {
        onAddProduct(exactMatch, 1, false);
        setSearchQuery('');
        return;
      }
      if (filteredProducts.length === 1) {
        onAddProduct(filteredProducts[0], 1, false);
        setSearchQuery('');
      }
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) {
      showToast('⚠️ કૃપા કરીને વસ્તુનું નામ લખો!');
      return;
    }
    const price = Math.max(0, parseFloat(customPrice) || 0);
    const qty = Math.max(1, parseInt(customQty, 10) || 1);
    onAddCustomItem(customName.trim(), price, qty, (customUnit || 'નંગ').trim());
    setCustomName('');
    setCustomPrice('');
    setCustomQty('1');
    setCustomUnit('નંગ');
    setShowCustomRow(false);
  };

  const handleDirectPrintBill = () => {
    if (billItems.length === 0) {
      showToast('⚠️ કૃપા કરીને પહેલા વસ્તુઓ પસંદ કરો!');
      return;
    }
    onGenerateBill();
    onClose();
  };

  const renderBillSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Sidebar Header */}
      <div className="px-3 py-2.5 border-b border-neutral-200 bg-orange-50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5">
          <Receipt className="w-4 h-4 text-orange-600" />
          <span className="text-xs font-black text-neutral-900">
            હાલનું બિલ ({billItems.length} આઇટમ • {billTotalQty} નંગ)
          </span>
        </div>
        {billItems.length > 0 && (
          <button
            type="button"
            onClick={onClearBill}
            className="text-[10.5px] font-black text-red-600 hover:text-red-800 cursor-pointer"
          >
            ખાલી કરો
          </button>
        )}
      </div>

      {/* Selected Items List */}
      <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 bg-white">
        {billItems.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4 text-neutral-400 space-y-1.5">
            <ShoppingBag className="w-8 h-8 opacity-40" />
            <p className="text-xs font-black text-neutral-500">હજુ કોઈ વસ્તુ પસંદ નથી</p>
            <p className="text-[10.5px] font-bold">ડાબી બાજુથી વસ્તુઓ પર ક્લિક કરો, બધું એક સાથે અહીં ઉમેરાશે.</p>
          </div>
        ) : (
          billItems.map((item, idx) => {
            const isLoose = item.id.includes('-loose') || item.name.includes('(છૂટક)');
            const boxPacking = item.product?.boxPackingQty || 10;
            const defaultCatPrice = item.product
              ? (isLoose
                  ? (typeof item.product.loosePrice === 'number' && item.product.loosePrice > 0
                      ? item.product.loosePrice
                      : Math.max(1, Math.round(item.product.price / boxPacking)))
                  : item.product.price)
              : undefined;
            const changed = typeof defaultCatPrice === 'number' && defaultCatPrice > 0 && item.price !== defaultCatPrice;
            const itemCodeVal = item.product?.id ? productCodeMap.get(item.product.id) : undefined;
            return (
              <div key={item.id} className="p-2 flex items-start justify-between gap-1.5 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    {itemCodeVal && (
                      <span className="font-mono text-[9px] bg-[#0B1E48] text-white px-1 py-0.2 rounded font-black shrink-0">
                        #{itemCodeVal}
                      </span>
                    )}
                    <p className="font-black text-neutral-900 leading-tight line-clamp-1">{item.name}</p>
                  </div>
                  <div className="flex items-center gap-1 mt-1 flex-wrap">
                    <span className="text-[10px] font-bold text-neutral-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={item.price === 0 ? '' : item.price}
                      onChange={e => onUpdateItemPrice(idx, parseFloat(e.target.value) || 0)}
                      className={`w-12 text-[10px] font-black px-1 py-0.5 rounded border text-right outline-none ${
                        changed ? 'border-amber-500 bg-amber-50 text-amber-900' : 'border-neutral-300 bg-white'
                      }`}
                      title="ભાવ બદલો"
                    />
                    <span className="text-[10px] text-neutral-400">×</span>
                    <input
                      type="number"
                      min="1"
                      value={item.qty}
                      onChange={e => {
                        const v = parseInt(e.target.value, 10);
                        if (!isNaN(v) && v > 0) {
                          if (item.product) {
                            onSetProductQty(item.product, v, isLoose);
                          } else {
                            onSetItemQtyIndex(idx, v);
                          }
                        }
                      }}
                      className="w-10 text-[10px] font-black px-1 py-0.5 rounded border border-neutral-300 bg-neutral-50 text-center outline-none"
                      title="જથ્થો"
                    />
                    <span className="text-[9.5px] font-bold text-neutral-400">{item.unit}</span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="font-black text-orange-700 text-[11.5px]">
                    ₹{Number(fmtFixed(safeNum(item.price) * safeNum(item.qty)))}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveItemIndex(idx)}
                    className="text-red-400 hover:text-red-600 cursor-pointer"
                    title="કાઢો"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Checkout Form Inside Popup */}
      <div className="border-t-2 border-neutral-200 bg-neutral-50 p-2.5 space-y-2 shrink-0">
        <div className="grid grid-cols-2 gap-1.5">
          <input
            type="text"
            value={customerName}
            onChange={e => setCustomerName(e.target.value)}
            placeholder="ગ્રાહકનું નામ"
            className="text-[11px] font-bold px-2 py-1.5 bg-white border border-neutral-300 rounded-lg outline-none focus:border-blue-700"
          />
          <input
            type="tel"
            value={customerMobile}
            onChange={e => setCustomerMobile(e.target.value)}
            placeholder="મોબાઇલ નંબર"
            className="text-[11px] font-bold px-2 py-1.5 bg-white border border-neutral-300 rounded-lg outline-none focus:border-blue-700"
          />
        </div>

        <div className="grid grid-cols-3 gap-1">
          {(['Cash', 'UPI', 'બાકી (Credit)'] as const).map(mode => (
            <button
              key={mode}
              type="button"
              onClick={() => setPaymentMode(mode)}
              className={`py-1 rounded-lg text-[10.5px] font-black border cursor-pointer transition-all ${
                paymentMode === mode
                  ? 'bg-[#0B1E48] text-white border-blue-900'
                  : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-100'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        {/* Discount ₹ / % + Reason */}
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-1.5 space-y-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-black text-amber-950">ડિસ્કાઉન્ટ / ઓછા:</span>
            <div className="flex items-center gap-1">
              <div className="flex rounded overflow-hidden border border-amber-300 bg-white">
                <button
                  type="button"
                  onClick={() => setDiscountType('rs')}
                  className={`px-1.5 py-0.5 text-[10px] font-black cursor-pointer ${
                    discountType === 'rs' ? 'bg-amber-500 text-black' : 'text-neutral-600'
                  }`}
                >
                  ₹
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountType('pct')}
                  className={`px-1.5 py-0.5 text-[10px] font-black cursor-pointer ${
                    discountType === 'pct' ? 'bg-amber-500 text-black' : 'text-neutral-600'
                  }`}
                >
                  %
                </button>
              </div>
              <input
                type="number"
                min="0"
                step="any"
                value={discount || ''}
                onChange={e => setDiscount(Math.max(0, parseFloat(e.target.value) || 0))}
                placeholder="0"
                className="w-16 text-[11px] font-black px-1.5 py-0.5 bg-white border border-amber-300 rounded text-right outline-none"
              />
            </div>
          </div>
          <input
            type="text"
            value={discountNote}
            onChange={e => setDiscountNote(e.target.value)}
            placeholder="કારણ (દા.ત. જથ્થાબંધ ભાવ / ઓછા આપ્યા)"
            className="w-full text-[10px] font-bold px-1.5 py-1 bg-white border border-amber-200 rounded outline-none"
          />
        </div>

        {/* Totals */}
        <div className="space-y-0.5 text-[11px] border-t border-neutral-200 pt-1.5">
          {actualDiscountRs > 0 && (
            <div className="flex justify-between font-bold text-red-600">
              <span>કુલ ₹{billSubtotal} | ઓછા લીધા:</span>
              <span>-₹{actualDiscountRs}</span>
            </div>
          )}
          <div className="flex justify-between items-center font-black text-sm">
            <span>ચૂકવવાપાત્ર:</span>
            <span className="text-orange-700 text-base">₹{finalPayable}/-</span>
          </div>
          {billItems.length > 0 && (
            <div className="flex justify-between text-[10px] font-black">
              <span className="text-neutral-500">આ બિલનો નફો:</span>
              <span className={netBillProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                {netBillProfit >= 0 ? `+₹${netBillProfit}` : `-₹${Math.abs(netBillProfit)}`}
              </span>
            </div>
          )}
        </div>

        {/* One-Click Make Bill & Print */}
        <button
          type="button"
          onClick={handleDirectPrintBill}
          disabled={billItems.length === 0}
          className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-neutral-300 disabled:text-neutral-500 text-white font-black py-2.5 rounded-xl text-xs shadow-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <Printer className="w-4 h-4" />
          <span>એક સાથે બિલ બનાવો & પ્રિન્ટ</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-1 sm:p-2.5"
      role="dialog"
      aria-modal="true"
      aria-label="ગ્રાહક વ્યુ કાઉન્ટર બિલ મેન્યુ"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-neutral-100 w-full max-w-[1400px] h-[95vh] rounded-2xl shadow-2xl border border-neutral-300 flex flex-col overflow-hidden">
        {/* TOP HEADER */}
        <div className="bg-[#0B1E48] text-white px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="bg-orange-500 text-black p-1.5 rounded-xl shrink-0">
              <Eye className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black leading-tight truncate">
                ગ્રાહક વ્યુ (View) — બધી વસ્તુઓનું એક સાથે બિલ
              </h2>
              <p className="text-[10px] sm:text-[11px] text-blue-200 font-bold truncate">
                {storeLabel} • વસ્તુઓ પસંદ કરો અને જમણી બાજુથી એક ક્લિકમાં બિલ પ્રિન્ટ કરો ({products.length} વસ્તુઓ)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="bg-white/15 hover:bg-red-600 text-white p-1.5 sm:p-2 rounded-xl transition-colors cursor-pointer"
              title="બંધ કરો (Esc)"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* MAIN SPLIT BODY: LEFT CUSTOMER VIEW GRID | RIGHT LIVE BILL */}
        <div className="flex-1 flex overflow-hidden min-h-0">
          {/* LEFT: Customer View Product Catalog */}
          <div className="flex-1 flex flex-col min-w-0 min-h-0">
            {/* SEARCH, FILTERS & CUSTOM ITEM BAR */}
            <div className="bg-white border-b border-neutral-200 px-3 py-2 space-y-2 shrink-0">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    placeholder="વસ્તુનું નામ (ગુજરાતી / English), બારકોડ અથવા કેટેગરી શોધો... (Enter = સીધું ઉમેરો)"
                    className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm font-bold bg-neutral-50 border-2 border-neutral-300 focus:border-orange-500 focus:bg-white rounded-xl outline-none transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        searchRef.current?.focus();
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
                  {([
                    { id: 'all', label: 'બધા' },
                    { id: 'in_stock', label: 'સ્ટોકમાં' },
                    { id: 'low_stock', label: 'ઓછો સ્ટોક' },
                    { id: 'in_bill', label: `બિલમાં (${billItems.length})` }
                  ] as const).map(f => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStockFilter(f.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black whitespace-nowrap border transition-colors cursor-pointer ${
                        stockFilter === f.id
                          ? 'bg-[#0B1E48] text-white border-[#0B1E48]'
                          : 'bg-neutral-50 text-neutral-700 border-neutral-300 hover:bg-neutral-100'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => setShowCustomRow(prev => !prev)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-black whitespace-nowrap border border-blue-600 bg-blue-50 text-blue-800 hover:bg-blue-100 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>કસ્ટમ</span>
                  </button>
                </div>
              </div>

              {showCustomRow && (
                <form
                  onSubmit={handleCustomSubmit}
                  className="bg-blue-50 border border-blue-200 rounded-xl p-2 flex flex-wrap items-center gap-2"
                >
                  <input
                    type="text"
                    value={customName}
                    onChange={e => setCustomName(e.target.value)}
                    placeholder="વસ્તુનું નામ (દા.ત. ઝેરોક્ષ / પાસપોર્ટ ફોટો)"
                    className="flex-1 min-w-[160px] text-xs font-bold px-2.5 py-1.5 bg-white border border-blue-300 rounded-lg outline-none focus:border-blue-600"
                  />
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={customPrice}
                    onChange={e => setCustomPrice(e.target.value)}
                    placeholder="ભાવ ₹"
                    className="w-20 text-xs font-black px-2 py-1.5 bg-white border border-blue-300 rounded-lg outline-none text-right"
                  />
                  <input
                    type="number"
                    min="1"
                    value={customQty}
                    onChange={e => setCustomQty(e.target.value)}
                    placeholder="જથ્થો"
                    className="w-16 text-xs font-black px-2 py-1.5 bg-white border border-blue-300 rounded-lg outline-none text-center"
                  />
                  <input
                    type="text"
                    value={customUnit}
                    onChange={e => setCustomUnit(e.target.value)}
                    placeholder="નંગ"
                    className="w-16 text-xs font-bold px-2 py-1.5 bg-white border border-blue-300 rounded-lg outline-none text-center"
                  />
                  <button
                    type="submit"
                    className="bg-blue-700 hover:bg-blue-800 text-white text-xs font-black px-3 py-1.5 rounded-lg cursor-pointer"
                  >
                    + ઉમેરો
                  </button>
                </form>
              )}

              {/* Category Pills - Alphabetical A to Z with #1 to #31 sequence numbers */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3 py-1 rounded-full text-[11px] font-black whitespace-nowrap border transition-colors cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-orange-500 text-black border-orange-600 shadow-xs'
                      : 'bg-neutral-50 text-neutral-700 border-neutral-300 hover:bg-orange-50 font-bold'
                  }`}
                >
                  🛍️ બધી કેટેગરી ({products.length})
                </button>
                {categories.map(([cat, count], idx) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1 rounded-full text-[11px] whitespace-nowrap border transition-colors cursor-pointer ${
                      selectedCategory === cat
                        ? 'bg-orange-500 text-black border-orange-600 font-black shadow-xs'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-300 hover:bg-orange-50 font-bold'
                    }`}
                  >
                    <span className="font-mono text-[10px] text-amber-950 font-black mr-1">#{idx + 1}</span>
                    <span>✨ {cat}</span>
                    <span className="text-[10px] opacity-75 ml-1">({count})</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Product Cards Grid */}
            <div className="flex-1 overflow-y-auto p-2.5 sm:p-3">
              {filteredProducts.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 text-neutral-500 space-y-2">
                  <Package className="w-12 h-12 text-neutral-300" />
                  <p className="text-sm font-black text-neutral-700">કોઈ વસ્તુ મળી નથી</p>
                  <p className="text-xs font-bold">શોધ શબ્દ બદલો અથવા બધી કેટેગરી પસંદ કરો.</p>
                  {(searchQuery || selectedCategory !== 'all' || stockFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategory('all');
                        setStockFilter('all');
                      }}
                      className="mt-2 bg-orange-500 hover:bg-orange-600 text-black text-xs font-black px-4 py-1.5 rounded-xl cursor-pointer"
                    >
                      બધી વસ્તુઓ બતાવો
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5">
                  {filteredProducts.map(prod => {
                    const itemCode = productCodeMap.get(prod.id) || '001';
                    const inBillRegular = billItemMaps.regularMap.get(prod.id);
                    const inBillLoose = billItemMaps.looseMap.get(prod.id);
                    const totalInBill = (inBillRegular ? inBillRegular.qty : 0) + (inBillLoose ? inBillLoose.qty : 0);

                    const isService = Boolean(prod.isService) || prod.stock === 'સેવા';
                    const stockNum = typeof prod.stock === 'number' ? prod.stock : Number(prod.stock);
                    const hasNumericStock = !isService && !isNaN(stockNum);
                    const isOutOfStock = hasNumericStock && stockNum <= 0;
                    const isLowStock = hasNumericStock && stockNum > 0 && stockNum <= (prod.minStockAlert || 5);
                    const imgSrc = prod.imageUrl && !brokenImages[prod.id] ? prod.imageUrl : '';
                    const hasMrpDiscount = typeof prod.mrp === 'number' && prod.mrp > prod.price;

                    const hasBoxOrPacket = Boolean(
                      prod.hasBoxOption ||
                      prod.boxPackingQty ||
                      ['બોક્સ', 'પેકેટ', 'box', 'packet', 'pkt'].some(u => (prod.unit || '').toLowerCase().includes(u.toLowerCase()))
                    );
                    const boxPacking = prod.boxPackingQty || 10;
                    const loosePrice = typeof prod.loosePrice === 'number' && prod.loosePrice > 0
                      ? prod.loosePrice
                      : Math.max(1, Math.round(prod.price / boxPacking));
                    const looseUnit = prod.looseUnit || 'નંગ';

                    return (
                      <div
                        key={prod.id}
                        className={`bg-white rounded-2xl overflow-hidden flex flex-col transition-all ${
                          totalInBill > 0
                            ? 'border-2 border-orange-500 ring-2 ring-orange-200 shadow-md'
                            : 'border border-neutral-200 hover:border-orange-400 hover:shadow-sm'
                        }`}
                      >
                        <div className="relative w-full aspect-[4/3] bg-neutral-50 border-b border-neutral-100 flex items-center justify-center overflow-hidden group">
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt={prod.nameGu}
                              loading="lazy"
                              onError={() =>
                                setBrokenImages(prev => ({ ...prev, [prod.id]: true }))
                              }
                              className="w-full h-full object-contain p-1.5 group-hover:scale-105 transition-transform"
                            />
                          ) : (
                            <span className="text-4xl select-none">{prod.icon || '📦'}</span>
                          )}

                          {/* Item Code Badge */}
                          <span className="absolute top-1.5 left-1.5 bg-[#0B1E48] text-white font-mono text-[9.5px] font-black px-1.5 py-0.5 rounded shadow-sm border border-blue-400">
                            #{itemCode}
                          </span>

                          {/* Stock Status Badge */}
                          <span
                            className={`absolute top-1.5 right-1.5 text-[9px] font-black px-1.5 py-0.5 rounded-md border ${
                              isService
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : isOutOfStock
                                ? 'bg-red-50 text-red-700 border-red-300'
                                : isLowStock
                                ? 'bg-amber-50 text-amber-800 border-amber-300'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            }`}
                          >
                            {isService ? 'સેવા' : isOutOfStock ? 'સ્ટોક: 0' : `સ્ટોક: ${prod.stock}`}
                          </span>

                          {totalInBill > 0 && (
                            <span className="absolute bottom-1.5 left-1.5 bg-orange-500 text-black text-[9.5px] font-black px-2 py-0.5 rounded-full shadow-sm">
                              ✓ બિલમાં: {totalInBill}
                            </span>
                          )}

                          {isLowStock && totalInBill === 0 && (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 absolute bottom-1.5 right-1.5" />
                          )}
                        </div>

                        <div className="p-2 flex-1 flex flex-col justify-between gap-1.5">
                          <div>
                            <div className="flex items-center gap-1 mb-0.5">
                              <span className="font-mono text-[9px] bg-blue-100 text-blue-900 font-bold px-1 rounded">
                                #{itemCode}
                              </span>
                              <span className="text-[9px] font-bold text-neutral-400 truncate">
                                {prod.category}
                              </span>
                            </div>
                            <p className="text-[11.5px] font-black text-neutral-900 leading-snug line-clamp-2">
                              {prod.nameGu}
                            </p>
                            {prod.nameEn && (
                              <p className="text-[10px] font-bold text-neutral-500 truncate mt-0.5">
                                {prod.nameEn}
                              </p>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-end justify-between gap-1">
                              <div className="flex items-baseline gap-1 flex-wrap">
                                <span className="text-sm font-black text-orange-700">₹{prod.price}</span>
                                <span className="text-[10px] font-bold text-neutral-500">/{prod.unit}</span>
                                {hasMrpDiscount && (
                                  <span className="text-[9.5px] text-neutral-400 line-through font-bold">
                                    ₹{prod.mrp}
                                  </span>
                                )}
                              </div>
                              {typeof prod.costPrice === 'number' && prod.costPrice > 0 && (
                                <span
                                  className="text-[9px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1 rounded"
                                  title="ખરીદ ભાવ"
                                >
                                  ખ:₹{prod.costPrice}
                                </span>
                              )}
                            </div>

                            {/* SELLING OPTIONS: BOX VS LOOSE (OR REGULAR) */}
                            {hasBoxOrPacket ? (
                              <div className="space-y-1.5 pt-1 border-t border-neutral-100">
                                {/* Option 1: Full Box / Packet */}
                                <div className="bg-amber-50/80 p-1.5 rounded-xl border border-amber-200">
                                  <div className="flex items-center justify-between text-[10px] font-black mb-1 px-0.5">
                                    <span className="text-amber-950">📦 આખું {prod.unit || 'બોક્સ'}</span>
                                    <span className="text-orange-700">₹{prod.price}</span>
                                  </div>
                                  {!inBillRegular ? (
                                    <button
                                      type="button"
                                      onClick={() => onAddProduct(prod, 1, false)}
                                      className="w-full py-1 bg-amber-400 hover:bg-amber-500 text-black text-[10.5px] font-black rounded-lg cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>+૧ {prod.unit || 'બોક્સ'} ઉમેરો</span>
                                    </button>
                                  ) : (
                                    <div className="flex items-center justify-between bg-white rounded-lg border border-amber-300 p-0.5">
                                      <button
                                        type="button"
                                        onClick={() => onSetProductQty(prod, inBillRegular.qty - 1, false)}
                                        className="w-5 h-5 flex items-center justify-center rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-800 cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="text-xs font-black text-amber-950 font-mono px-1">
                                        {inBillRegular.qty} {prod.unit}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => onSetProductQty(prod, inBillRegular.qty + 1, false)}
                                        className="w-5 h-5 flex items-center justify-center rounded bg-amber-500 hover:bg-amber-600 text-black cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}
                                </div>

                                {/* Option 2: Loose Piece (છૂટક) */}
                                <div className="bg-emerald-50/80 p-1.5 rounded-xl border border-emerald-200">
                                  <div className="flex items-center justify-between text-[10px] font-black mb-1 px-0.5">
                                    <span className="text-emerald-950">✂️ છૂટક ({boxPacking} પૈકી ૧)</span>
                                    <div className="flex items-center gap-1">
                                      {typeof prod.costPrice === 'number' && prod.costPrice > 0 && (
                                        <span className="text-[8.5px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1 rounded">
                                          ખ:₹{Number(fmtFixed(safeNum(prod.looseCostPrice) > 0 ? prod.looseCostPrice : safeNum(prod.costPrice) / Math.max(1, boxPacking)))}
                                        </span>
                                      )}
                                      <span className="text-emerald-700 font-black">₹{loosePrice}</span>
                                    </div>
                                  </div>
                                  {!inBillLoose ? (
                                    <button
                                      type="button"
                                      onClick={() => onAddProduct(prod, 1, true)}
                                      className="w-full py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-black rounded-lg cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>+૧ છૂટક {looseUnit} ઉમેરો</span>
                                    </button>
                                  ) : (
                                    <div className="flex items-center justify-between bg-white rounded-lg border border-emerald-300 p-0.5">
                                      <button
                                        type="button"
                                        onClick={() => onSetProductQty(prod, inBillLoose.qty - 1, true)}
                                        className="w-5 h-5 flex items-center justify-center rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-800 cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="text-xs font-black text-emerald-950 font-mono px-1">
                                        {inBillLoose.qty} {looseUnit}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => onSetProductQty(prod, inBillLoose.qty + 1, true)}
                                        className="w-5 h-5 flex items-center justify-center rounded bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ) : (
                              /* Standard Item Add / Quantity Controls */
                              !inBillRegular ? (
                                <button
                                  type="button"
                                  onClick={() => onAddProduct(prod, 1, false)}
                                  className={`w-full py-1.5 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                                    isOutOfStock
                                      ? 'bg-neutral-200 hover:bg-orange-400 text-neutral-800'
                                      : 'bg-orange-500 hover:bg-orange-600 text-black'
                                  }`}
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>બિલમાં ઉમેરો</span>
                                </button>
                              ) : (
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between gap-1 bg-orange-50 border border-orange-400 rounded-xl p-0.5">
                                    <button
                                      type="button"
                                      onClick={() => onSetProductQty(prod, inBillRegular.qty - 1, false)}
                                      className="w-6 h-6 bg-white hover:bg-neutral-100 rounded-lg flex items-center justify-center border border-neutral-200 cursor-pointer"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <input
                                      type="number"
                                      min="1"
                                      value={inBillRegular.qty}
                                      onChange={e => {
                                        const val = parseInt(e.target.value, 10);
                                        if (!isNaN(val) && val > 0) onSetProductQty(prod, val, false);
                                      }}
                                      className="w-11 text-center text-xs font-black bg-white border border-orange-300 rounded-md py-0.5 outline-none text-neutral-900"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => onSetProductQty(prod, inBillRegular.qty + 1, false)}
                                      className="w-6 h-6 bg-orange-500 hover:bg-orange-600 text-black rounded-lg flex items-center justify-center cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                  <div className="flex items-center justify-between gap-1">
                                    <div className="flex items-center gap-1">
                                      {[5, 10].map(step => (
                                        <button
                                          key={step}
                                          type="button"
                                          onClick={() => onSetProductQty(prod, inBillRegular.qty + step, false)}
                                          className="text-[9px] font-black px-1.5 py-0.5 rounded bg-neutral-100 hover:bg-orange-200 text-neutral-700 border border-neutral-200 cursor-pointer"
                                        >
                                          +{step}
                                        </button>
                                      ))}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => onSetProductQty(prod, 0, false)}
                                      className="text-[9px] font-black text-red-600 hover:text-red-800 px-1 cursor-pointer"
                                    >
                                      કાઢો
                                    </button>
                                  </div>
                                </div>
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* MOBILE STICKY BOTTOM BAR */}
            <div className="lg:hidden bg-white border-t-2 border-neutral-200 px-3 py-2 flex items-center justify-between gap-2 shrink-0">
              <div className="leading-tight">
                <p className="text-[10px] font-bold text-neutral-500">
                  {billItems.length} આઇટમ • {billTotalQty} નંગ
                </p>
                <p className="text-base font-black text-orange-700">₹{finalPayable}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowMobileBillSheet(true)}
                  className="bg-[#0B1E48] text-white text-xs font-black px-3 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5 text-orange-400" />
                  <span>બિલ જુઓ</span>
                </button>
                <button
                  type="button"
                  onClick={handleDirectPrintBill}
                  disabled={billItems.length === 0}
                  className="bg-emerald-600 disabled:bg-neutral-300 text-white text-xs font-black px-3 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>બિલ બનાવો</span>
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: DESKTOP LIVE BILL & CHECKOUT SIDEBAR */}
          <div className="hidden lg:flex w-80 xl:w-96 border-l-2 border-neutral-200 bg-white flex-col shrink-0 min-h-0">
            {renderBillSidebarContent()}
          </div>
        </div>
      </div>

      {/* MOBILE FULL BILL DRAWER OVERLAY */}
      {showMobileBillSheet && (
        <div
          className="lg:hidden fixed inset-0 z-[130] bg-black/60 flex items-end"
          onClick={e => {
            if (e.target === e.currentTarget) setShowMobileBillSheet(false);
          }}
        >
          <div className="bg-white w-full h-[85vh] rounded-t-2xl overflow-hidden flex flex-col">
            <div className="flex justify-end px-2 py-1 bg-orange-50 border-b border-orange-200">
              <button
                type="button"
                onClick={() => setShowMobileBillSheet(false)}
                className="text-xs font-black text-neutral-700 px-2 py-1 cursor-pointer"
              >
                ✕ બંધ કરો
              </button>
            </div>
            <div className="flex-1 min-h-0">{renderBillSidebarContent()}</div>
          </div>
        </div>
      )}
    </div>
  );
};
