import React, { useState, useMemo, useEffect } from 'react';
import { OrderRecord, ProductItem, StoreSettings } from '../types';
import { Package, Search, X, Printer, ClipboardList, Receipt, Trash2 } from 'lucide-react';
import {
  buildBillStockAudit,
  getStockAuditLog,
  clearStockAuditLog,
  isOnlineOrder,
  StockAuditEntry
} from '../lib/stockLedger';
import { fmtCurrencyClean, fmtFixed } from '../lib/numberUtils';

interface StockPopupModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: ProductItem[];
  orders?: OrderRecord[];
  storeKey?: string;
  storeLabel?: string;
  onUpdateStock: (productId: string, newStock: number) => void;
  onAddBatch?: (product: ProductItem) => void;
  showToast: (msg: string) => void;
  storeSettings: StoreSettings;
  isAdminUnlocked: boolean;
}

type StockModalTab = 'live' | 'bills' | 'log';

export const StockPopupModal: React.FC<StockPopupModalProps> = ({
  isOpen,
  onClose,
  products,
  orders = [],
  storeKey = 'prisha_products_v4',
  storeLabel = 'જનરલ સ્ટોર',
  onUpdateStock,
  onAddBatch,
  showToast,
  storeSettings,
  isAdminUnlocked
}) => {
  const [activeTab, setActiveTab] = useState<StockModalTab>('live');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [auditMode, setAuditMode] = useState<'online_only' | 'all_bills'>('online_only');
  const [auditLog, setAuditLog] = useState<StockAuditEntry[]>([]);

  useEffect(() => {
    if (isOpen) {
      setAuditLog(getStockAuditLog(storeKey));
    }
  }, [isOpen, activeTab, products, storeKey]);

  const billAuditRows = useMemo(
    () => buildBillStockAudit(orders, products, auditMode),
    [orders, products, auditMode]
  );

  const onlineBillCount = useMemo(
    () => (orders || []).filter(o => o && o.orderStatus !== 'cancelled' && isOnlineOrder(o)).length,
    [orders]
  );

  if (!isOpen) return null;

  const categories = ['all', ...Array.from(new Set(products.map(p => p.category).filter(Boolean)))];

  const q = searchQuery.trim().toLowerCase();

  const filteredProducts = products.filter(p => {
    const displayName = `${p.nameGu || ''} ${p.nameEn || ''}`.toLowerCase();
    const matchesSearch =
      !q ||
      displayName.includes(q) ||
      (p.category && p.category.toLowerCase().includes(q)) ||
      (p.barcode && p.barcode.toLowerCase().includes(q)) ||
      (p.id && p.id.toLowerCase().includes(q));
    const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const filteredBillRows = billAuditRows.filter(row => {
    if (!q) return true;
    return (
      row.productName.toLowerCase().includes(q) ||
      (row.productId && row.productId.toLowerCase().includes(q)) ||
      row.bills.some(b =>
        b.invoiceNo.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q)
      )
    );
  });

  const filteredLogs = auditLog.filter(entry => {
    if (!q) return true;
    return (
      entry.productName.toLowerCase().includes(q) ||
      entry.reason.toLowerCase().includes(q) ||
      (entry.refNo && entry.refNo.toLowerCase().includes(q))
    );
  });

  const totalUnits = products.reduce((acc, p) => acc + (typeof p.stock === 'number' ? p.stock : (Number(p.stock) || 0)), 0);
  const totalCostValue = products.reduce((acc, p) => acc + ((typeof p.stock === 'number' ? p.stock : (Number(p.stock) || 0)) * (Number(p.costPrice) || 0)), 0);
  const totalSellingValue = products.reduce((acc, p) => acc + ((typeof p.stock === 'number' ? p.stock : (Number(p.stock) || 0)) * (Number(p.price || p.mrp) || 0)), 0);

  const commitDirectInput = (productId: string, currentStock: number, rawValue: string) => {
    const trimmed = rawValue.trim();
    if (trimmed === '') return;
    const parsed = Number(trimmed);
    if (isNaN(parsed)) return;
    const next = Math.max(0, parsed);
    if (next !== currentStock) {
      onUpdateStock(productId, next);
    }
  };

  const handlePrintStock = () => {
    window.print();
  };

  const handleClearLog = () => {
    clearStockAuditLog(storeKey);
    setAuditLog([]);
    showToast('🗑️ સ્ટોક ફેરફાર લોગ સાફ કર્યો');
  };

  const formatTime = (ts: number) => {
    try {
      const d = new Date(ts);
      return `${d.toLocaleDateString('en-GB')} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } catch {
      return '';
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200 no-print">
      <div className="bg-white rounded-3xl shadow-2xl max-w-5xl w-full max-h-[92vh] flex flex-col border-4 border-orange-500 overflow-hidden">

        {/* Header */}
        <div className="bg-gradient-to-r from-blue-950 via-indigo-950 to-[#0B1E48] text-white p-4 sm:p-5 flex items-center justify-between border-b border-blue-900">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-orange-500 text-black flex items-center justify-center font-black shadow-md text-xl">
              📦
            </div>
            <div>
              <h2 className="text-base sm:text-xl font-black text-white flex flex-wrap items-center gap-2">
                <span>દુકાન લાઈવ સ્ટોક યાદી (Stock Ledger)</span>
                <span className="bg-amber-400 text-black text-[10px] font-black px-2 py-0.5 rounded-full">
                  {storeLabel}
                </span>
                <span className="bg-emerald-500 text-black text-[10px] font-black px-2 py-0.5 rounded-full">
                  લાઈવ સિંક ચાલુ
                </span>
              </h2>
              <p className="text-xs text-blue-200">
                {storeSettings.storeNameGu} • કુલ આઇટમ્સ: {products.length} | કુલ સ્ટોક: {totalUnits} નંગ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrintStock}
              className="bg-white/10 hover:bg-white/20 text-white px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              title="પ્રિન્ટ કરો"
            >
              <Printer className="w-4 h-4 text-amber-300" />
              <span className="hidden sm:inline">પ્રિન્ટ</span>
            </button>
            <button
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary Bar */}
        <div className="grid grid-cols-3 gap-2 p-2.5 sm:p-3 bg-neutral-100 border-b border-neutral-200 text-center text-xs">
          <div className="bg-white p-2 rounded-xl shadow-2xs border">
            <span className="text-[10px] text-neutral-500 font-bold block">કુલ હાજર સ્ટોક</span>
            <span className="text-sm sm:text-base font-black text-blue-900">{totalUnits} નંગ</span>
          </div>
          <div className="bg-white p-2 rounded-xl shadow-2xs border">
            <span className="text-[10px] text-neutral-500 font-bold block">કુલ ખરીદ મૂલ્ય</span>
            <span className="text-sm sm:text-base font-black text-rose-600">₹{fmtFixed(totalCostValue, 0)}</span>
          </div>
          <div className="bg-white p-2 rounded-xl shadow-2xs border">
            <span className="text-[10px] text-neutral-500 font-bold block">ઓનલાઇન બિલ</span>
            <span className="text-sm sm:text-base font-black text-emerald-700">{onlineBillCount} બિલ</span>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-1.5 px-3 pt-2.5 pb-2 bg-white border-b border-neutral-200 overflow-x-auto">
          <button
            onClick={() => setActiveTab('live')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
              activeTab === 'live'
                ? 'bg-orange-500 text-black shadow-xs'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>📦 હાજર સ્ટોક ({products.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('bills')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
              activeTab === 'bills'
                ? 'bg-blue-900 text-white shadow-xs'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>🧾 ઓનલાઇન બિલ મુજબ સ્ટોક ({billAuditRows.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('log')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
              activeTab === 'log'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>📋 સ્ટોક ફેરફાર લોગ ({auditLog.length})</span>
          </button>
        </div>

        {/* Search & Sub-filter Bar */}
        <div className="p-3 bg-white border-b border-neutral-200 flex flex-col sm:flex-row gap-2.5 items-center justify-between">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'bills'
                  ? 'વસ્તુનું નામ, બિલ નં. કે ગ્રાહક શોધો...'
                  : activeTab === 'log'
                    ? 'વસ્તુનું નામ, કારણ કે બિલ નં. શોધો...'
                    : 'પ્રોડક્ટનું નામ અથવા કોડ શોધો...'
              }
              className="w-full pl-9 pr-4 py-2 bg-neutral-100 border border-neutral-300 rounded-xl text-xs font-bold focus:outline-none focus:border-orange-500"
            />
          </div>

          {activeTab === 'live' && (
            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              {categories.slice(0, 8).map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    selectedCategory === cat
                      ? 'bg-blue-900 text-white shadow-xs'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  }`}
                >
                  {cat === 'all' ? 'બધી કેટેગરી' : cat}
                </button>
              ))}
            </div>
          )}

          {activeTab === 'bills' && (
            <div className="flex items-center gap-1.5 w-full sm:w-auto">
              <button
                onClick={() => setAuditMode('online_only')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-colors ${
                  auditMode === 'online_only'
                    ? 'bg-blue-900 text-white'
                    : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                }`}
              >
                ફક્ત ઓનલાઇન બિલ
              </button>
              <button
                onClick={() => setAuditMode('all_bills')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-colors ${
                  auditMode === 'all_bills'
                    ? 'bg-blue-900 text-white'
                    : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                }`}
              >
                બધા બિલ (ઓનલાઇન + કાઉન્ટર)
              </button>
            </div>
          )}

          {activeTab === 'log' && auditLog.length > 0 && (
            <button
              onClick={handleClearLog}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>લોગ સાફ કરો</span>
            </button>
          )}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-3 bg-neutral-50">
          {activeTab === 'live' && (
            <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="bg-neutral-900 text-white text-[11px] uppercase tracking-wider">
                    <th className="p-3">પ્રોડક્ટ / આઇટમ</th>
                    <th className="p-3">કેટેગરી</th>
                    <th className="p-3 text-center">ખરીદ ભાવ</th>
                    <th className="p-3 text-center">વેચાણ ભાવ</th>
                    <th className="p-3 text-center">હાજર સ્ટોક (સીધો લખો)</th>
                    <th className="p-3 text-right">કુલ મૂલ્ય</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-xs font-medium">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-12 text-neutral-400">
                        <Package className="w-12 h-12 mx-auto mb-2 text-neutral-300" />
                        <p className="font-bold text-sm">કોઈ પ્રોડક્ટ મળી નથી</p>
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((p) => {
                      const stock = typeof p.stock === 'number' ? p.stock : (Number(p.stock) || 0);
                      const isService = p.isService || p.stock === 'સેવા';
                      const price = Number(p.price || p.mrp) || 0;
                      const cost = Number(p.costPrice) || 0;
                      const itemValue = isService ? 0 : stock * price;
                      const displayName = p.nameGu || p.nameEn || 'Item';

                      return (
                        <tr key={p.id} className="hover:bg-orange-50/50 transition-colors">
                          <td className="p-3 flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-neutral-100 border border-neutral-300 flex items-center justify-center shrink-0 overflow-hidden">
                              {p.imageUrl ? (
                                <img src={p.imageUrl} alt={displayName} className="w-full h-full object-cover" />
                              ) : (
                                <span className="text-lg">📦</span>
                              )}
                            </div>
                            <div>
                              <p className="font-black text-neutral-900 line-clamp-1">{displayName}</p>
                              <p className="text-[10px] text-neutral-400 font-mono">કોડ: {p.id || 'N/A'}</p>
                            </div>
                          </td>

                          <td className="p-3">
                            <span className="bg-blue-100 text-blue-900 px-2 py-0.5 rounded-md font-bold text-[10px]">
                              {p.category || 'જનરલ'}
                            </span>
                          </td>

                          <td className="p-3 text-center font-mono text-rose-600 font-bold">
                            ₹{fmtCurrencyClean(cost)}
                          </td>

                          <td className="p-3 text-center font-mono text-emerald-700 font-bold">
                            ₹{fmtCurrencyClean(price)}
                          </td>

                          <td className="p-3 text-center">
                            {isService ? (
                              <span className="px-2.5 py-1 rounded-lg bg-purple-100 text-purple-800 text-[11px] font-black">
                                સેવા
                              </span>
                            ) : (
                              <div className="inline-flex items-center gap-1 bg-neutral-100 px-2 py-1 rounded-xl border border-neutral-300">
                                <button
                                  type="button"
                                  onClick={() => onUpdateStock(p.id, Math.max(0, stock - 1))}
                                  className="w-6 h-6 rounded-lg bg-white hover:bg-red-100 text-red-600 flex items-center justify-center font-black shadow-2xs cursor-pointer"
                                  title="૧ ઘટાડો"
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  key={`${p.id}-${stock}`}
                                  defaultValue={stock}
                                  onBlur={(e) => commitDirectInput(p.id, stock, e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      commitDirectInput(p.id, stock, (e.target as HTMLInputElement).value);
                                      (e.target as HTMLInputElement).blur();
                                    }
                                  }}
                                  className="w-14 text-center font-black text-neutral-900 bg-white border border-neutral-300 rounded-md py-0.5 text-xs focus:outline-none focus:border-orange-500"
                                />
                                <span className="text-[10px] font-bold text-neutral-500 pr-0.5">{p.unit || 'નંગ'}</span>
                                <button
                                  type="button"
                                  onClick={() => onUpdateStock(p.id, stock + 1)}
                                  className="w-6 h-6 rounded-lg bg-white hover:bg-emerald-100 text-emerald-700 flex items-center justify-center font-black shadow-2xs cursor-pointer"
                                  title="૧ વધારો"
                                >
                                  +
                                </button>
                                {isAdminUnlocked && onAddBatch && (
                                  <button
                                    type="button"
                                    onClick={() => onAddBatch(p)}
                                    className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black shadow-2xs cursor-pointer ml-0.5 whitespace-nowrap"
                                    title="નવા ભાવે નવો સ્ટોક ઉમેરો (ઓટો સરેરાશ)"
                                  >
                                    +બેચ
                                  </button>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="p-3 text-right font-mono font-black text-neutral-900">
                            ₹{fmtFixed(itemValue, 0)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'bills' && (
            <div className="space-y-2.5">
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3 text-xs text-blue-950 font-bold">
                🧾 આ લિસ્ટ તમારા સાચા ઓર્ડર/બિલમાંથી બનાવ્યું છે. અહીંથી સીધું જ જોઈ શકો છો કે કઈ વસ્તુ કેટલા બિલમાં વેચાઈ છે અને તેનો અત્યારનો સ્ટોક તરત સુધારી શકો છો.
              </div>
              <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[680px]">
                  <thead>
                    <tr className="bg-blue-950 text-white text-[11px] uppercase tracking-wider">
                      <th className="p-3">વસ્તુનું નામ</th>
                      <th className="p-3 text-center">વેચાયેલ નંગ</th>
                      <th className="p-3">બિલ નંબર અને ગ્રાહક</th>
                      <th className="p-3 text-center">છેલ્લું બિલ</th>
                      <th className="p-3 text-center">અત્યારનો સ્ટોક (સુધારો)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 text-xs">
                    {filteredBillRows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-12 text-neutral-400">
                          <Receipt className="w-12 h-12 mx-auto mb-2 text-neutral-300" />
                          <p className="font-bold text-sm">આ ફિલ્ટર માટે કોઈ બિલની વસ્તુ મળી નથી</p>
                        </td>
                      </tr>
                    ) : (
                      filteredBillRows.map((row) => {
                        const prod = row.productRef;
                        const stockNum = prod ? (typeof prod.stock === 'number' ? prod.stock : (Number(prod.stock) || 0)) : 0;

                        return (
                          <tr key={row.productKey} className="hover:bg-blue-50/40 align-top">
                            <td className="p-3">
                              <p className="font-black text-neutral-900">{row.productName}</p>
                              <p className="text-[10px] text-neutral-500">
                                {row.billCount} બિલમાં • ઓનલાઇન: {row.onlineQtySold} | કાઉન્ટર: {row.counterQtySold}
                              </p>
                            </td>
                            <td className="p-3 text-center">
                              <span className="inline-block px-2.5 py-1 rounded-lg bg-amber-100 text-amber-950 font-black">
                                {row.totalQtySold} {row.unit}
                              </span>
                            </td>
                            <td className="p-3">
                              <div className="flex flex-wrap gap-1 max-w-xs">
                                {row.bills.slice(0, 6).map((b, i) => (
                                  <span
                                    key={`${b.invoiceNo}-${i}`}
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                      b.isOnline
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                        : 'bg-neutral-100 text-neutral-700 border-neutral-200'
                                    }`}
                                    title={`${b.customerName} (${b.date})`}
                                  >
                                    {b.invoiceNo}: {b.qty}
                                  </span>
                                ))}
                                {row.bills.length > 6 && (
                                  <span className="text-[10px] font-bold text-neutral-500 px-1">
                                    +{row.bills.length - 6} વધુ
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="p-3 text-center text-[11px] font-bold text-neutral-600 whitespace-nowrap">
                              {row.lastBillDate || '-'}
                            </td>
                            <td className="p-3 text-center">
                              {prod ? (
                                <div className="inline-flex items-center gap-1 bg-neutral-100 px-2 py-1 rounded-xl border border-neutral-300">
                                  <button
                                    type="button"
                                    onClick={() => onUpdateStock(prod.id, Math.max(0, stockNum - 1))}
                                    className="w-6 h-6 rounded-lg bg-white hover:bg-red-100 text-red-600 font-black cursor-pointer"
                                  >
                                    -
                                  </button>
                                  <input
                                    type="number"
                                    key={`bill-${prod.id}-${stockNum}`}
                                    defaultValue={stockNum}
                                    onBlur={(e) => commitDirectInput(prod.id, stockNum, e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        commitDirectInput(prod.id, stockNum, (e.target as HTMLInputElement).value);
                                        (e.target as HTMLInputElement).blur();
                                      }
                                    }}
                                    className="w-14 text-center font-black text-neutral-900 bg-white border border-neutral-300 rounded-md py-0.5 text-xs focus:outline-none focus:border-blue-500"
                                  />
                                  <span className="text-[10px] font-bold text-neutral-500">{row.unit}</span>
                                  <button
                                    type="button"
                                    onClick={() => onUpdateStock(prod.id, stockNum + 1)}
                                    className="w-6 h-6 rounded-lg bg-white hover:bg-emerald-100 text-emerald-700 font-black cursor-pointer"
                                  >
                                    +
                                  </button>
                                  {isAdminUnlocked && onAddBatch && (
                                    <button
                                      type="button"
                                      onClick={() => onAddBatch(prod)}
                                      className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black cursor-pointer ml-0.5 whitespace-nowrap"
                                      title="નવા ભાવે નવો સ્ટોક ઉમેરો (ઓટો સરેરાશ)"
                                    >
                                      +બેચ
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[10px] font-bold text-neutral-400">યાદીમાં નથી</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'log' && (
            <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead>
                  <tr className="bg-emerald-900 text-white text-[11px] uppercase tracking-wider">
                    <th className="p-3">સમય</th>
                    <th className="p-3">વસ્તુનું નામ</th>
                    <th className="p-3 text-center">પહેલાં → હવે</th>
                    <th className="p-3 text-center">ફેરફાર</th>
                    <th className="p-3">કારણ / બિલ નં.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-xs">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-12 text-neutral-400">
                        <ClipboardList className="w-12 h-12 mx-auto mb-2 text-neutral-300" />
                        <p className="font-bold text-sm">હજી સુધી કોઈ સ્ટોક ફેરફાર નોંધાયો નથી</p>
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((entry) => (
                      <tr key={entry.id} className="hover:bg-emerald-50/40">
                        <td className="p-3 text-[11px] text-neutral-600 font-mono whitespace-nowrap">
                          {formatTime(entry.at)}
                        </td>
                        <td className="p-3 font-black text-neutral-900">{entry.productName}</td>
                        <td className="p-3 text-center font-bold text-neutral-800 whitespace-nowrap">
                          {entry.oldStock} → <span className="text-blue-900">{entry.newStock}</span>
                        </td>
                        <td className="p-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md font-black text-[11px] ${
                              entry.delta > 0
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {entry.delta > 0 ? `+${entry.delta}` : entry.delta}
                          </span>
                        </td>
                        <td className="p-3 text-neutral-700 font-bold">
                          {entry.reason}
                          {entry.refNo ? (
                            <span className="ml-1.5 text-[10px] font-mono bg-neutral-100 px-1.5 py-0.5 rounded border border-neutral-200">
                              #{entry.refNo}
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-white border-t border-neutral-200 flex items-center justify-between gap-2">
          <p className="text-[11px] text-neutral-600 font-bold">
            💡 સ્ટોક સીધો લખી Enter દબાવો અથવા (+)/(-) દબાવો — ફેરફાર તરત બધા ડિવાઈસમાં સેવ થશે.
          </p>
          <button
            onClick={onClose}
            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-md cursor-pointer shrink-0"
          >
            બંધ કરો
          </button>
        </div>

      </div>
    </div>
  );
};

