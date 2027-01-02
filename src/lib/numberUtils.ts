export function safeNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : fallback;
  }
  if (val === null || val === undefined || val === '') {
    return fallback;
  }
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function fmtFixed(val: unknown, decimals = 2, fallback = 0): string {
  return safeNum(val, fallback).toFixed(decimals);
}

/** Formats integer values cleanly without trailing .00 while keeping 2 decimals for weighted averages (e.g. 9.50 -> "9.50", 10 -> "10") */
export function fmtCurrencyClean(val: unknown, fallback = 0): string {
  const num = safeNum(val, fallback);
  const rounded = Number(num.toFixed(2));
  if (Math.abs(rounded - Math.round(rounded)) < 0.005) {
    return Math.round(rounded).toString();
  }
  return rounded.toFixed(2);
}

export type StockBatchCostMode = 'weighted_avg' | 'replace' | 'keep_old';

export interface WeightedAverageStockResult {
  oldStock: number;
  oldCost: number;
  oldTotalValue: number;
  addedQty: number;
  newBatchCost: number;
  newBatchTotalValue: number;
  newTotalStock: number;
  newTotalValue: number;
  newAvgCost: number;
}

export function calculateWeightedAverageStock(
  currentStockRaw: unknown,
  currentCostRaw: unknown,
  addedQtyRaw: unknown,
  newBatchCostRaw: unknown,
  mode: StockBatchCostMode = 'weighted_avg'
): WeightedAverageStockResult {
  const oldStock = Math.max(0, safeNum(currentStockRaw, 0));
  const oldCost = Math.max(0, safeNum(currentCostRaw, 0));
  const addedQty = Math.max(0, safeNum(addedQtyRaw, 0));
  const newBatchCost = Math.max(0, safeNum(newBatchCostRaw, 0));

  const oldTotalValue = Number((oldStock * oldCost).toFixed(2));
  const newBatchTotalValue = Number((addedQty * newBatchCost).toFixed(2));
  const newTotalStock = Number((oldStock + addedQty).toFixed(2));

  let newAvgCost = oldCost;
  if (newTotalStock <= 0) {
    newAvgCost = mode === 'keep_old' ? oldCost : newBatchCost;
  } else if (mode === 'replace') {
    newAvgCost = Number(newBatchCost.toFixed(2));
  } else if (mode === 'keep_old') {
    newAvgCost = Number(oldCost.toFixed(2));
  } else {
    // Weighted Average Cost (સરેરાશ ખરીદ ભાવ):
    // If existing stock is 0 or negative, incoming batch sets the cost directly.
    if (oldStock <= 0) {
      newAvgCost = addedQty > 0 ? Number(newBatchCost.toFixed(2)) : Number(oldCost.toFixed(2));
    } else if (addedQty <= 0) {
      newAvgCost = Number(oldCost.toFixed(2));
    } else {
      newAvgCost = Number(((oldTotalValue + newBatchTotalValue) / newTotalStock).toFixed(2));
    }
  }

  const newTotalValue =
    mode === 'weighted_avg' && oldStock > 0 && addedQty > 0
      ? Number((oldTotalValue + newBatchTotalValue).toFixed(2))
      : Number((newTotalStock * newAvgCost).toFixed(2));

  return {
    oldStock,
    oldCost,
    oldTotalValue,
    addedQty,
    newBatchCost,
    newBatchTotalValue,
    newTotalStock,
    newTotalValue,
    newAvgCost
  };
}

