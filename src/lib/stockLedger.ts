import { OrderRecord, ProductItem } from '../types';

export const STOCK_AUDIT_LOG_KEY = 'prisha_stock_audit_v1';
const MAX_AUDIT_ENTRIES = 200;

export interface StockAuditEntry {
  id: string;
  productId: string;
  productName: string;
  oldStock: number | string;
  newStock: number | string;
  delta: number;
  reason: string;
  refNo?: string;
  at: number;
}

function getAuditStorageKey(storeKey?: string): string {
  const clean = (storeKey || 'prisha_products_v4').trim();
  return `${STOCK_AUDIT_LOG_KEY}_${clean}`;
}

export function getStockAuditLog(storeKey?: string): StockAuditEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const key = getAuditStorageKey(storeKey);
    let raw = localStorage.getItem(key);
    // Preserve previous log entries for the main General store
    if (!raw && (!storeKey || storeKey === 'prisha_products_v4')) {
      raw = localStorage.getItem(STOCK_AUDIT_LOG_KEY);
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearStockAuditLog(storeKey?: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(getAuditStorageKey(storeKey));
    if (!storeKey || storeKey === 'prisha_products_v4') {
      localStorage.removeItem(STOCK_AUDIT_LOG_KEY);
    }
  } catch {}
}

export function recordStockChanges(
  entries: Array<Omit<StockAuditEntry, 'id' | 'at'>>,
  storeKey?: string
): void {
  if (typeof window === 'undefined' || !entries || entries.length === 0) return;
  try {
    const validEntries = entries.filter(e => e && e.productId && e.oldStock !== e.newStock);
    if (validEntries.length === 0) return;

    const now = Date.now();
    const existing = getStockAuditLog(storeKey);
    const formatted: StockAuditEntry[] = validEntries.map((e, i) => ({
      ...e,
      id: `stk-${now}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      at: now
    }));

    const combined = [...formatted, ...existing].slice(0, MAX_AUDIT_ENTRIES);
    localStorage.setItem(getAuditStorageKey(storeKey), JSON.stringify(combined));
  } catch {}
}

export interface BillStockAuditRow {
  productKey: string;
  productId?: string;
  productName: string;
  unit: string;
  currentStock: number | string | null;
  totalQtySold: number;
  onlineQtySold: number;
  counterQtySold: number;
  billCount: number;
  lastBillDate: string;
  lastBillTs: number;
  bills: Array<{
    invoiceNo: string;
    date: string;
    qty: number;
    customerName: string;
    isOnline: boolean;
  }>;
  productRef?: ProductItem;
}

export function isOnlineOrder(o: OrderRecord): boolean {
  if (!o) return false;
  if (o.orderType === 'online') return true;
  if (o.orderType === 'counter') return false;
  if (o.invoiceNo && o.invoiceNo.startsWith('ORD-')) return true;
  if (o.address && o.address.includes('કાઉન્ટર')) return false;
  return Boolean(o.address && o.address.trim().length > 0);
}

/**
 * Builds an accurate per-product audit of real bills (Online & Counter)
 * so the shopkeeper can immediately see which items were sold and verify stock.
 */
export function buildBillStockAudit(
  orders: OrderRecord[],
  products: ProductItem[],
  mode: 'online_only' | 'all_bills' = 'online_only'
): BillStockAuditRow[] {
  const byId = new Map<string, ProductItem>();
  const byName = new Map<string, ProductItem>();

  (products || []).forEach(p => {
    if (!p) return;
    if (p.id) byId.set(p.id, p);
    if (p.nameGu) byName.set(p.nameGu.trim().toLowerCase(), p);
    if (p.nameEn) byName.set(p.nameEn.trim().toLowerCase(), p);
  });

  const rowsMap = new Map<string, BillStockAuditRow>();

  (orders || []).forEach(o => {
    if (!o || !Array.isArray(o.items)) return;
    if (o.orderStatus === 'cancelled') return;

    const online = isOnlineOrder(o);
    if (mode === 'online_only' && !online) return;

    const rawOrder = o as OrderRecord & { createdAt?: number; updatedAt?: number };
    const idTsMatch = typeof o.id === 'string' ? o.id.match(/(\d{12,13})/) : null;
    const orderTs = Number(o.timestamp || rawOrder.createdAt || rawOrder.updatedAt || (idTsMatch ? Number(idTsMatch[1]) : 0));

    o.items.forEach(it => {
      if (!it || !it.name) return;
      // Skip custom print/xerox/service lines without inventory
      const lowerName = it.name.trim().toLowerCase();
      const matchedProd = (it.productId && byId.get(it.productId)) || byName.get(lowerName);
      if (matchedProd && (matchedProd.isService || matchedProd.stock === 'સેવા')) return;

      const qty = Number(it.qty) || 0;
      if (qty <= 0) return;

      const key = matchedProd?.id || it.productId || `name:${lowerName}`;
      let row = rowsMap.get(key);
      if (!row) {
        row = {
          productKey: key,
          productId: matchedProd?.id || it.productId,
          productName: matchedProd?.nameGu || it.name,
          unit: matchedProd?.unit || it.unit || 'નંગ',
          currentStock: matchedProd !== undefined ? matchedProd.stock : null,
          totalQtySold: 0,
          onlineQtySold: 0,
          counterQtySold: 0,
          billCount: 0,
          lastBillDate: o.date || '',
          lastBillTs: orderTs,
          bills: [],
          productRef: matchedProd
        };
        rowsMap.set(key, row);
      }

      row.totalQtySold += qty;
      if (online) row.onlineQtySold += qty;
      else row.counterQtySold += qty;
      row.billCount += 1;
      if (orderTs >= row.lastBillTs) {
        row.lastBillTs = orderTs;
        row.lastBillDate = o.date || row.lastBillDate;
      }

      row.bills.push({
        invoiceNo: o.invoiceNo || o.id || '-',
        date: o.date || '',
        qty,
        customerName: o.customerName || 'Customer',
        isOnline: online
      });
    });
  });

  return Array.from(rowsMap.values()).sort((a, b) => {
    if (b.lastBillTs !== a.lastBillTs) return b.lastBillTs - a.lastBillTs;
    return b.totalQtySold - a.totalQtySold;
  });
}
