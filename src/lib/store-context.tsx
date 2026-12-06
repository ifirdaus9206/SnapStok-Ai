'use client';

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Buku555Entry,
  ExpiryThresholds,
  InventoryItem,
  PaymentHistoryRecord,
  PlanTier,
  PriceHikeAlert,
  ReceiptRecord,
  ScanFailureLog,
  ScannedLineItem,
  ScanImportSummary,
  StoreProfile,
} from '@/types';
import {
  computeRollingRenewal,
  evaluateSubscription,
  PLANS,
  SubscriptionEvaluation,
} from '@/lib/plans';
import {
  calculateAutoSellingPrice,
  DEFAULT_PRICING_SETTINGS,
  PricingSettings,
} from '@/lib/pricing';
import {
  getInitialDemoBuku555,
  getInitialDemoInventory,
  getInitialDemoReceipts,
} from '@/lib/demo-data';

const STORAGE_KEY = 'snapstok_ai_v4_state';
const DEMO_CLEARED_KEY = 'snapstok_ai_v4_demo_cleared';
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minit log keluar automatik

interface PersistedState {
  store: StoreProfile | null;
  inventory: InventoryItem[];
  receipts: ReceiptRecord[];
  buku555: Buku555Entry[];
  paymentHistory?: PaymentHistoryRecord[];
  scanFailureLogs?: ScanFailureLog[];
  expiryThresholds?: ExpiryThresholds;
  pricingSettings?: PricingSettings;
  onboardingDismissed?: boolean;
}

