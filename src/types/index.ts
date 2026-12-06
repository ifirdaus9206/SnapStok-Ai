export type PlanTier = 'free' | 'asas' | 'pro' | 'bisnes';

export type SubscriptionStatus = 'active' | 'grace' | 'expired';

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  priceRm: number;
  scanQuota: number;
  badge?: string;
  description: string;
  features: string[];
}

export interface StoreProfile {
  id: string;
  storeName: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  planTier: PlanTier;
  subscriptionStartedAt: string;
  subscriptionEndsAt: string;
  graceEndsAt: string;
  scanQuotaLimit: number;
  scansUsed: number;
  quotaResetAt: string;
  demoCleared: boolean;
}

export interface ScannedLineItem {
  id: string;
  productName: string;
  category: string;
  cartonQty: number;
  unitsPerCarton: number;
  totalUnits: number;
  unitLabel: string;
  cartonCost: number;
  unitCost: number;
  sellingPrice: number;
  expiryDate: string; // YYYY-MM-DD or ''
}

export interface ReceiptRecord {
  id: string;
  supplierName: string;
  receiptNo: string;
  receiptDate: string;
  totalAmount: number;
  imageHash: string;
  receiptFingerprint: string;
  itemsCount: number;
  createdAt: string;
  isDemo?: boolean;
}

export interface InventoryPriceHistoryEntry {
  date: string;
  unitCost: number;
  sellingPrice: number;
  note: string;
}

export interface InventoryBatch {
  id: string;
  expiryDate: string; // YYYY-MM-DD
  qty: number;
  addedAt: string;
}

export interface StockActivityEntry {
  at: string;
  by: string;
  action: string;
}

export interface InventoryItem {
  id: string;
  receiptId?: string;
  productName: string;
  category: string;
  supplierName: string;
  cartonQty: number;
  unitsPerCarton: number;
  totalUnits: number;
  unitLabel: string;
  cartonCost: number;
  unitCost: number;
  sellingPrice: number;
  marginPct?: number; // Margin keuntungan khas per produk (cth: 20%, 30%); jika tiada guna margin lalai kedai
  isManualPrice?: boolean;
  previousSellingPrice?: number;
  priceChanged?: boolean;
  priceHistory?: InventoryPriceHistoryEntry[];
  expiryDate: string; // Earliest FIFO YYYY-MM-DD or ''
  expiryBatches?: InventoryBatch[];
  expiryNeedsConfirm?: boolean;
  noExpiry?: boolean; // Produk tidak luput (cth: garam, gula, tisu)
  productImage?: string; // Thumbnail bungkusan produk (data URL ringan)
  archived?: boolean;
  activityLog?: StockActivityEntry[];
  lowStockThreshold: number;
  updatedAt: string;
  isDemo?: boolean;
}

export interface Buku555Payment {
  id: string;
  amount: number;
  paymentMethod: string;
  note: string;
  paidAt: string;
}

export interface Buku555Entry {
  id: string;
  customerName: string;
  customerPhone: string;
  notes: string;
  totalAmount: number;
  paidAmount: number;
  status: 'unpaid' | 'partial' | 'paid';
  dueDate: string;
  lastRemindedAt?: string;
  createdAt: string;
  payments: Buku555Payment[];
  isDemo?: boolean;
}

export interface GatekeeperScanResponse {
  approved: boolean;
  status: 'approved' | 'rejected_non_receipt' | 'rejected_blurry' | 'rejected_duplicate' | 'quota_exceeded' | 'subscription_expired';
  reason: string;
  quotaDeducted: boolean;
  imageHash?: string;
  receiptFingerprint?: string;
  receipt?: {
    supplierName: string;
    receiptNo: string;
    receiptDate: string;
    totalAmount: number;
    items: ScannedLineItem[];
  };
}

export interface PriceHikeAlert {
  productName: string;
  oldUnitCost: number;
  newUnitCost: number;
  percentIncrease: number;
  suggestedSellingPrice: number;
}

export interface ScanImportSummary {
  receiptId: string;
  addedCount: number;
  mergedCount: number;
  totalUnitsAdded: number;
  totalModal: number;
  estRevenue: number;
  estProfit: number;
  priceAlerts: PriceHikeAlert[];
}

export interface PaymentHistoryRecord {
  id: string;
  orderId: string;
  billCode: string;
  planTier: PlanTier;
  planName: string;
  amountRm: number;
  status: 'paid' | 'failed' | 'pending';
  paidAt: string;
  cycleEndsAt: string;
}

export interface ScanFailureLog {
  id: string;
  timestamp: string;
  status: string;
  reason: string;
  quotaDeducted: boolean;
}

export interface ExpiryThresholds {
  criticalDays: number;
  warningDays: number;
}


