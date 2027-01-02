import React, { useState, useEffect, useMemo } from 'react';
import { ProductItem, PurchaseRecord } from '../types';
import { X, PackagePlus, Calculator, TrendingDown, TrendingUp, CheckCircle2, AlertTriangle, History } from 'lucide-react';
import {
  calculateWeightedAverageStock,
  fmtCurrencyClean,
  fmtFixed,
  safeNum,
  StockBatchCostMode
} from '../lib/numberUtils';

interface AddStockBatchModalProps {
  isOpen: boolean;
  product: ProductItem | null;
  onClose: () => void;
  onConfirm: (payload: {
    productId: string;
    newStock: number;
    newCostPrice: number;
    newSellingPrice: number;
    newLooseCostPrice?: number;
    addedQty: number;
    incomingUnitCost: number;
    mode: StockBatchCostMode;
    note?: string;
    purchaseRecord?: Omit<PurchaseRecord, 'id'>;
    historyEntry: NonNullable<ProductItem['costHistory']>[number];
  }) => void;
}

export const AddStockBatchModal: React.FC<AddStockBatchModalProps> = ({
  isOpen,
  product,
  onClose,
  onConfirm
}) => {
  const [addedQtyStr, setAddedQtyStr] = useState<string>('10');
  const [rateInputType, setRateInputType] = useState<'unit' | 'total'>('unit');
  const [incomingCostStr, setIncomingCostStr] = useState<string>('');
  const [totalBatchAmountStr, setTotalBatchAmountStr] = useState<string>('');
  const [sellingPriceStr, setSellingPriceStr] = useState<string>('');
  const [costMode, setCostMode] = useState<StockBatchCostMode>('weighted_avg');
  const [note, setNote] = useState<string>('');
  const [alsoAddPurchase, setAlsoAddPurchase] = useState<boolean>(false);
  const [supplierName, setSupplierName] = useState<string>('');
  const [supplierBillNo, setSupplierBillNo] = useState<string>('');
  const [purchaseStatus, setPurchaseStatus] = useState<'Paid' | 'Pending'>('Paid');

  useEffect(() => {
    if (isOpen && product) {
      const curCost = safeNum(product.costPrice, 0);
      const curSell = safeNum(product.price, 0);
      setAddedQtyStr('10');
      setRateInputType('unit');
      setIncomingCostStr(curCost > 0 ? fmtCurrencyClean(curCost) : '');
      setTotalBatchAmountStr(curCost > 0 ? fmtCurrencyClean(curCost * 10) : '');
      setSellingPriceStr(curSell > 0 ? fmtCurrencyClean(curSell) : '');
      setCostMode('weighted_avg');
      setNote('');
      setAlsoAddPurchase(false);
      setSupplierName('');
      setSupplierBillNo('');
      setPurchaseStatus('Paid');
    }
  }, [isOpen, product]);

  const oldStock = useMemo(() => {
    if (!product) return 0;
    return Math.max(0, safeNum(product.stock, 0));
  }, [product]);

  const oldCost = useMemo(() => {
    if (!product) return 0;
    return Math.max(0, safeNum(product.costPrice, 0));
  }, [product]);

  const addedQty = Math.max(0, safeNum(addedQtyStr, 0));

  const incomingUnitCost = useMemo(() => {
    if (rateInputType === 'total') {
      const totalAmt = Math.max(0, safeNum(totalBatchAmountStr, 0));
      return addedQty > 0 ? Number((totalAmt / addedQty).toFixed(2)) : 0;
    }
    return Math.max(0, safeNum(incomingCostStr, 0));
  }, [rateInputType, incomingCostStr, totalBatchAmountStr, addedQty]);

  const calc = useMemo(
    () => calculateWeightedAverageStock(oldStock, oldCost, addedQty, incomingUnitCost, costMode),
    [oldStock, oldCost, addedQty, incomingUnitCost, costMode]
  );

  const sellingPrice = Math.max(0, safeNum(sellingPriceStr, safeNum(product?.price, 0)));
  const profitPerUnit = Number((sellingPrice - calc.newAvgCost).toFixed(2));
  const profitPct = sellingPrice > 0 ? (profitPerUnit / sellingPrice) * 100 : 0;

  const hasBoxOption = Boolean(product && (product.hasBoxOption || product.boxPackingQty));
  const boxPackingQty = Math.max(1, safeNum(product?.boxPackingQty, 10));
  const nextLooseCost = hasBoxOption && calc.newAvgCost > 0
    ? Number((calc.newAvgCost / boxPackingQty).toFixed(2))
    : product?.looseCostPrice;

  if (!isOpen || !product) return null;

  const unitLabel = product.unit || 'નંગ';
  const costDelta = Number((calc.newAvgCost - oldCost).toFixed(2));

  const handleQtyChange = (val: string) => {
    setAddedQtyStr(val);
    const q = Math.max(0, safeNum(val, 0));
    if (rateInputType === 'unit') {
      const u = Math.max(0, safeNum(incomingCostStr, 0));
      setTotalBatchAmountStr(q > 0 && u > 0 ? fmtCurrencyClean(q * u) : '');
    }
  };

  const handleUnitCostChange = (val: string) => {
    setIncomingCostStr(val);
    const u = Math.max(0, safeNum(val, 0));
    if (addedQty > 0 && u >= 0) {
      setTotalBatchAmountStr(fmtCurrencyClean(addedQty * u));
    }
  };

  const handleTotalBatchChange = (val: string) => {
    setTotalBatchAmountStr(val);
    const tot = Math.max(0, safeNum(val, 0));
    if (addedQty > 0) {
      setIncomingCostStr(fmtCurrencyClean(tot / addedQty));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (addedQty <= 0) return;

    const now = Date.now();
    const todayStr = new Date().toLocaleDateString('en-GB');
    const historyEntry: NonNullable<ProductItem['costHistory']>[number] = {
      id: `batch-${now}-${Math.random().toString(36).slice(2, 6)}`,
      at: now,
      oldStock: calc.oldStock,
      oldCost: calc.oldCost,
      addedQty: calc.addedQty,
      newBatchCost: calc.newBatchCost,
      newStock: calc.newTotalStock,
      avgCost: calc.newAvgCost,
      sellingPrice,
      mode: costMode,
      note: note.trim() || undefined
    };

    const purchaseRecord = alsoAddPurchase
      ? {
          supplierName: supplierName.trim() || note.trim() || 'સ્ટોક ખરીદી',
          billNo: supplierBillNo.trim() || `STK-${String(now).slice(-5)}`,
          date: todayStr,
          totalAmount: Number(calc.newBatchTotalValue.toFixed(2)),
          itemsCount: calc.addedQty,
          paymentStatus: purchaseStatus
        }
      : undefined;

    onConfirm({
      productId: product.id,
      newStock: calc.newTotalStock,
      newCostPrice: calc.newAvgCost,
      newSellingPrice: sellingPrice,
      newLooseCostPrice: nextLooseCost,
      addedQty: calc.addedQty,
      incomingUnitCost: calc.newBatchCost,
      mode: costMode,
      note: note.trim() || undefined,
      purchaseRecord,
      historyEntry
    });
  };

  const costHistory = Array.isArray(product.costHistory) ? product.costHistory : [];

  return (
    <div
      className="fixed inset-0 z-[10050] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[94vh] flex flex-col border-4 border-emerald-600 overflow-hidden text-neutral-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0B1E48] via-indigo-950 to-emerald-950 text-white p-4 sm:p-5 flex items-center justify-between border-b border-indigo-900">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500 text-black flex items-center justify-center shrink-0 shadow-md">
              <PackagePlus className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white truncate">
                  નવો સ્ટોક ઉમેરો &amp; સરેરાશ ભાવ મેચ કરો
                </h2>
                {product.itemCode && (
                  <span className="bg-amber-400 text-black text-[10px] font-mono font-black px-2 py-0.5 rounded-md">
                    #{product.itemCode}
                  </span>
                )}
              </div>
              <p className="text-xs text-emerald-200 font-bold truncate mt-0.5">
                {product.nameGu} {product.nameEn ? `(${product.nameEn})` : ''} • એકમ: {unitLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-neutral-50">
          {/* Step 1: Old Stock Snapshot */}
          <div className="bg-white rounded-2xl border border-neutral-200 p-3.5 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black text-neutral-700">📦 હાલ દુકાનમાં પડેલો જૂનો સ્ટોક</span>
              <span className="text-[11px] font-bold text-neutral-500">હાલનો વેચાણ ભાવ: ₹{fmtCurrencyClean(product.price)}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-2">
                <span className="text-[10px] font-bold text-blue-800 block">હાજર સ્ટોક</span>
                <span className="text-sm sm:text-base font-black text-blue-950 font-mono">
                  {fmtCurrencyClean(oldStock)} {unitLabel}
                </span>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-2">
                <span className="text-[10px] font-bold text-amber-800 block">જૂનો ખરીદ ભાવ</span>
                <span className="text-sm sm:text-base font-black text-amber-950 font-mono">
                  ₹{fmtCurrencyClean(oldCost)}
                </span>
              </div>
              <div className="bg-neutral-100 border border-neutral-200 rounded-xl p-2">
                <span className="text-[10px] font-bold text-neutral-600 block">જૂની કુલ રકમ</span>
                <span className="text-sm sm:text-base font-black text-neutral-900 font-mono">
                  ₹{fmtCurrencyClean(calc.oldTotalValue)}
                </span>
              </div>
            </div>
          </div>

          {/* Step 2: Incoming New Stock Inputs */}
          <div className="bg-white rounded-2xl border-2 border-emerald-300 p-3.5 sm:p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-black text-emerald-950 flex items-center gap-1.5">
                <span>🚚 નવો આવેલો માલ દાખલ કરો</span>
              </span>
              <div className="flex items-center bg-neutral-100 rounded-xl p-0.5 border border-neutral-300 text-[11px] font-black">
                <button
                  type="button"
                  onClick={() => setRateInputType('unit')}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                    rateInputType === 'unit'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  ૧ {unitLabel} નો ભાવ
                </button>
                <button
                  type="button"
                  onClick={() => setRateInputType('total')}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                    rateInputType === 'total'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  કુલ બિલ રકમ
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Added Qty */}
              <div>
                <label className="text-[11px] font-black text-neutral-700 block mb-1">
                  નવો આવેલો સ્ટોક (+ {unitLabel}) *
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={addedQtyStr}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => handleQtyChange(e.target.value)}
                  placeholder="દા.ત. 10"
                  className="w-full font-mono font-black text-base p-2.5 bg-emerald-50 border-2 border-emerald-400 rounded-xl focus:outline-none focus:border-emerald-600 text-emerald-950"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {[5, 10, 20, 50, 100].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleQtyChange(String(q))}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-black border cursor-pointer transition-colors ${
                        Number(addedQtyStr) === q
                          ? 'bg-emerald-600 text-white border-emerald-700'
                          : 'bg-neutral-100 hover:bg-emerald-100 text-neutral-800 border-neutral-300'
                      }`}
                    >
                      +{q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Incoming Purchase Rate or Total Bill */}
              <div>
                {rateInputType === 'unit' ? (
                  <>
                    <label className="text-[11px] font-black text-neutral-700 block mb-1">
                      નવા માલનો ખરીદ ભાવ (₹ / {unitLabel}) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={incomingCostStr}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => handleUnitCostChange(e.target.value)}
                      placeholder="દા.ત. 9 કે 7"
                      className="w-full font-mono font-black text-base p-2.5 bg-amber-50 border-2 border-amber-400 rounded-xl focus:outline-none focus:border-amber-600 text-amber-950"
                    />
                    <p className="text-[10px] font-bold text-neutral-500 mt-1">
                      નવા માલની રકમ: <span className="text-neutral-900 font-black">₹{fmtCurrencyClean(calc.newBatchTotalValue)}</span>
                    </p>
                  </>
                ) : (
                  <>
                    <label className="text-[11px] font-black text-neutral-700 block mb-1">
                      આ નવા માલની કુલ ખરીદ રકમ (₹) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={totalBatchAmountStr}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => handleTotalBatchChange(e.target.value)}
                      placeholder="દા.ત. 70"
                      className="w-full font-mono font-black text-base p-2.5 bg-amber-50 border-2 border-amber-400 rounded-xl focus:outline-none focus:border-amber-600 text-amber-950"
                    />
                    <p className="text-[10px] font-bold text-neutral-500 mt-1">
                      ૧ {unitLabel} દીઠ ભાવ: <span className="text-emerald-700 font-black">₹{fmtCurrencyClean(incomingUnitCost)}</span>
                    </p>
                  </>
                )}
              </div>

              {/* Selling Price (Default Keep Same) */}
              <div>
                <label className="text-[11px] font-black text-neutral-700 block mb-1">
                  વેચાણ ભાવ (₹ / {unitLabel})
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={sellingPriceStr}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setSellingPriceStr(e.target.value)}
                  placeholder="વેચાણ ભાવ એ જ રહેશે"
                  className="w-full font-mono font-black text-base p-2.5 bg-white border-2 border-neutral-300 rounded-xl focus:outline-none focus:border-blue-600 text-neutral-900"
                />
                <p className="text-[10px] font-bold text-neutral-500 mt-1">
                  ખાલી ન બદલો તો હાલનો ભાવ (₹{fmtCurrencyClean(product.price)}) ચાલુ રહેશે
                </p>
              </div>
            </div>

            {/* Cost Averaging Mode Selector */}
            <div className="pt-2 border-t border-neutral-200">
              <span className="text-[11px] font-black text-neutral-700 block mb-1.5">
                ખરીદ ભાવ કેવી રીતે ગણવો? (Cost Calculation Method):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setCostMode('weighted_avg')}
                  className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                    costMode === 'weighted_avg'
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                      : 'bg-neutral-50 hover:bg-neutral-100 text-neutral-800 border-neutral-300'
                  }`}
                >
                  <div className="text-xs font-black flex items-center gap-1">
                    <Calculator className="w-3.5 h-3.5" />
                    <span>ઓટો સરેરાશ ભાવ</span>
                  </div>
                  <div className={`text-[10px] mt-0.5 font-bold ${costMode === 'weighted_avg' ? 'text-emerald-100' : 'text-neutral-500'}`}>
                    જૂનો + નવો સ્ટોક કુલ રકમ મેચ (Recommended)
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setCostMode('replace')}
                  className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                    costMode === 'replace'
                      ? 'bg-blue-700 text-white border-blue-800 shadow-xs'
                      : 'bg-neutral-50 hover:bg-neutral-100 text-neutral-800 border-neutral-300'
                  }`}
                >
                  <div className="text-xs font-black">નવો ભાવ જ રાખો</div>
                  <div className={`text-[10px] mt-0.5 font-bold ${costMode === 'replace' ? 'text-blue-100' : 'text-neutral-500'}`}>
                    સીધો ₹{fmtCurrencyClean(incomingUnitCost)} સેટ થાય
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setCostMode('keep_old')}
                  className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                    costMode === 'keep_old'
                      ? 'bg-neutral-800 text-white border-neutral-900 shadow-xs'
                      : 'bg-neutral-50 hover:bg-neutral-100 text-neutral-800 border-neutral-300'
                  }`}
                >
                  <div className="text-xs font-black">જૂનો ભાવ જ રાખો</div>
                  <div className={`text-[10px] mt-0.5 font-bold ${costMode === 'keep_old' ? 'text-neutral-300' : 'text-neutral-500'}`}>
                    ફક્ત સ્ટોક વધે (₹{fmtCurrencyClean(oldCost)} રહે)
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* Step 3: Live Total Balance Match Preview */}
          <div className="bg-gradient-to-br from-blue-950 via-indigo-950 to-slate-900 text-white rounded-2xl p-4 shadow-md border border-indigo-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2">
              <span className="text-xs sm:text-sm font-black text-amber-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>સેવ થયા પછીનો કુલ હિસાબ (ઓટો મેચ પ્રિવ્યુ)</span>
              </span>
              {costDelta !== 0 && (
                <span
                  className={`text-[11px] font-black px-2 py-0.5 rounded-md flex items-center gap-1 ${
                    costDelta < 0 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40' : 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                  }`}
                >
                  {costDelta < 0 ? <TrendingDown className="w-3.5 h-3.5" /> : <TrendingUp className="w-3.5 h-3.5" />}
                  <span>
                    ખરીદ ભાવ: ₹{fmtCurrencyClean(oldCost)} → ₹{fmtCurrencyClean(calc.newAvgCost)}
                  </span>
                </span>
              )}
            </div>

            {costMode === 'weighted_avg' && oldStock > 0 && addedQty > 0 && (
              <div className="bg-white/10 rounded-xl p-2.5 text-[11px] font-bold text-blue-100 leading-relaxed">
                <div>
                  🧮 જૂનો માલ: <span className="text-white font-mono">{fmtCurrencyClean(oldStock)} × ₹{fmtCurrencyClean(oldCost)} = ₹{fmtCurrencyClean(calc.oldTotalValue)}</span>
                  <span className="mx-2 text-amber-300">+</span>
                  નવો માલ: <span className="text-white font-mono">{fmtCurrencyClean(addedQty)} × ₹{fmtCurrencyClean(incomingUnitCost)} = ₹{fmtCurrencyClean(calc.newBatchTotalValue)}</span>
                </div>
                <div className="mt-1 text-emerald-300 font-black">
                  = કુલ {fmtCurrencyClean(calc.newTotalStock)} {unitLabel} ની કુલ રકમ ₹{fmtCurrencyClean(calc.newTotalValue)} ÷ {fmtCurrencyClean(calc.newTotalStock)} = સરેરાશ ભાવ ₹{fmtCurrencyClean(calc.newAvgCost)} / {unitLabel}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="bg-white/10 rounded-xl p-2.5 border border-white/10">
                <span className="text-[10px] text-blue-200 font-bold block">નવો કુલ સ્ટોક</span>
                <span className="text-base font-black text-white font-mono">
                  {fmtCurrencyClean(calc.newTotalStock)} {unitLabel}
                </span>
              </div>
              <div className="bg-emerald-500/20 rounded-xl p-2.5 border border-emerald-400/40">
                <span className="text-[10px] text-emerald-200 font-bold block">નવો ખરીદ ભાવ</span>
                <span className="text-base font-black text-emerald-300 font-mono">
                  ₹{fmtCurrencyClean(calc.newAvgCost)}
                </span>
              </div>
              <div className="bg-white/10 rounded-xl p-2.5 border border-white/10">
                <span className="text-[10px] text-blue-200 font-bold block">કુલ સ્ટોક મૂલ્ય</span>
                <span className="text-base font-black text-amber-300 font-mono">
                  ₹{fmtCurrencyClean(calc.newTotalValue)}
                </span>
              </div>
              <div className={`rounded-xl p-2.5 border ${profitPerUnit >= 0 ? 'bg-white/10 border-white/10' : 'bg-rose-500/30 border-rose-400'}`}>
                <span className="text-[10px] text-blue-200 font-bold block">નફો / {unitLabel}</span>
                <span className={`text-base font-black font-mono ${profitPerUnit >= 0 ? 'text-emerald-300' : 'text-rose-200'}`}>
                  {profitPerUnit >= 0 ? '+' : ''}₹{fmtCurrencyClean(profitPerUnit)}
                </span>
                {sellingPrice > 0 && (
                  <span className="block text-[9.5px] text-blue-200 font-bold">
                    ({fmtFixed(profitPct, 1)}%)
                  </span>
                )}
              </div>
            </div>

            {hasBoxOption && calc.newAvgCost > 0 && (
              <div className="text-[11px] font-bold text-amber-200 bg-white/5 px-3 py-1.5 rounded-lg border border-white/10">
                ✂️ છૂટક વેચાણ ({boxPackingQty} નંગનું બોક્સ): છૂટક ૧ નંગનો ખરીદ ભાવ પણ આપમેળે <span className="text-white font-black">₹{fmtCurrencyClean(nextLooseCost)}</span> અપડેટ થશે.
              </div>
            )}

            {profitPerUnit < 0 && (
              <div className="flex items-center gap-2 bg-rose-600/90 text-white text-xs font-black px-3 py-2 rounded-xl">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>ચેતવણી: વેચાણ ભાવ (₹{fmtCurrencyClean(sellingPrice)}) નવા સરેરાશ ખરીદ ભાવ (₹{fmtCurrencyClean(calc.newAvgCost)}) કરતાં ઓછો છે!</span>
              </div>
            )}
          </div>

          {/* Optional Note & CA Purchase Register Checkbox */}
          <div className="bg-white rounded-2xl border border-neutral-200 p-3.5 space-y-2.5">
            <div>
              <label className="text-[11px] font-bold text-neutral-700 block mb-1">
                નોંધ / વેપારીની વિગત (વૈકલ્પિક)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="દા.ત. રાજેશ સ્ટેશનરી - નવો લોટ ₹7 ભાવે"
                className="w-full text-xs font-bold p-2 bg-neutral-50 border border-neutral-300 rounded-xl focus:outline-none focus:border-blue-500"
              />
            </div>

            <label className="flex items-center gap-2 cursor-pointer text-xs font-black text-neutral-800 pt-1">
              <input
                type="checkbox"
                checked={alsoAddPurchase}
                onChange={(e) => setAlsoAddPurchase(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 cursor-pointer"
              />
              <span>🧾 આ ખરીદી CA ખરીદી રજિસ્ટર (Purchases) માં પણ ઉમેરો (₹{fmtCurrencyClean(calc.newBatchTotalValue)})</span>
            </label>

            {alsoAddPurchase && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1.5 border-t border-neutral-200">
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="વેપારી / પાર્ટીનું નામ"
                  className="text-xs font-bold p-2 border border-neutral-300 rounded-lg bg-neutral-50"
                />
                <input
                  type="text"
                  value={supplierBillNo}
                  onChange={(e) => setSupplierBillNo(e.target.value)}
                  placeholder="ખરીદી બિલ નં."
                  className="text-xs font-bold p-2 border border-neutral-300 rounded-lg bg-neutral-50"
                />
                <select
                  value={purchaseStatus}
                  onChange={(e) => setPurchaseStatus(e.target.value as 'Paid' | 'Pending')}
                  className="text-xs font-bold p-2 border border-neutral-300 rounded-lg bg-neutral-50"
                >
                  <option value="Paid">ચૂકવેલ (Paid)</option>
                  <option value="Pending">બાકી (Pending)</option>
                </select>
              </div>
            )}
          </div>

          {/* Batch History if available */}
          {costHistory.length > 0 && (
            <div className="bg-white rounded-2xl border border-neutral-200 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-black text-neutral-800 mb-2">
                <History className="w-4 h-4 text-indigo-600" />
                <span>અગાઉ આવેલા નવા સ્ટોક &amp; ભાવ ફેરફારની હિસ્ટ્રી</span>
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {costHistory.slice(0, 8).map((h) => {
                  const dStr = (() => {
                    try {
                      return new Date(h.at).toLocaleDateString('en-GB');
                    } catch {
                      return '';
                    }
                  })();
                  return (
                    <div
                      key={h.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-neutral-50 px-2.5 py-1.5 rounded-lg border border-neutral-200"
                    >
                      <span className="font-bold text-neutral-700">
                        <span className="text-neutral-400 font-mono mr-1.5">{dStr}</span>
                        જૂનો {fmtCurrencyClean(h.oldStock)}@₹{fmtCurrencyClean(h.oldCost)} + નવો{' '}
                        <span className="text-emerald-700 font-black">{fmtCurrencyClean(h.addedQty)}@₹{fmtCurrencyClean(h.newBatchCost)}</span>
                        {h.note ? <span className="text-neutral-500 ml-1">({h.note})</span> : null}
                      </span>
                      <span className="font-mono font-black text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                        કુલ {fmtCurrencyClean(h.newStock)} • સરેરાશ ₹{fmtCurrencyClean(h.avgCost)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer Submit Buttons */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-neutral-200 hover:bg-neutral-300 text-neutral-800 rounded-xl text-xs font-black cursor-pointer"
            >
              રદ કરો
            </button>
            <button
              type="submit"
              disabled={addedQty <= 0}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-black shadow-md cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>સ્ટોક (+{fmtCurrencyClean(addedQty)}) &amp; સરેરાશ ભાવ (₹{fmtCurrencyClean(calc.newAvgCost)}) સેવ કરો</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