interface StoreContextValue {
  hydrated: boolean;
  store: StoreProfile | null;
  subscription: SubscriptionEvaluation | null;
  inventory: InventoryItem[];
  receipts: ReceiptRecord[];
  buku555: Buku555Entry[];
  paymentHistory: PaymentHistoryRecord[];
  scanFailureLogs: ScanFailureLog[];
  expiryThresholds: ExpiryThresholds;
  pricingSettings: PricingSettings;
  onboardingDismissed: boolean;
  hasDemoData: boolean;
  toast: { type: 'success' | 'info' | 'warning'; message: string } | null;
  clearToast: () => void;
  showToast: (message: string, type?: 'success' | 'info' | 'warning') => void;
  loginStore: (store: StoreProfile) => void;
  logoutStore: (reason?: string) => void;
  recordApprovedScan: (params: {
    supplierName: string;
    receiptNo: string;
    receiptDate: string;
    totalAmount: number;
    imageHash: string;
    receiptFingerprint: string;
    items: ScannedLineItem[];
  }) => ScanImportSummary;
  updateReceiptDate: (receiptId: string, newDate: string) => void;
  deductScanQuotaOnly: () => void;
  addScanFailureLog: (log: Omit<ScanFailureLog, 'id' | 'timestamp'>) => void;
  clearScanFailureLogs: () => void;
  addInventoryItem: (item: Omit<InventoryItem, 'id' | 'updatedAt'>) => void;
  bulkImportInventoryItems: (items: Omit<InventoryItem, 'id' | 'updatedAt'>[]) => void;
  updateInventoryItem: (id: string, patch: Partial<InventoryItem>, logAction?: string) => void;
  deleteInventoryItem: (id: string) => void;
  archiveZeroStockItems: () => void;
  setExpiryThresholds: (next: ExpiryThresholds) => void;
  setPricingSettings: (next: PricingSettings, recalculateAutoItems?: boolean) => void;
  dismissOnboarding: () => void;
  addBuku555Entry: (entry: {
    customerName: string;
    customerPhone: string;
    notes: string;
    totalAmount: number;
    dueDate: string;
  }) => void;
  recordBuku555Payment: (entryId: string, amount: number, method: string, note: string) => void;
  markBuku555Reminded: (entryId: string) => void;
  deleteBuku555Entry: (entryId: string) => void;
  clearDemoData: () => Promise<void>;
  activatePaidPlan: (
    planTier: Exclude<PlanTier, 'free'>,
    meta?: { orderId?: string; billCode?: string }
  ) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function normalizeProductKey(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [store, setStore] = useState<StoreProfile | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [receipts, setReceipts] = useState<ReceiptRecord[]>([]);
  const [buku555, setBuku555] = useState<Buku555Entry[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<PaymentHistoryRecord[]>([]);
  const [scanFailureLogs, setScanFailureLogs] = useState<ScanFailureLog[]>([]);
  const [expiryThresholds, setExpiryThresholdsState] = useState<ExpiryThresholds>({
    criticalDays: 7,
    warningDays: 30,
  });
  const [pricingSettings, setPricingSettingsState] = useState<PricingSettings>(
    DEFAULT_PRICING_SETTINGS
  );
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'info' | 'warning'; message: string } | null>(
    null
  );

  const inactivityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (message: string, type: 'success' | 'info' | 'warning' = 'success') => {
    setToast({ type, message });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  // Load persisted state on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedState;
        const alreadyCleared = localStorage.getItem(DEMO_CLEARED_KEY) === '1';
        setStore(
          parsed.store
            ? { ...parsed.store, demoCleared: parsed.store.demoCleared || alreadyCleared }
            : null
        );
        setInventory(
          Array.isArray(parsed.inventory)
            ? alreadyCleared
              ? parsed.inventory.filter((i) => !i.isDemo)
              : parsed.inventory
            : []
        );
        setReceipts(
          Array.isArray(parsed.receipts)
            ? alreadyCleared
              ? parsed.receipts.filter((r) => !r.isDemo)
              : parsed.receipts
            : []
        );
        setBuku555(
          Array.isArray(parsed.buku555)
            ? alreadyCleared
              ? parsed.buku555.filter((b) => !b.isDemo)
              : parsed.buku555
            : []
        );
        setPaymentHistory(Array.isArray(parsed.paymentHistory) ? parsed.paymentHistory : []);
        setScanFailureLogs(Array.isArray(parsed.scanFailureLogs) ? parsed.scanFailureLogs : []);
        if (parsed.expiryThresholds) {
          setExpiryThresholdsState({
            criticalDays: Math.max(1, Number(parsed.expiryThresholds.criticalDays) || 7),
            warningDays: Math.max(2, Number(parsed.expiryThresholds.warningDays) || 30),
          });
        }
        if (parsed.pricingSettings) {
          setPricingSettingsState({
            defaultMarginPct: Math.max(0, Number(parsed.pricingSettings.defaultMarginPct) || 25),
            roundingMode: parsed.pricingSettings.roundingMode || 'nearest_5sen',
            lowStockThreshold: Math.max(1, Number(parsed.pricingSettings.lowStockThreshold) || 5),
          });
        }
        setOnboardingDismissed(Boolean(parsed.onboardingDismissed));
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist state changes
  useEffect(() => {
    if (!hydrated) return;
    try {
      const state: PersistedState = {
        store,
        inventory,
        receipts,
        buku555,
        paymentHistory,
        scanFailureLogs,
        expiryThresholds,
        pricingSettings,
        onboardingDismissed,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [
    hydrated,
    store,
    inventory,
    receipts,
    buku555,
    paymentHistory,
    scanFailureLogs,
    expiryThresholds,
    pricingSettings,
    onboardingDismissed,
  ]);

  // Pengurusan Sesi: Log keluar automatik selepas 30 minit tidak aktif
  useEffect(() => {
    if (!store) return;

    const resetTimer = () => {
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      inactivityTimerRef.current = setTimeout(() => {
        setStore(null);
        showToast(
          'Sesi tamat tempoh automatik selepas 30 minit tidak aktif demi keselamatan akaun anda.',
          'info'
        );
      }, INACTIVITY_TIMEOUT_MS);
    };

    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [store]);

  // Handle ToyyibPay FPX Return URL (wajib sahkan billcode di pelayan ToyyibPay!)
  useEffect(() => {
    if (!hydrated || !store) return;
    const params = new URLSearchParams(window.location.search);
    const statusId = params.get('status_id');
    const planParam = params.get('plan') as Exclude<PlanTier, 'free'> | null;
    const orderId = params.get('order_id') || '';
    const billCode = params.get('billcode') || '';

    if (statusId === '1' && billCode && planParam && ['asas', 'pro', 'bisnes'].includes(planParam)) {
      window.history.replaceState({}, '', window.location.pathname);
      void (async () => {
        try {
          const vRes = await fetch('/api/payment/toyyibpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ billCode }),
          });
          const vJson = await vRes.json();
          if (!vJson.paid) {
            showToast(
              'Pengesahan bayaran FPX belum diterima daripada bank. Sila tunggu sebentar atau hubungi sokongan.',
              'warning'
            );
            return;
          }

          const plan = PLANS[planParam];
          const renewal = computeRollingRenewal(
            store.planTier === 'free' ? undefined : store.subscriptionEndsAt,
            planParam
          );
          try {
            localStorage.setItem(DEMO_CLEARED_KEY, '1');
          } catch {}
          setStore((prev) => (prev ? { ...prev, ...renewal, demoCleared: true } : prev));
          setInventory((prev) => prev.filter((item) => !item.isDemo));
          setReceipts((prev) => prev.filter((r) => !r.isDemo));
          setBuku555((prev) => prev.filter((b) => !b.isDemo));
          setPaymentHistory((prev) => [
            {
              id: `payhist-${Date.now()}`,
              orderId: orderId || `FPX-${Date.now()}`,
              billCode,
              planTier: planParam,
              planName: plan.name,
              amountRm: plan.priceRm,
              status: 'paid',
              paidAt: new Date().toISOString(),
              cycleEndsAt: renewal.subscriptionEndsAt,
            },
            ...prev,
          ]);
          showToast(
            `Pembayaran FPX disahkan! ${plan.name} aktif 30 hari, kuota ditetapkan semula ke 0 & rekod DEMO sahaja dikosongkan.`,
            'success'
          );
        } catch {
          showToast('Gagal mengesahkan status bayaran FPX buat masa ini.', 'warning');
        }
      })();
    } else if (statusId === '3') {
      showToast(
        'Pembayaran FPX tidak berjaya atau dibatalkan di bank. Tiada perubahan pada pelan anda.',
        'warning'
      );
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [hydrated, store]);

  const subscription = useMemo(
    () => (store ? evaluateSubscription(store) : null),
    [store]
  );

  const hasDemoData = useMemo(
    () =>
      inventory.some((i) => i.isDemo) ||
      receipts.some((r) => r.isDemo) ||
      buku555.some((b) => b.isDemo),
    [inventory, receipts, buku555]
  );

  const loginStore = (newStore: StoreProfile) => {
    let alreadyCleared = newStore.demoCleared;
    try {
      if (localStorage.getItem(DEMO_CLEARED_KEY) === '1') {
        alreadyCleared = true;
      }
    } catch {}

    setStore({ ...newStore, demoCleared: alreadyCleared });
    if (!alreadyCleared && inventory.length === 0 && buku555.length === 0) {
      setInventory(getInitialDemoInventory());
      setReceipts(getInitialDemoReceipts());
      setBuku555(getInitialDemoBuku555());
    }
    showToast(`Selamat datang ke ${newStore.storeName}!`, 'success');
  };

  const logoutStore = (reason?: string) => {
    setStore(null);
    showToast(reason || 'Anda telah log keluar daripada akaun kedai.', 'info');
  };

  const deductScanQuotaOnly = () => {
    setStore((prev) =>
      prev
        ? {
            ...prev,
            scansUsed: Math.min(prev.scanQuotaLimit, prev.scansUsed + 1),
          }
        : prev
    );
  };

  const addScanFailureLog = (log: Omit<ScanFailureLog, 'id' | 'timestamp'>) => {
    setScanFailureLogs((prev) => [
      {
        ...log,
        id: `slog-${Date.now()}`,
        timestamp: new Date().toISOString(),
      },
      ...prev.slice(0, 9),
    ]);
  };

  const clearScanFailureLogs = () => setScanFailureLogs([]);

  const recordApprovedScan = (params: {
    supplierName: string;
    receiptNo: string;
    receiptDate: string;
    totalAmount: number;
    imageHash: string;
    receiptFingerprint: string;
    items: ScannedLineItem[];
  }): ScanImportSummary => {
    const now = new Date().toISOString();
    const receiptId = `rcpt-${Date.now()}`;

    const newReceipt: ReceiptRecord = {
      id: receiptId,
      supplierName: params.supplierName,
      receiptNo: params.receiptNo,
      receiptDate: params.receiptDate,
      totalAmount: params.totalAmount,
      imageHash: params.imageHash,
      receiptFingerprint: params.receiptFingerprint,
      itemsCount: params.items.length,
      createdAt: now,
      isDemo: false,
    };

    let addedCount = 0;
    let mergedCount = 0;
    let totalUnitsAdded = 0;
    let totalModal = 0;
    let estRevenue = 0;
    const priceAlerts: PriceHikeAlert[] = [];

    const nextInventory = [...inventory];

    params.items.forEach((it, index) => {
      const key = normalizeProductKey(it.productName);
      const existingIdx = nextInventory.findIndex(
        (existing) => !existing.isDemo && normalizeProductKey(existing.productName) === key
      );

      const effectiveMargin =
        existingIdx !== -1 && nextInventory[existingIdx].marginPct !== undefined
          ? nextInventory[existingIdx].marginPct!
          : pricingSettings.defaultMarginPct;

      const autoSell = calculateAutoSellingPrice(
        it.unitCost,
        effectiveMargin,
        pricingSettings.roundingMode
      );
      totalUnitsAdded += it.totalUnits;
      totalModal += it.unitCost * it.totalUnits;
      estRevenue += autoSell * it.totalUnits;

      if (existingIdx !== -1) {
        const existing = nextInventory[existingIdx];
        mergedCount += 1;

        if (existing.unitCost > 0 && it.unitCost > existing.unitCost) {
          const pct = Number(
            (((it.unitCost - existing.unitCost) / existing.unitCost) * 100).toFixed(1)
          );
          priceAlerts.push({
            productName: it.productName,
            oldUnitCost: existing.unitCost,
            newUnitCost: it.unitCost,
            percentIncrease: pct,
            suggestedSellingPrice: autoSell,
          });
        }

        const nextSellingPrice = existing.isManualPrice ? existing.sellingPrice : autoSell;
        const didPriceChange =
          Math.abs(nextSellingPrice - existing.sellingPrice) >= 0.01 ||
          Math.abs(it.unitCost - existing.unitCost) >= 0.01;
        const prevHistory = Array.isArray(existing.priceHistory) ? existing.priceHistory : [];

        const existingBatches = Array.isArray(existing.expiryBatches)
          ? [...existing.expiryBatches]
          : existing.expiryDate
            ? [
                {
                  id: `batch-init-${existing.id}`,
                  expiryDate: existing.expiryDate,
                  qty: existing.totalUnits,
                  addedAt: existing.updatedAt,
                },
              ]
            : [];

        if (it.expiryDate) {
          const sameBatchIdx = existingBatches.findIndex((b) => b.expiryDate === it.expiryDate);
          if (sameBatchIdx !== -1) {
            existingBatches[sameBatchIdx] = {
              ...existingBatches[sameBatchIdx],
              qty: existingBatches[sameBatchIdx].qty + it.totalUnits,
            };
          } else {
            existingBatches.push({
              id: `batch-${Date.now()}-${index}`,
              expiryDate: it.expiryDate,
              qty: it.totalUnits,
              addedAt: now,
            });
          }
          existingBatches.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
        }

        const earliestFifoExpiry =
          existingBatches.length > 0
            ? existingBatches[0].expiryDate
            : it.expiryDate || existing.expiryDate;
        const prevLogs = Array.isArray(existing.activityLog) ? existing.activityLog : [];

        nextInventory[existingIdx] = {
          ...existing,
          receiptId,
          supplierName: params.supplierName,
          cartonQty: existing.cartonQty + it.cartonQty,
          unitsPerCarton: it.unitsPerCarton,
          totalUnits: existing.totalUnits + it.totalUnits,
          cartonCost: it.cartonCost,
          unitCost: it.unitCost,
          sellingPrice: nextSellingPrice,
          previousSellingPrice: didPriceChange ? existing.sellingPrice : existing.previousSellingPrice,
          priceChanged: didPriceChange || existing.priceChanged,
          priceHistory: didPriceChange
            ? [
                {
                  date: now,
                  unitCost: it.unitCost,
                  sellingPrice: nextSellingPrice,
                  note: `Imbasan ${params.receiptNo}`,
                },
                ...prevHistory.slice(0, 9),
              ]
            : prevHistory,
          expiryDate: earliestFifoExpiry,
          expiryBatches: existingBatches,
          archived: false,
          activityLog: [
            {
              at: now,
              by: store?.ownerName || 'Pemilik Kedai',
              action: `Imbas +${it.totalUnits} ${it.unitLabel} (${params.receiptNo})`,
            },
            ...prevLogs.slice(0, 9),
          ],
          updatedAt: now,
        };
      } else {
        addedCount += 1;
        nextInventory.unshift({
          id: `inv-${Date.now()}-${index}`,
          receiptId,
          productName: it.productName,
          category: it.category,
          supplierName: params.supplierName,
          cartonQty: it.cartonQty,
          unitsPerCarton: it.unitsPerCarton,
          totalUnits: it.totalUnits,
          unitLabel: it.unitLabel,
          cartonCost: it.cartonCost,
          unitCost: it.unitCost,
          sellingPrice: autoSell,
          isManualPrice: false,
          priceChanged: false,
          priceHistory: [
            {
              date: now,
              unitCost: it.unitCost,
              sellingPrice: autoSell,
              note: `Imbasan awal ${params.receiptNo}`,
            },
          ],
          expiryDate: it.expiryDate,
          expiryBatches: it.expiryDate
            ? [
                {
                  id: `batch-${Date.now()}-${index}`,
                  expiryDate: it.expiryDate,
                  qty: it.totalUnits,
                  addedAt: now,
                },
              ]
            : [],
          noExpiry: false,
          archived: false,
          activityLog: [
            {
              at: now,
              by: store?.ownerName || 'Pemilik Kedai',
              action: `Tambah dari imbasan (${it.totalUnits} ${it.unitLabel})`,
            },
          ],
          lowStockThreshold: pricingSettings.lowStockThreshold,
          updatedAt: now,
          isDemo: false,
        });
      }
    });

    setReceipts((prev) => [newReceipt, ...prev]);
    setInventory(nextInventory);

    const estProfit = Math.max(0, Number((estRevenue - totalModal).toFixed(2)));
    const summary: ScanImportSummary = {
      receiptId,
      addedCount,
      mergedCount,
      totalUnitsAdded,
      totalModal: Number(totalModal.toFixed(2)),
      estRevenue: Number(estRevenue.toFixed(2)),
      estProfit,
      priceAlerts,
    };

    showToast(
      `Berjaya! ${addedCount} barang baharu + ${mergedCount} stok digabung (${totalUnitsAdded} unit) terus masuk ke Senarai Barang.`,
      'success'
    );

    return summary;
  };

  const updateReceiptDate = (receiptId: string, newDate: string) => {
    if (!newDate) return;
    setReceipts((prev) =>
      prev.map((r) => (r.id === receiptId ? { ...r, receiptDate: newDate } : r))
    );
    showToast(`Tarikh resit dikemas kini kepada ${newDate}.`, 'success');
  };

  const addInventoryItem = (item: Omit<InventoryItem, 'id' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newItem: InventoryItem = {
      ...item,
      id: `inv-${Date.now()}`,
      expiryBatches: item.expiryDate
        ? [{ id: `batch-${Date.now()}`, expiryDate: item.expiryDate, qty: item.totalUnits, addedAt: now }]
        : [],
      priceHistory: [
        {
          date: now,
          unitCost: item.unitCost,
          sellingPrice: item.sellingPrice,
          note: 'Tambah manual',
        },
      ],
      activityLog: [
        {
          at: now,
          by: store?.ownerName || 'Pemilik Kedai',
          action: `Tambah manual (${item.totalUnits} ${item.unitLabel})`,
        },
      ],
      archived: false,
      updatedAt: now,
      isDemo: false,
    };
    setInventory((prev) => [newItem, ...prev]);
    showToast(`${item.productName} telah ditambah ke inventori.`, 'success');
  };

  const bulkImportInventoryItems = (items: Omit<InventoryItem, 'id' | 'updatedAt'>[]) => {
    if (items.length === 0) return;
    const now = new Date().toISOString();
    const mapped: InventoryItem[] = items.map((item, idx) => ({
      ...item,
      id: `inv-csv-${Date.now()}-${idx}`,
      expiryBatches: item.expiryDate
        ? [{ id: `batch-csv-${Date.now()}-${idx}`, expiryDate: item.expiryDate, qty: item.totalUnits, addedAt: now }]
        : [],
      priceHistory: [
        { date: now, unitCost: item.unitCost, sellingPrice: item.sellingPrice, note: 'Import CSV' },
      ],
      activityLog: [
        {
          at: now,
          by: store?.ownerName || 'Pemilik Kedai',
          action: `Import Excel/CSV (${item.totalUnits} ${item.unitLabel})`,
        },
      ],
      archived: false,
      updatedAt: now,
      isDemo: false,
    }));
    setInventory((prev) => [...mapped, ...prev]);
    showToast(`${mapped.length} produk berjaya diimport daripada Excel/CSV!`, 'success');
  };

  const updateInventoryItem = (id: string, patch: Partial<InventoryItem>, logAction?: string) => {
    const now = new Date().toISOString();
    setInventory((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const prevLogs = Array.isArray(item.activityLog) ? item.activityLog : [];
        return {
          ...item,
          ...patch,
          activityLog: logAction
            ? [
                { at: now, by: store?.ownerName || 'Pemilik Kedai', action: logAction },
                ...prevLogs.slice(0, 9),
              ]
            : prevLogs,
          updatedAt: now,
        };
      })
    );
  };

  const deleteInventoryItem = (id: string) => {
    setInventory((prev) => prev.filter((item) => item.id !== id));
    showToast('Item stok telah dipadam.', 'info');
  };

  const archiveZeroStockItems = () => {
    let count = 0;
    setInventory((prev) =>
      prev.map((item) => {
        if (!item.archived && item.totalUnits === 0) {
          count++;
          return { ...item, archived: true, updatedAt: new Date().toISOString() };
        }
        return item;
      })
    );
    showToast(
      count > 0
        ? `${count} produk habis stok (0 unit) telah diarkibkan.`
        : 'Tiada produk habis stok untuk diarkibkan.',
      'info'
    );
  };

  const setExpiryThresholds = (next: ExpiryThresholds) => {
    const criticalDays = Math.max(1, Math.min(90, Math.round(next.criticalDays) || 7));
    const warningDays = Math.max(criticalDays + 1, Math.min(365, Math.round(next.warningDays) || 30));
    setExpiryThresholdsState({ criticalDays, warningDays });
    showToast(
      `Tetapan amaran tarikh luput dikemas kini (Kritikal ≤ ${criticalDays} hari, Amaran ≤ ${warningDays} hari).`,
      'success'
    );
  };

  const setPricingSettings = (next: PricingSettings, recalculateAutoItems = true) => {
    const defaultMarginPct = Math.max(0, Math.min(300, Number(next.defaultMarginPct) || 0));
    const lowStockThreshold = Math.max(1, Math.min(500, Math.round(next.lowStockThreshold) || 5));
    const cleaned: PricingSettings = {
      defaultMarginPct,
      roundingMode: next.roundingMode || 'nearest_5sen',
      lowStockThreshold,
    };
    setPricingSettingsState(cleaned);

    if (recalculateAutoItems) {
      const now = new Date().toISOString();
      setInventory((prev) =>
        prev.map((item) => {
          if (item.isManualPrice) {
            return { ...item, lowStockThreshold };
          }
          const effectiveMargin =
            item.marginPct !== undefined ? item.marginPct : cleaned.defaultMarginPct;
          const newSell = calculateAutoSellingPrice(
            item.unitCost,
            effectiveMargin,
            cleaned.roundingMode
          );
          const changed = Math.abs(newSell - item.sellingPrice) >= 0.01;
          return {
            ...item,
            sellingPrice: newSell,
            previousSellingPrice: changed ? item.sellingPrice : item.previousSellingPrice,
            priceChanged: changed || item.priceChanged,
            lowStockThreshold,
            updatedAt: now,
          };
        })
      );
    }

    showToast(
      `Tetapan harga dikemas kini: Margin ${defaultMarginPct}%, Ambang Stok Rendah ≤ ${lowStockThreshold} unit.`,
      'success'
    );
  };

  const addBuku555Entry = (entry: {
    customerName: string;
    customerPhone: string;
    notes: string;
    totalAmount: number;
    dueDate: string;
  }) => {
    const newEntry: Buku555Entry = {
      id: `b555-${Date.now()}`,
      customerName: entry.customerName.trim(),
      customerPhone: entry.customerPhone.trim(),
      notes: entry.notes.trim(),
      totalAmount: Number(entry.totalAmount),
      paidAmount: 0,
      status: 'unpaid',
      dueDate: entry.dueDate,
      createdAt: new Date().toISOString(),
      payments: [],
      isDemo: false,
    };

    setBuku555((prev) => [newEntry, ...prev]);
    showToast(`Rekod Buku 555 untuk ${newEntry.customerName} disimpan.`, 'success');

    void fetch('/api/sync-sheets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'buku555_updated',
        storeName: store?.storeName || 'Kedai Runcit',
        data: {
          customerName: newEntry.customerName,
          customerPhone: newEntry.customerPhone,
          notes: newEntry.notes,
          totalAmount: newEntry.totalAmount,
          paidAmount: 0,
          balance: newEntry.totalAmount,
          status: 'unpaid',
        },
      }),
    }).catch(() => {});
  };

  const recordBuku555Payment = (
    entryId: string,
    amount: number,
    method: string,
    note: string
  ) => {
    let updatedSnapshot: Buku555Entry | null = null;

    setBuku555((prev) =>
      prev.map((entry) => {
        if (entry.id !== entryId) return entry;
        const newPaid = Math.min(entry.totalAmount, Number((entry.paidAmount + amount).toFixed(2)));
        const newStatus: Buku555Entry['status'] =
          newPaid >= entry.totalAmount ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';

        updatedSnapshot = {
          ...entry,
          paidAmount: newPaid,
          status: newStatus,
          payments: [
            {
              id: `pay-${Date.now()}`,
              amount,
              paymentMethod: method,
              note,
              paidAt: new Date().toISOString(),
            },
            ...entry.payments,
          ],
        };
        return updatedSnapshot;
      })
    );

    showToast('Bayaran hutang Buku 555 telah direkodkan.', 'success');

    if (updatedSnapshot) {
      const snap = updatedSnapshot as Buku555Entry;
      void fetch('/api/sync-sheets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'buku555_updated',
          storeName: store?.storeName || 'Kedai Runcit',
          data: {
            customerName: snap.customerName,
            customerPhone: snap.customerPhone,
            notes: snap.notes,
            totalAmount: snap.totalAmount,
            paidAmount: snap.paidAmount,
            balance: Math.max(0, snap.totalAmount - snap.paidAmount),
            status: snap.status,
          },
        }),
      }).catch(() => {});
    }
  };

