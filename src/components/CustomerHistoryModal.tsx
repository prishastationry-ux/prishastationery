import React, { useMemo, useState, useEffect } from 'react';
import {
  X,
  Search,
  Phone,
  User,
  Receipt,
  Package,
  Printer,
  RotateCcw,
  MessageCircle,
  BookOpen,
  Tag,
  Copy,
  Check,
  Wallet,
  CreditCard,
  Clock
} from 'lucide-react';
import { KhataAccount, KhataTransaction, OrderRecord, StoreSettings } from '../types';
import { fmtCurrencyClean, fmtFixed, safeNum } from '../lib/numberUtils';

interface CustomerHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: OrderRecord[];
  khataAccounts: KhataAccount[];
  khataTransactions: KhataTransaction[];
  storeSettings: StoreSettings;
  storeLabel: string;
  onViewInvoice: (order: OrderRecord) => void;
  onRepeatOrder: (order: OrderRecord) => void;
  showToast: (msg: string) => void;
  initialSearchQuery?: string;
}

interface ItemAggregate {
  key: string;
  name: string;
  unit: string;
  totalQty: number;
  totalAmount: number;
  billCount: number;
  lastRate: number;
  minRate: number;
  maxRate: number;
  lastDate: string;
}

interface CustomerProfile {
  key: string;
  name: string;
  mobile: string;
  normalizedMobile: string;
  orders: OrderRecord[];
  cancelledCount: number;
  totalBills: number;
  totalItemsQty: number;
  totalSubtotal: number;
  totalDiscount: number;
  totalSpent: number;
  paidCashAmount: number;
  paidUpiOnlineAmount: number;
  billPendingAmount: number;
  khataAccount: KhataAccount | null;
  khataTransactions: KhataTransaction[];
  khataBalance: number;
  totalNetDue: number;
  lastOrderTimestamp: number;
  lastOrderDate: string;
  itemsSummary: ItemAggregate[];
}

const normalizePhone10 = (raw?: string): string => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
};

const parseOrderDateMs = (o: OrderRecord): number => {
  if (typeof o.timestamp === 'number' && Number.isFinite(o.timestamp) && o.timestamp > 0) {
    return o.timestamp;
  }
  const d = String(o.date || '').trim();
  const match = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (match) {
    const [, dd, mm, yyyy] = match;
    const ms = new Date(Number(yyyy), Number(mm) - 1, Number(dd)).getTime();
    if (Number.isFinite(ms)) return ms;
  }
  return 0;
};

