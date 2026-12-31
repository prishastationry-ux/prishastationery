import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ProductItem } from '../types';
import {
  Search,
  X,
  Plus,
  Minus,
  ShoppingBag,
  Trash2,
  CheckCircle2,
  Package,
  AlertTriangle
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
  onAddProduct: (product: ProductItem, qty?: number) => void;
  onSetProductQty: (product: ProductItem, qty: number) => void;
  onRemoveProduct: (productId: string) => void;
  onAddCustomItem: (name: string, price: number, qty: number, unit: string) => void;
  onClearBill: () => void;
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
  onRemoveProduct,
  onAddCustomItem,
  onClearBill,
  showToast,
  storeLabel = 'Prisha Stationery'
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<StockFilterMode>('all');
  const [showCustomRow, setShowCustomRow] = useState(false);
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
    }
  }, [isOpen]);

  const billByProductId = useMemo(() => {
    const map = new Map<string, PosBillItemEntry>();
    billItems.forEach(item => {
      if (item.product?.id) {
        map.set(item.product.id, item);
      }
    });
    return map;
  }, [billItems]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach(p => {
      if (!p || !p.category) return;
      counts.set(p.category, (counts.get(p.category) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter(p => {
      if (!p) return false;
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;

      const isService = Boolean(p.isService) || p.stock === 'સેવા';
      const stockNum = typeof p.stock === 'number' ? p.stock : Number(p.stock);
      const hasNumericStock = !isService && !isNaN(stockNum);

      if (stockFilter === 'in_stock' && hasNumericStock && stockNum <= 0) return false;
      if (stockFilter === 'low_stock' && (!hasNumericStock || stockNum <= 0 || stockNum > (p.minStockAlert || 5))) return false;
      if (stockFilter === 'in_bill' && !billByProductId.has(p.id)) return false;

      if (!q) return true;
      return (
        (p.nameGu || '').toLowerCase().includes(q) ||
        (p.nameEn || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.id || '').toLowerCase().includes(q) ||
        (p.badge || '').toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, selectedCategory, stockFilter, billByProductId]);

  const billTotalQty = useMemo(
    () => billItems.reduce((sum, i) => sum + (Number(i.qty) || 0), 0),
    [billItems]
  );

  const billSubtotal = useMemo(
    () => Number(billItems.reduce((sum, i) => sum + (Number(i.price) || 0) * (Number(i.qty) || 0), 0).toFixed(2)),
    [billItems]
  );

  if (!isOpen) return null;

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const code = searchQuery.trim();
      if (!code) return;
      const exactMatch = products.find(
        p => p.barcode === code || p.id === code
      );
      if (exactMatch) {
        onAddProduct(exactMatch, 1);
        setSearchQuery('');
        return;
      }
      if (filteredProducts.length === 1) {
        onAddProduct(filteredProducts[0], 1);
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

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-1.5 sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-label="કાઉન્ટર બિલ વસ્તુ પસંદગી મેન્યુ"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-neutral-100 w-full max-w-[1280px] h-[94vh] rounded-2xl shadow-2xl border border-neutral-300 flex flex-col overflow-hidden">
        {/* TOP HEADER */}
        <div className="bg-[#0B1E48] text-white px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="bg-orange-500 text-black p-1.5 rounded-xl shrink-0">
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black leading-tight truncate">
                કાઉન્ટર બિલ — વસ્તુ પસંદ કરો
              </h2>
              <p className="text-[10px] sm:text-[11px] text-blue-200 font-bold truncate">
                {storeLabel} • ગ્રાહક વ્યુ જેવું સરળ મેન્યુ ({products.length} વસ્તુઓ)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 bg-white/10 border border-white/20 px-3 py-1.5 rounded-xl text-xs font-black">
              <span className="text-orange-300">બિલમાં:</span>
              <span>{billItems.length} આઇટમ</span>
              <span className="text-white/40">|</span>
              <span>{billTotalQty} નંગ</span>
              <span className="text-white/40">|</span>
              <span className="text-emerald-300">₹{billSubtotal}</span>
            </div>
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

        {/* SEARCH, FILTERS & CUSTOM ITEM BAR */}
        <div className="bg-white border-b border-neutral-200 px-3 sm:px-5 py-2.5 space-y-2 shrink-0">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {/* Search Box */}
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

            {/* Quick Stock Filters + Custom Item button */}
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
                <span>કસ્ટમ આઇટમ</span>
              </button>
            </div>
          </div>

          {/* Inline Custom Item Form */}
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
                className="flex-1 min-w-[180px] text-xs font-bold px-2.5 py-1.5 bg-white border border-blue-300 rounded-lg outline-none focus:border-blue-600"
              />
              <input
                type="number"
                min="0"
                step="any"
                value={customPrice}
                onChange={e => setCustomPrice(e.target.value)}
                placeholder="ભાવ ₹"
                className="w-24 text-xs font-black px-2 py-1.5 bg-white border border-blue-300 rounded-lg outline-none text-right"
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
                + બિલમાં ઉમેરો
              </button>
            </form>
          )}

          {/* Category Horizontal Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1 rounded-full text-[11px] font-black whitespace-nowrap border transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-orange-500 text-black border-orange-600'
                  : 'bg-neutral-50 text-neutral-700 border-neutral-300 hover:bg-orange-50'
              }`}
            >
              બધી કેટેગરી ({products.length})
            </button>
            {categories.map(([cat, count]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-orange-500 text-black border-orange-600 font-black'
                    : 'bg-neutral-50 text-neutral-700 border-neutral-300 hover:bg-orange-50'
                }`}
              >
                {cat} ({count})
              </button>
            ))}
          </div>
        </div>

        {/* CUSTOMER-VIEW-STYLE PRODUCT CARDS GRID */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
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
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
              {filteredProducts.map(prod => {
                const inBill = billByProductId.get(prod.id);
                const isService = Boolean(prod.isService) || prod.stock === 'સેવા';
                const stockNum = typeof prod.stock === 'number' ? prod.stock : Number(prod.stock);
                const hasNumericStock = !isService && !isNaN(stockNum);
                const isOutOfStock = hasNumericStock && stockNum <= 0;
                const isLowStock = hasNumericStock && stockNum > 0 && stockNum <= (prod.minStockAlert || 5);
                const imgSrc = prod.imageUrl && !brokenImages[prod.id] ? prod.imageUrl : '';
                const hasMrpDiscount = typeof prod.mrp === 'number' && prod.mrp > prod.price;

                return (
                  <div
                    key={prod.id}
                    className={`bg-white rounded-2xl overflow-hidden flex flex-col transition-all ${
                      inBill
                        ? 'border-2 border-orange-500 ring-2 ring-orange-200 shadow-md'
                        : 'border border-neutral-200 hover:border-orange-400 hover:shadow-sm'
                    }`}
                  >
                    {/* Image Area (tap to quick-add 1) */}
                    <button
                      type="button"
                      onClick={() => onAddProduct(prod, 1)}
                      className="relative w-full aspect-[4/3] bg-neutral-50 border-b border-neutral-100 flex items-center justify-center overflow-hidden cursor-pointer group"
                      title="ક્લિક કરીને +1 બિલમાં ઉમેરો"
                    >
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

                      {/* Top-left Stock Badge */}
                      <span
                        className={`absolute top-1.5 left-1.5 text-[9.5px] font-black px-1.5 py-0.5 rounded-md border ${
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

                      {/* Top-right In-bill Qty Indicator */}
                      {inBill && (
                        <span className="absolute top-1.5 right-1.5 bg-orange-500 text-black text-[10px] font-black px-2 py-0.5 rounded-full shadow-sm">
                          ✓ {inBill.qty}
                        </span>
                      )}

                      {isLowStock && !inBill && (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 absolute bottom-1.5 right-1.5" />
                      )}
                    </button>

                    {/* Content */}
                    <div className="p-2 flex-1 flex flex-col justify-between gap-1.5">
                      <div>
                        <p className="text-[11.5px] sm:text-xs font-black text-neutral-900 leading-snug line-clamp-2">
                          {prod.nameGu}
                        </p>
                        {prod.nameEn && (
                          <p className="text-[10px] font-bold text-neutral-500 truncate mt-0.5">
                            {prod.nameEn}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        {/* Price Row */}
                        <div className="flex items-end justify-between gap-1">
                          <div className="flex items-baseline gap-1 flex-wrap">
                            <span className="text-sm font-black text-orange-700">
                              ₹{prod.price}
                            </span>
                            <span className="text-[10px] font-bold text-neutral-500">
                              /{prod.unit}
                            </span>
                            {hasMrpDiscount && (
                              <span className="text-[9.5px] text-neutral-400 line-through font-bold">
                                ₹{prod.mrp}
                              </span>
                            )}
                          </div>
                          {typeof prod.costPrice === 'number' && prod.costPrice > 0 && (
                            <span
                              className="text-[9px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1 rounded"
                              title="ખરીદ ભાવ (ફક્ત માલિક માટે)"
                            >
                              ખ:₹{prod.costPrice}
                            </span>
                          )}
                        </div>

                        {/* Add / Qty Stepper */}
                        {!inBill ? (
                          <button
                            type="button"
                            onClick={() => onAddProduct(prod, 1)}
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
                                onClick={() => onSetProductQty(prod, inBill.qty - 1)}
                                className="w-7 h-7 bg-white hover:bg-neutral-100 rounded-lg flex items-center justify-center border border-neutral-200 cursor-pointer"
                                title="ઓછું કરો"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                min="1"
                                value={inBill.qty}
                                onChange={e => {
                                  const val = parseInt(e.target.value, 10);
                                  if (!isNaN(val) && val > 0) {
                                    onSetProductQty(prod, val);
                                  }
                                }}
                                title="જથ્થો સીધો ટાઈપ કરો (દા.ત. 50)"
                                className="w-12 text-center text-xs font-black bg-white border border-orange-300 rounded-md py-0.5 outline-none text-neutral-900"
                              />
                              <button
                                type="button"
                                onClick={() => onSetProductQty(prod, inBill.qty + 1)}
                                className="w-7 h-7 bg-orange-500 hover:bg-orange-600 text-black rounded-lg flex items-center justify-center cursor-pointer"
                                title="વધારો"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1">
                                {[5, 10].map(step => (
                                  <button
                                    key={step}
                                    type="button"
                                    onClick={() => onSetProductQty(prod, inBill.qty + step)}
                                    className="text-[9.5px] font-black px-1.5 py-0.5 rounded bg-neutral-100 hover:bg-orange-200 text-neutral-700 border border-neutral-200 cursor-pointer"
                                  >
                                    +{step}
                                  </button>
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={() => onRemoveProduct(prod.id)}
                                className="text-[9.5px] font-black text-red-600 hover:text-red-800 px-1 cursor-pointer flex items-center gap-0.5"
                                title="બિલમાંથી કાઢો"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>કાઢો</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* STICKY BOTTOM LIVE BILL SUMMARY BAR */}
        <div className="bg-white border-t-2 border-neutral-200 px-3 sm:px-5 py-2.5 shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
          <div className="flex-1 min-w-0">
            {billItems.length === 0 ? (
              <p className="text-xs font-bold text-neutral-500">
                ઉપરથી કોઈપણ વસ્તુ પર ક્લિક કરીને સીધી બિલમાં ઉમેરો.
              </p>
            ) : (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {billItems.map(item => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-1 bg-orange-50 border border-orange-300 text-neutral-900 px-2 py-0.5 rounded-lg text-[10.5px] font-black whitespace-nowrap"
                  >
                    <span className="max-w-[130px] truncate">{item.name}</span>
                    <span className="text-orange-700">×{item.qty}</span>
                    {item.product?.id && (
                      <button
                        type="button"
                        onClick={() => onRemoveProduct(item.product!.id)}
                        className="text-red-500 hover:text-red-700 ml-0.5 cursor-pointer"
                        title="હટાવો"
                      >
                        ✕
                      </button>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            {billItems.length > 0 && (
              <button
                type="button"
                onClick={onClearBill}
                className="text-[11px] font-black text-red-600 hover:bg-red-50 border border-red-200 px-2.5 py-2 rounded-xl cursor-pointer"
              >
                ખાલી કરો
              </button>
            )}
            <div className="text-right leading-tight px-1">
              <p className="text-[10px] font-bold text-neutral-500">
                {billItems.length} આઇટમ • {billTotalQty} નંગ
              </p>
              <p className="text-base font-black text-orange-700">₹{billSubtotal}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black px-4 py-2.5 rounded-xl shadow-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{billItems.length > 0 ? 'બિલ પર આગળ વધો' : 'બંધ કરો'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