  const markBuku555Reminded = (entryId: string) => {
    setBuku555((prev) =>
      prev.map((entry) =>
        entry.id === entryId ? { ...entry, lastRemindedAt: new Date().toISOString() } : entry
      )
    );
  };

  const deleteBuku555Entry = (entryId: string) => {
    setBuku555((prev) => prev.filter((entry) => entry.id !== entryId));
    showToast('Rekod Buku 555 telah dipadam.', 'info');
  };

  const clearDemoData = async () => {
    try {
      localStorage.setItem(DEMO_CLEARED_KEY, '1');
    } catch {}

    if (store?.id) {
      await fetch('/api/demo/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: store.id }),
      }).catch(() => {});
    }

    setInventory((prev) => prev.filter((item) => !item.isDemo));
    setReceipts((prev) => prev.filter((r) => !r.isDemo));
    setBuku555((prev) => prev.filter((b) => !b.isDemo));
    setStore((prev) => (prev ? { ...prev, demoCleared: true } : prev));
    showToast('Hanya rekod berlabel DEMO telah dikosongkan. Semua data sebenar anda kekal selamat.', 'success');
  };

  const activatePaidPlan = (
    planTier: Exclude<PlanTier, 'free'>,
    meta?: { orderId?: string; billCode?: string }
  ) => {
    try {
      localStorage.setItem(DEMO_CLEARED_KEY, '1');
    } catch {}

    const plan = PLANS[planTier];
    const renewal = computeRollingRenewal(
      store?.planTier === 'free' ? undefined : store?.subscriptionEndsAt,
      planTier
    );

    setStore((prev) =>
      prev
        ? {
            ...prev,
            ...renewal,
            demoCleared: true,
          }
        : prev
    );
    setInventory((prev) => prev.filter((item) => !item.isDemo));
    setReceipts((prev) => prev.filter((r) => !r.isDemo));
    setBuku555((prev) => prev.filter((b) => !b.isDemo));
    setPaymentHistory((prev) => [
      {
        id: `payhist-${Date.now()}`,
        orderId: meta?.orderId || `SSV4-${planTier.toUpperCase()}-${Date.now()}`,
        billCode: meta?.billCode || `FPX${Date.now().toString().slice(-6)}`,
        planTier,
        planName: plan.name,
        amountRm: plan.priceRm,
        status: 'paid',
        paidAt: new Date().toISOString(),
        cycleEndsAt: renewal.subscriptionEndsAt,
      },
      ...prev,
    ]);
    showToast(
      `${plan.name} (kitaran 30 hari + 3 hari tempoh ehsan) diaktifkan! Kuota ditetapkan semula ke 0 & rekod DEMO sahaja dikosongkan.`,
      'success'
    );
  };

  return (
    <StoreContext.Provider
      value={{
        hydrated,
        store,
        subscription,
        inventory,
        receipts,
        buku555,
        paymentHistory,
        scanFailureLogs,
        expiryThresholds,
        pricingSettings,
        onboardingDismissed,
        hasDemoData,
        toast,
        clearToast: () => setToast(null),
        showToast,
        loginStore,
        logoutStore,
        recordApprovedScan,
        updateReceiptDate,
        deductScanQuotaOnly,
        addScanFailureLog,
        clearScanFailureLogs,
        addInventoryItem,
        bulkImportInventoryItems,
        updateInventoryItem,
        deleteInventoryItem,
        archiveZeroStockItems,
        setExpiryThresholds,
        setPricingSettings,
        dismissOnboarding: () => setOnboardingDismissed(true),
        addBuku555Entry,
        recordBuku555Payment,
        markBuku555Reminded,
        deleteBuku555Entry,
        clearDemoData,
        activatePaidPlan,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
