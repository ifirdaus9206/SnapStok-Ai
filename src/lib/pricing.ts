export type RoundingMode = 'nearest_5sen' | 'nearest_1sen' | 'up_10sen';

export interface PricingSettings {
  defaultMarginPct: number; // Lalai: 25%
  roundingMode: RoundingMode; // Lalai: 'nearest_5sen' (Pembundaran Tunai 5 Sen BNM)
  lowStockThreshold: number; // Lalai: 5 unit runcit
}

export const DEFAULT_PRICING_SETTINGS: PricingSettings = {
  defaultMarginPct: 25,
  roundingMode: 'nearest_5sen',
  lowStockThreshold: 5,
};

export const UNIT_OPTIONS = [
  'unit',
  'pek',
  'kotak',
  'tin',
  'botol',
  'bungkus',
  'buku',
  'biji',
  'papan',
] as const;

export const ROUNDING_LABELS: Record<RoundingMode, string> = {
  nearest_5sen: 'Bundar 5 sen terdekat (Tunai BNM — cth: RM 21.375 → RM 21.40)',
  nearest_1sen: 'Bundar 1 sen terdekat (Tepat — cth: RM 21.375 → RM 21.38)',
  up_10sen: 'Bundar naik 10 sen (cth: RM 21.375 → RM 21.40)',
};

export function roundPrice(rawPrice: number, mode: RoundingMode): number {
  if (!Number.isFinite(rawPrice) || rawPrice <= 0) return 0;
  if (mode === 'nearest_5sen') {
    // Pembundaran tunai Malaysia (Bank Negara): 0.01-0.02->0.00, 0.03-0.07->0.05, 0.08-0.09->0.10
    return Number((Math.round(rawPrice * 20) / 20).toFixed(2));
  }
  if (mode === 'up_10sen') {
    return Number((Math.ceil(rawPrice * 10 - 1e-9) / 10).toFixed(2));
  }
  return Number(rawPrice.toFixed(2));
}

export function calculateAutoSellingPrice(
  unitCost: number,
  marginPct: number,
  roundingMode: RoundingMode
): number {
  if (!Number.isFinite(unitCost) || unitCost <= 0) return 0;
  const safeMargin = Math.max(0, Number.isFinite(marginPct) ? marginPct : 25);
  const raw = unitCost * (1 + safeMargin / 100);
  return roundPrice(raw, roundingMode);
}

export function getProfitMetrics(unitCost: number, sellingPrice: number) {
  const safeCost = Math.max(0, Number(unitCost) || 0);
  const safeSell = Math.max(0, Number(sellingPrice) || 0);
  const profitRm = Number((safeSell - safeCost).toFixed(2));
  const marginPct = safeCost > 0 ? Number((((safeSell - safeCost) / safeCost) * 100).toFixed(1)) : 0;
  const isLoss = safeCost > 0 && safeSell <= safeCost;
  return { profitRm, marginPct, isLoss };
}
