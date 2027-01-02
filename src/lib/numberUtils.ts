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