export const CustomerHistoryModal: React.FC<CustomerHistoryModalProps> = ({
  isOpen,
  onClose,
  orders,
  khataAccounts,
  khataTransactions,
  storeSettings,
  storeLabel,
  onViewInvoice,
  onRepeatOrder,
  showToast,
  initialSearchQuery = '',
}) => {
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);

  useEffect(() => {
    if (isOpen) {
      setSearchQuery(initialSearchQuery || '');
    }
  }, [isOpen, initialSearchQuery]);
  const [filterMode, setFilterMode] = useState<'all' | 'due' | 'repeat' | 'discounted'>('all');
  const [selectedCustomerKey, setSelectedCustomerKey] = useState<string>('');
  const [detailTab, setDetailTab] = useState<'bills' | 'items' | 'khata'>('bills');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Build consolidated customer ledger from orders + Khata accounts
  const customers = useMemo<CustomerProfile[]>(() => {
    const map = new Map<string, CustomerProfile>();
    const customerKhatas = (khataAccounts || []).filter(k => k && k.type === 'customer');

    const ensureProfile = (key: string, name: string, mobile: string, normMob: string): CustomerProfile => {
      const existing = map.get(key);
      if (existing) {
        if ((!existing.name || existing.name === 'Happy Customer' || existing.name === 'રોકડ ગ્રાહક') && name) {
          existing.name = name;
        }
        if (!existing.mobile && mobile) {
          existing.mobile = mobile;
          existing.normalizedMobile = normMob;
        }
        return existing;
      }
      const created: CustomerProfile = {
        key,
        name: name || 'ગ્રાહક',
        mobile: mobile || '',
        normalizedMobile: normMob,
        orders: [],
        cancelledCount: 0,
        totalBills: 0,
        totalItemsQty: 0,
        totalSubtotal: 0,
        totalDiscount: 0,
        totalSpent: 0,
        paidCashAmount: 0,
        paidUpiOnlineAmount: 0,
        billPendingAmount: 0,
        khataAccount: null,
        khataTransactions: [],
        khataBalance: 0,
        totalNetDue: 0,
        lastOrderTimestamp: 0,
        lastOrderDate: '-',
        itemsSummary: [],
      };
      map.set(key, created);
      return created;
    };

    // 1. Group Orders
    (orders || []).forEach(order => {
      if (!order) return;
      const rawName = String(order.customerName || '').trim();
      const rawMobile = String(order.mobile || '').trim();
      const normMob = normalizePhone10(rawMobile);
      const isValidMobile = normMob.length >= 8;

      const key = isValidMobile
        ? `mob:${normMob}`
        : rawName && !['happy customer', 'walk-in', 'રોકડ ગ્રાહક'].includes(rawName.toLowerCase())
          ? `name:${rawName.toLowerCase()}`
          : 'walkin:anonymous';

      const displayName =
        key === 'walkin:anonymous'
          ? 'રોકડ / Walk-in ગ્રાહકો (નંબર વગર)'
          : rawName || (isValidMobile ? `ગ્રાહક (${normMob})` : 'ગ્રાહક');

      const prof = ensureProfile(key, displayName, rawMobile, normMob);

      if (order.orderStatus === 'cancelled') {
        prof.cancelledCount += 1;
        return;
      }

      prof.orders.push(order);
      prof.totalBills += 1;

      const sub = safeNum(order.subtotal);
      const disc = safeNum(order.discount);
      const tot = safeNum(order.total);

      prof.totalSubtotal += sub > 0 ? sub : tot + disc;
      prof.totalDiscount += disc;
      prof.totalSpent += tot;

      const isCreditOrPending =
        order.paymentMode === 'બાકી (Credit)' ||
        order.paymentStatus === 'બાકી' ||
        order.paymentStatus === 'Pending';

      if (isCreditOrPending) {
        prof.billPendingAmount += tot;
      } else if (order.paymentMode === 'Cash') {
        prof.paidCashAmount += tot;
      } else {
        prof.paidUpiOnlineAmount += tot;
      }

      const ts = parseOrderDateMs(order);
      if (ts >= prof.lastOrderTimestamp) {
        prof.lastOrderTimestamp = ts;
        prof.lastOrderDate = order.date || prof.lastOrderDate;
      }

      (order.items || []).forEach(it => {
        if (!it) return;
        prof.totalItemsQty += safeNum(it.qty);
      });
    });

    // 2. Link Customer Khata Accounts & Transactions
    customerKhatas.forEach(acc => {
      const normMob = normalizePhone10(acc.phone);
      const accNameLow = String(acc.name || '').trim().toLowerCase();
      let targetKey = normMob.length >= 8 ? `mob:${normMob}` : accNameLow ? `name:${accNameLow}` : '';

      if (!targetKey) return;
      // Check if name profile matches when phone differs
      if (!map.has(targetKey) && accNameLow) {
        const byName = Array.from(map.values()).find(p => p.name.trim().toLowerCase() === accNameLow);
        if (byName) targetKey = byName.key;
      }

      const prof = ensureProfile(targetKey, acc.name, acc.phone, normMob);
      prof.khataAccount = acc;
      prof.khataBalance = safeNum(acc.balance);
      const accTxs = (khataTransactions || [])
        .filter(t => t && t.accountId === acc.id)
        .sort((a, b) => safeNum(b.createdAt) - safeNum(a.createdAt));
      prof.khataTransactions = accTxs;
      if (prof.lastOrderDate === '-' && acc.lastTransactionDate) {
        prof.lastOrderDate = acc.lastTransactionDate;
      }
    });

    // 3. Sort orders per customer & build item-wise consolidated summary
    const list = Array.from(map.values()).map(prof => {
      prof.orders.sort((a, b) => parseOrderDateMs(b) - parseOrderDateMs(a));

      const itemMap = new Map<string, ItemAggregate>();
      prof.orders.forEach(order => {
        const seenInOrder = new Set<string>();
        (order.items || []).forEach(it => {
          if (!it || !it.name) return;
          const cleanName = String(it.name).trim();
          const unit = String(it.unit || 'નંગ').trim();
          const itemKey = `${cleanName.toLowerCase()}__${unit.toLowerCase()}`;
          const qty = safeNum(it.qty);
          const rate = safeNum(it.price);
          const lineAmt = safeNum(it.total) > 0 ? safeNum(it.total) : rate * qty;

          const existing = itemMap.get(itemKey);
          if (existing) {
            existing.totalQty += qty;
            existing.totalAmount += lineAmt;
            if (!seenInOrder.has(itemKey)) {
              existing.billCount += 1;
              seenInOrder.add(itemKey);
            }
            existing.minRate = Math.min(existing.minRate, rate);
            existing.maxRate = Math.max(existing.maxRate, rate);
          } else {
            seenInOrder.add(itemKey);
            itemMap.set(itemKey, {
              key: itemKey,
              name: cleanName,
              unit,
              totalQty: qty,
              totalAmount: lineAmt,
              billCount: 1,
              lastRate: rate,
              minRate: rate,
              maxRate: rate,
              lastDate: order.date || '-',
            });
          }
        });
      });

      prof.itemsSummary = Array.from(itemMap.values()).sort((a, b) => b.totalAmount - a.totalAmount);
      // Avoid double counting if bill due is already tracked in Khata: take max or show separately
      prof.totalNetDue = prof.khataAccount
        ? Math.max(prof.khataBalance, prof.billPendingAmount)
        : prof.billPendingAmount;

      return prof;
    });

    // Sort: recent activity first, anonymous walk-in last
    return list.sort((a, b) => {
      if (a.key === 'walkin:anonymous') return 1;
      if (b.key === 'walkin:anonymous') return -1;
      if (b.lastOrderTimestamp !== a.lastOrderTimestamp) {
        return b.lastOrderTimestamp - a.lastOrderTimestamp;
      }
      return b.totalSpent - a.totalSpent;
    });
  }, [orders, khataAccounts, khataTransactions]);

  // Live filtered customers
  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');

    return customers.filter(c => {
      if (filterMode === 'due' && c.totalNetDue <= 0) return false;
      if (filterMode === 'repeat' && c.totalBills < 2) return false;
      if (filterMode === 'discounted' && c.totalDiscount <= 0) return false;

      if (!q) return true;
      if (c.name.toLowerCase().includes(q)) return true;
      if (c.mobile.toLowerCase().includes(q)) return true;
      if (qDigits && c.normalizedMobile.includes(qDigits)) return true;
      if (c.orders.some(o => String(o.invoiceNo || '').toLowerCase().includes(q))) return true;
      return false;
    });
  }, [customers, searchQuery, filterMode]);

  // Auto-select first matching customer when list changes or selected customer disappears
  useEffect(() => {
    if (!isOpen) return;
    if (filteredCustomers.length === 0) {
      setSelectedCustomerKey('');
      return;
    }
    const stillExists = filteredCustomers.some(c => c.key === selectedCustomerKey);
    if (!stillExists) {
      setSelectedCustomerKey(filteredCustomers[0].key);
      setExpandedOrderId(filteredCustomers[0].orders[0]?.id || null);
    }
  }, [filteredCustomers, selectedCustomerKey, isOpen]);

  const selectedCustomer = useMemo(
    () => filteredCustomers.find(c => c.key === selectedCustomerKey) || filteredCustomers[0] || null,
    [filteredCustomers, selectedCustomerKey]
  );

  // Overall top summary metrics
  const globalStats = useMemo(() => {
    return customers.reduce(
      (acc, c) => {
        if (c.key !== 'walkin:anonymous') acc.namedCustomers += 1;
        acc.totalSpent += c.totalSpent;
        acc.totalDiscount += c.totalDiscount;
        acc.totalDue += Math.max(0, c.totalNetDue);
        return acc;
      },
      { namedCustomers: 0, totalSpent: 0, totalDiscount: 0, totalDue: 0 }
    );
  }, [customers]);

  if (!isOpen) return null;

  const buildWhatsAppSummary = (c: CustomerProfile): string => {
    const storeName = storeSettings.storeNameGu || storeSettings.storeNameEn || 'PRISHA STATIONERY';
    const lines = [
      `જય માતાજી ${c.name} 🙏`,
      `*${storeName}* માંથી આપનો કુલ ખરીદી હિસાબ:`,
      `• કુલ બિલ: ${c.totalBills} (${c.totalItemsQty} વસ્તુઓ)`,
      `• કુલ ખરીદી રકમ: ₹${fmtCurrencyClean(c.totalSpent)}`,
    ];
    if (c.totalDiscount > 0) {
      lines.push(`• આપને મળેલ કુલ ડિસ્કાઉન્ટ: ₹${fmtCurrencyClean(c.totalDiscount)}`);
    }
    if (c.totalNetDue > 0) {
      lines.push(`• બાકી / ઉધાર રકમ: *₹${fmtCurrencyClean(c.totalNetDue)}*`);
    } else {
      lines.push(`• બાકી રકમ: ₹0 (સંપૂર્ણ જમા)`);
    }
    if (c.lastOrderDate && c.lastOrderDate !== '-') {
      lines.push(`• છેલ્લું બિલ તારીખ: ${c.lastOrderDate}`);
    }
    lines.push(`આભાર! 🙏`);
    return lines.join('\n');
  };

  const getWhatsAppHref = (c: CustomerProfile): string | null => {
    if (!c.normalizedMobile || c.normalizedMobile.length < 10) return null;
    const text = encodeURIComponent(buildWhatsAppSummary(c));
    return `https://wa.me/91${c.normalizedMobile}?text=${text}`;
  };

  const handleCopySummary = async (c: CustomerProfile) => {
    try {
      await navigator.clipboard.writeText(buildWhatsAppSummary(c));
      setCopiedSummary(true);
      showToast('📋 ગ્રાહકનો હિસાબ કોપી થઈ ગયો!');
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      showToast('⚠️ કોપી કરવામાં મુશ્કેલી આવી.');
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/75 z-[45] flex items-center justify-center p-2 sm:p-4 no-print">
      <div className="bg-white rounded-2xl w-full max-w-6xl h-[92vh] flex flex-col border border-slate-300 shadow-2xl overflow-hidden">
        {/* TOP WORKSPACE BAR (Admin Only) */}
        <div className="bg-slate-900 text-white px-4 py-3 sm:px-6 flex items-center justify-between gap-3 shrink-0 border-b border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <User className="w-5 h-5 text-amber-400 shrink-0" />
              <h2 className="text-base sm:text-lg font-black truncate">
                ગ્રાહક મેન્યુ & મોબાઇલ નંબર હિસ્ટ્રી
              </h2>
              <span className="hidden md:inline-block text-[11px] font-bold text-slate-300 bg-slate-800 px-2 py-0.5 rounded border border-slate-700 whitespace-nowrap">
                ફક્ત એડમિન લોગિન
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {storeLabel} • મોબાઇલ નંબર કે નામથી જૂના બિલ, વસ્તુઓ, ડિસ્કાઉન્ટ અને બાકી હિસાબ જુઓ
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-red-600 text-slate-200 hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            title="બંધ કરો (Esc)"
            aria-label="બંધ કરો"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* TOP SEARCH & FILTER BAR */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="મોબાઇલ નંબર (દા.ત. 9825...), ગ્રાહકનું નામ અથવા બિલ નંબર લખો..."
              className="w-full pl-9 pr-9 py-2 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
              autoFocus
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                title="સર્ચ સાફ કરો"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: 'all', label: `બધા (${customers.length})` },
              { id: 'due', label: `બાકી / ઉધાર (${customers.filter(c => c.totalNetDue > 0).length})` },
              { id: 'repeat', label: `રેગ્યુલર 2+ બિલ (${customers.filter(c => c.totalBills >= 2).length})` },
              { id: 'discounted', label: `ડિસ્કાઉન્ટ (${customers.filter(c => c.totalDiscount > 0).length})` },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  filterMode === tab.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* GLOBAL SUMMARY STRIP (UNBOXED CLEAN TABLET METRICS) */}
        <div className="bg-white border-b border-slate-200 px-4 py-2 sm:px-6 flex items-center gap-4 sm:gap-6 flex-wrap text-xs shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-bold">નોંધાયેલ ગ્રાહકો:</span>
            <span className="font-black text-slate-900 font-mono tabular-nums">{globalStats.namedCustomers}</span>
          </div>
          <span className="text-slate-300 hidden sm:inline">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-bold">કુલ બિલ વેચાણ:</span>
            <span className="font-black text-emerald-700 font-mono tabular-nums">₹{fmtCurrencyClean(globalStats.totalSpent)}</span>
          </div>
          <span className="text-slate-300 hidden sm:inline">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-bold">આપેલ કુલ ડિસ્કાઉન્ટ:</span>
            <span className="font-black text-amber-700 font-mono tabular-nums">₹{fmtCurrencyClean(globalStats.totalDiscount)}</span>
          </div>
          <span className="text-slate-300 hidden sm:inline">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-bold">કુલ બાકી લેણા:</span>
            <span className="font-black text-rose-700 font-mono tabular-nums">₹{fmtCurrencyClean(globalStats.totalDue)}</span>
          </div>
        </div>

        {/* MAIN SPLIT BODY: LEFT CUSTOMER LIST + RIGHT CUSTOMER DETAIL LEDGER */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* LEFT DIRECTORY (4 COLS) */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 overflow-y-auto max-h-56 lg:max-h-none divide-y divide-slate-200">
            {filteredCustomers.length === 0 ? (
              <div className="p-8 text-center">
                <User className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-black text-slate-700">કોઈ ગ્રાહક મળ્યો નથી</p>
                <p className="text-xs text-slate-500 mt-1">
                  બીજો મોબાઇલ નંબર અથવા નામ શોધી જુઓ, અથવા ફિલ્ટર બદલો.
                </p>
              </div>
            ) : (
              filteredCustomers.map(c => {
                const isSelected = selectedCustomer?.key === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => {
                      setSelectedCustomerKey(c.key);
                      setExpandedOrderId(c.orders[0]?.id || null);
                      if (c.orders.length === 0 && c.khataTransactions.length > 0) {
                        setDetailTab('khata');
                      } else if (detailTab === 'khata' && !c.khataAccount) {
                        setDetailTab('bills');
                      }
                    }}
                    className={`w-full text-left px-4 py-3 cursor-pointer transition-colors flex items-start justify-between gap-2 ${
                      isSelected
                        ? 'bg-slate-900 text-white'
                        : 'bg-white hover:bg-slate-100 text-slate-900'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-black truncate ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                        {c.name}
                      </p>
                      <div className={`flex items-center gap-2 text-xs mt-0.5 font-mono tabular-nums ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3 shrink-0" />
                          {c.mobile || 'નંબર નથી'}
                        </span>
                        <span>•</span>
                        <span>{c.totalBills} બિલ</span>
                      </div>
                      {c.totalDiscount > 0 && (
                        <p className={`text-[11px] font-bold mt-1 ${isSelected ? 'text-amber-300' : 'text-amber-700'}`}>
                          ડિસ્કાઉન્ટ: ₹{fmtCurrencyClean(c.totalDiscount)}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <p className={`text-sm font-black font-mono tabular-nums ${isSelected ? 'text-emerald-300' : 'text-slate-900'}`}>
                        ₹{fmtCurrencyClean(c.totalSpent)}
                      </p>
                      {c.totalNetDue > 0 ? (
                        <p className={`text-[11px] font-black font-mono tabular-nums mt-0.5 ${isSelected ? 'text-rose-300' : 'text-rose-600'}`}>
                          બાકી: ₹{fmtCurrencyClean(c.totalNetDue)}
                        </p>
                      ) : (
                        <p className={`text-[11px] font-bold mt-0.5 ${isSelected ? 'text-slate-400' : 'text-emerald-600'}`}>
                          ચૂકવેલ
                        </p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* RIGHT DETAIL LEDGER (8 COLS) */}
          <div className="lg:col-span-8 flex flex-col min-h-0 overflow-hidden bg-white">
            {!selectedCustomer ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <Search className="w-10 h-10 text-slate-300 mb-3" />
                <p className="text-base font-black text-slate-800">ગ્રાહક પસંદ કરો</p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  ઉપર મોબાઇલ નંબર અથવા નામ નાખશો એટલે ગ્રાહકના બધા જૂના બિલ, ખરીદેલ વસ્તુઓ, ડિસ્કાઉન્ટ અને બાકી હિસાબ તરત દેખાશે.
                </p>
              </div>
            ) : (
              <>
                {/* CUSTOMER HEADER + WHATSAPP / REPEAT ACTIONS */}
                <div className="px-4 py-3.5 sm:px-6 border-b border-slate-200 bg-slate-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base sm:text-lg font-black text-slate-900 truncate">
                        {selectedCustomer.name}
                      </h3>
                      {selectedCustomer.mobile && (
                        <span className="text-xs font-black font-mono tabular-nums text-slate-700 bg-slate-100 border border-slate-300 px-2 py-0.5 rounded-md flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-500" />
                          {selectedCustomer.mobile}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 font-bold mt-1 flex items-center gap-2 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        છેલ્લું બિલ: {selectedCustomer.lastOrderDate}
                      </span>
                      {selectedCustomer.orders[0]?.address && (
                        <>
                          <span>•</span>
                          <span className="truncate max-w-xs">{selectedCustomer.orders[0].address}</span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    {selectedCustomer.orders[0] && (
                      <button
                        type="button"
                        onClick={() => onRepeatOrder(selectedCustomer.orders[0])}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        title="છેલ્લા બિલની વસ્તુઓ સીધી POS બિલમાં લોડ કરો"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>ફરી બિલ બનાવો (POS)</span>
                      </button>
                    )}

                    {getWhatsAppHref(selectedCustomer) ? (
                      <a
                        href={getWhatsAppHref(selectedCustomer) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 whitespace-nowrap"
                        title="ગ્રાહકને WhatsApp પર હિસાબ અને બાકી વિગત મોકલો"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp હિસાબ</span>
                      </a>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => handleCopySummary(selectedCustomer)}
                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      title="હિસાબની વિગત કોપી કરો"
                    >
                      {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedSummary ? 'કોપી થઈ' : 'કોપી'}</span>
                    </button>
                  </div>
                </div>

                {/* CUSTOMER KPI METRIC GRID (SINGLE-ELEVATION FLAT CELLS) */}
                <div className="grid grid-cols-2 sm:grid-cols-5 border-b border-slate-200 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-white shrink-0">
                  <div className="p-3">
                    <p className="text-[11px] font-bold text-slate-500">કુલ બિલ & વસ્તુ</p>
                    <p className="text-base font-black text-slate-900 font-mono tabular-nums mt-0.5">
                      {selectedCustomer.totalBills} બિલ
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {selectedCustomer.totalItemsQty} નંગ/બોક્સ
                    </p>
                  </div>

                  <div className="p-3">
                    <p className="text-[11px] font-bold text-slate-500">કુલ ખરીદી (Net)</p>
                    <p className="text-base font-black text-slate-900 font-mono tabular-nums mt-0.5">
                      ₹{fmtCurrencyClean(selectedCustomer.totalSpent)}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                      મૂળ: ₹{fmtCurrencyClean(selectedCustomer.totalSubtotal)}
                    </p>
                  </div>

                  <div className="p-3 bg-amber-50/50">
                    <p className="text-[11px] font-bold text-amber-800 flex items-center gap-1">
                      <Tag className="w-3 h-3" /> આપેલ ડિસ્કાઉન્ટ
                    </p>
                    <p className="text-base font-black text-amber-700 font-mono tabular-nums mt-0.5">
                      ₹{fmtCurrencyClean(selectedCustomer.totalDiscount)}
                    </p>
                    <p className="text-[11px] text-amber-700/80 font-mono tabular-nums">
                      {selectedCustomer.totalSubtotal > 0
                        ? `${fmtFixed((selectedCustomer.totalDiscount / selectedCustomer.totalSubtotal) * 100, 1)}% બચત`
                        : '0% બચત'}
                    </p>
                  </div>

                  <div className="p-3">
                    <p className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                      <Wallet className="w-3 h-3" /> રોકડ / UPI જમા
                    </p>
                    <p className="text-base font-black text-emerald-700 font-mono tabular-nums mt-0.5">
                      ₹{fmtCurrencyClean(selectedCustomer.paidCashAmount + selectedCustomer.paidUpiOnlineAmount)}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                      કેશ: ₹{fmtCurrencyClean(selectedCustomer.paidCashAmount)} | UPI: ₹{fmtCurrencyClean(selectedCustomer.paidUpiOnlineAmount)}
                    </p>
                  </div>

                  <div className={`p-3 col-span-2 sm:col-span-1 ${selectedCustomer.totalNetDue > 0 ? 'bg-rose-50/60' : ''}`}>
                    <p className={`text-[11px] font-bold flex items-center gap-1 ${selectedCustomer.totalNetDue > 0 ? 'text-rose-700' : 'text-slate-500'}`}>
                      <CreditCard className="w-3 h-3" /> બાકી / ખાતાવહી
                    </p>
                    <p className={`text-base font-black font-mono tabular-nums mt-0.5 ${selectedCustomer.totalNetDue > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                      ₹{fmtCurrencyClean(selectedCustomer.totalNetDue)}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {selectedCustomer.khataAccount
                        ? `ખાતાવહી: ₹${fmtCurrencyClean(selectedCustomer.khataBalance)}`
                        : selectedCustomer.billPendingAmount > 0
                          ? `બિલ બાકી: ₹${fmtCurrencyClean(selectedCustomer.billPendingAmount)}`
                          : 'હિસાબ ક્લિયર'}
                    </p>
                  </div>
                </div>

                {/* DETAIL SUB-TABS */}
                <div className="px-4 sm:px-6 pt-2.5 border-b border-slate-200 flex items-center gap-2 bg-white shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailTab('bills')}
                    className={`px-3 py-2 text-xs font-black border-b-2 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      detailTab === 'bills'
                        ? 'border-slate-900 text-slate-900'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>બિલ મુજબ વિગત ({selectedCustomer.orders.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDetailTab('items')}
                    className={`px-3 py-2 text-xs font-black border-b-2 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      detailTab === 'items'
                        ? 'border-slate-900 text-slate-900'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>વસ્તુ મુજબ કુલ ખરીદી ({selectedCustomer.itemsSummary.length})</span>
                  </button>

                  {(selectedCustomer.khataAccount || selectedCustomer.khataTransactions.length > 0) && (
                    <button
                      type="button"
                      onClick={() => setDetailTab('khata')}
                      className={`px-3 py-2 text-xs font-black border-b-2 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                        detailTab === 'khata'
                          ? 'border-slate-900 text-slate-900'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>ખાતાવહી ({selectedCustomer.khataTransactions.length})</span>
                    </button>
                  )}
                </div>

                {/* DETAIL CONTENT AREA */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50/40">
                  {detailTab === 'bills' && (
                    <div className="space-y-3">
                      {selectedCustomer.orders.length === 0 ? (
                        <div className="p-6 text-center bg-white border border-slate-200 rounded-xl">
                          <p className="text-sm font-black text-slate-700">આ ગ્રાહકનું કોઈ બિલ મળ્યું નથી</p>
                          <p className="text-xs text-slate-500 mt-1">
                            ફક્ત ખાતાવહી (ઉધાર/જમા) નોંધાયેલ છે.
                          </p>
                        </div>
                      ) : (
                        selectedCustomer.orders.map(order => {
                          const isExpanded = expandedOrderId === order.id;
                          const isDue =
                            order.paymentMode === 'બાકી (Credit)' ||
                            order.paymentStatus === 'બાકી' ||
                            order.paymentStatus === 'Pending';

                          return (
                            <div
                              key={order.id}
                              className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                            >
                              {/* Bill Header Row */}
                              <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white hover:bg-slate-50/80">
                                <button
                                  type="button"
                                  onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                                  className="text-left flex-1 min-w-0 cursor-pointer"
                                >
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-sm font-black text-slate-900 font-mono tabular-nums">
                                      #{order.invoiceNo || order.id.slice(-6)}
                                    </span>
                                    <span className="text-xs font-bold text-slate-500 font-mono tabular-nums">
                                      {order.date}
                                    </span>
                                    <span className="text-[11px] font-bold px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700">
                                      {order.orderType === 'online' ? 'ઓનલાઇન' : 'કાઉન્ટર'}
                                    </span>
                                    <span
                                      className={`text-[11px] font-black px-2 py-0.5 rounded border ${
                                        isDue
                                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      }`}
                                    >
                                      {order.paymentMode} • {order.paymentStatus}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-3 text-xs text-slate-600 mt-1 flex-wrap font-mono tabular-nums">
                                    <span>{(order.items || []).length} વસ્તુ</span>
                                    {safeNum(order.discount) > 0 && (
                                      <span className="text-amber-700 font-bold">
                                        ડિસ્કાઉન્ટ: -₹{fmtCurrencyClean(order.discount)}
                                      </span>
                                    )}
                                    <span className="font-black text-slate-900">
                                      બિલ: ₹{fmtCurrencyClean(order.total)}
                                    </span>
                                    <span className="text-slate-400 text-[11px] font-sans">
                                      {isExpanded ? '▲ વિગત છુપાવો' : '▼ વસ્તુઓ જુઓ'}
                                    </span>
                                  </div>
                                </button>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => onViewInvoice(order)}
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                    title="આ બિલ જુઓ / પ્રિન્ટ કરો"
                                  >
                                    <Printer className="w-3.5 h-3.5" />
                                    <span>પ્રિન્ટ</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onRepeatOrder(order)}
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                    title="આ બિલની વસ્તુઓ ફરી POS માં ઉમેરો"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>ફરી ઓર્ડર</span>
                                  </button>
                                </div>
                              </div>

                              {/* Expanded Items Table */}
                              {isExpanded && (
                                <div className="border-t border-slate-200 bg-slate-50/70 p-3">
                                  <div className="overflow-x-auto bg-white border border-slate-200 rounded-lg">
                                    <table className="w-full text-xs">
                                      <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                                        <tr>
                                          <th className="text-left py-2 px-3 font-black">વસ્તુનું નામ</th>
                                          <th className="text-right py-2 px-3 font-black">જથ્થો</th>
                                          <th className="text-right py-2 px-3 font-black">ભાવ (₹)</th>
                                          <th className="text-right py-2 px-3 font-black">કુલ (₹)</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {(order.items || []).map((item, idx) => {
                                          const qty = safeNum(item.qty);
                                          const price = safeNum(item.price);
                                          const lineTotal = safeNum(item.total) > 0 ? safeNum(item.total) : qty * price;
                                          return (
                                            <tr key={item.id || idx} className="hover:bg-slate-50">
                                              <td className="py-2 px-3 font-bold text-slate-900">
                                                {item.itemCode ? `#${item.itemCode} ` : ''}
                                                {item.name}
                                              </td>
                                              <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                                                {qty} {item.unit || 'નંગ'}
                                              </td>
                                              <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                                                ₹{fmtCurrencyClean(price)}
                                              </td>
                                              <td className="py-2 px-3 text-right font-black font-mono tabular-nums text-slate-900">
                                                ₹{fmtCurrencyClean(lineTotal)}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>
                                  {(safeNum(order.discount) > 0 || order.notes) && (
                                    <div className="mt-2 flex items-center justify-between gap-2 flex-wrap text-[11px] text-slate-600 px-1">
                                      <span>
                                        {order.notes ? `નોંધ: ${order.notes}` : ''}
                                      </span>
                                      {safeNum(order.discount) > 0 && (
                                        <span className="font-black text-amber-700 font-mono tabular-nums">
                                          સબટોટલ ₹{fmtCurrencyClean(order.subtotal)} - ડિસ્કાઉન્ટ ₹{fmtCurrencyClean(order.discount)} = ₹{fmtCurrencyClean(order.total)}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {detailTab === 'items' && (
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                      {selectedCustomer.itemsSummary.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500 font-bold">
                          કોઈ વસ્તુની વિગત ઉપલબ્ધ નથી.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                              <tr>
                                <th className="text-left py-2.5 px-3 font-black">#</th>
                                <th className="text-left py-2.5 px-3 font-black">વસ્તુનું નામ</th>
                                <th className="text-right py-2.5 px-3 font-black">કુલ જથ્થો</th>
                                <th className="text-right py-2.5 px-3 font-black">બિલ વાર</th>
                                <th className="text-right py-2.5 px-3 font-black">ભાવ રેન્જ (₹)</th>
                                <th className="text-right py-2.5 px-3 font-black">કુલ રકમ (₹)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {selectedCustomer.itemsSummary.map((row, index) => (
                                <tr key={row.key} className="hover:bg-slate-50">
                                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-400">
                                    {index + 1}
                                  </td>
                                  <td className="py-2.5 px-3 font-bold text-slate-900">
                                    {row.name}
                                    <span className="block text-[11px] font-normal text-slate-500">
                                      છેલ્લી ખરીદી: {row.lastDate}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-black font-mono tabular-nums text-slate-900">
                                    {row.totalQty} {row.unit}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                                    {row.billCount} વખત
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                    {row.minRate === row.maxRate
                                      ? `₹${fmtCurrencyClean(row.lastRate)}`
                                      : `₹${fmtCurrencyClean(row.minRate)}–₹${fmtCurrencyClean(row.maxRate)}`}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-black font-mono tabular-nums text-emerald-700">
                                    ₹{fmtCurrencyClean(row.totalAmount)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {detailTab === 'khata' && (
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                      {selectedCustomer.khataAccount && (
                        <div className="px-4 py-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap text-xs">
                          <span className="font-black text-slate-900">
                            ખાતાવહી ખાતું: {selectedCustomer.khataAccount.name}
                          </span>
                          <div className="flex items-center gap-4 font-mono tabular-nums">
                            <span className="text-slate-600">
                              કુલ ઉધાર: ₹{fmtCurrencyClean(selectedCustomer.khataAccount.totalGiven)}
                            </span>
                            <span className="text-emerald-700 font-bold">
                              કુલ જમા: ₹{fmtCurrencyClean(selectedCustomer.khataAccount.totalReceived)}
                            </span>
                            <span className={`font-black ${selectedCustomer.khataBalance > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                              બાકી: ₹{fmtCurrencyClean(selectedCustomer.khataBalance)}
                            </span>
                          </div>
                        </div>
                      )}
                      {selectedCustomer.khataTransactions.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500 font-bold">
                          ખાતાવહીમાં કોઈ અલગ એન્ટ્રી નથી.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                              <tr>
                                <th className="text-left py-2 px-3 font-black">તારીખ</th>
                                <th className="text-left py-2 px-3 font-black">વિગત</th>
                                <th className="text-left py-2 px-3 font-black">પ્રકાર</th>
                                <th className="text-right py-2 px-3 font-black">રકમ (₹)</th>
                                <th className="text-right py-2 px-3 font-black">પછીની બાકી</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {selectedCustomer.khataTransactions.map(tx => (
                                <tr key={tx.id} className="hover:bg-slate-50">
                                  <td className="py-2 px-3 font-mono tabular-nums text-slate-600">{tx.date}</td>
                                  <td className="py-2 px-3 font-bold text-slate-800">
                                    {tx.description || tx.billNo || '-'}
                                  </td>
                                  <td className="py-2 px-3">
                                    <span
                                      className={`text-[11px] font-black px-2 py-0.5 rounded border ${
                                        tx.type === 'udhar'
                                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      }`}
                                    >
                                      {tx.type === 'udhar' ? 'ઉધાર (બાકી)' : `જમા (${tx.paymentMode})`}
                                    </span>
                                  </td>
                                  <td className={`py-2 px-3 text-right font-black font-mono tabular-nums ${tx.type === 'udhar' ? 'text-rose-700' : 'text-emerald-700'}`}>
                                    {tx.type === 'udhar' ? '+' : '-'}₹{fmtCurrencyClean(tx.amount)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                                    ₹{fmtCurrencyClean(tx.balanceAfter)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* BOTTOM FOOTER WITH EXPLICIT CLOSE BUTTON */}
        <div className="bg-slate-50 border-t border-slate-200 px-4 py-2.5 sm:px-6 flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-500 font-bold truncate">
            આ મેન્યુ ફક્ત એડમિન લોગિન કર્યા પછી જ દેખાય છે (પબ્લિક ગ્રાહકોને દેખાશે નહીં).
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-black cursor-pointer shrink-0"
          >
            બંધ કરો
          </button>
        </div>
      </div>
    </div>
  );
};
