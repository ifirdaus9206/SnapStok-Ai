'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  Camera,
  CheckCircle2,
  Circle,
  Package,
  Receipt,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { formatDateMY, formatRM, getExpiryInfo } from '@/lib/utils';
import { PLANS } from '@/lib/plans';

interface DashboardViewProps {
  onNavigate: (tab: 'dashboard' | 'scan' | 'inventory' | 'buku555' | 'billing') => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const {
    store,
    subscription,
    inventory,
    receipts,
    buku555,
    expiryThresholds,
    onboardingDismissed,
    dismissOnboarding,
    hasDemoData,
    clearDemoData,
    updateReceiptDate,
  } = useStore();

  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const [editingReceiptId, setEditingReceiptId] = useState<string | null>(null);

  if (!store || !subscription) return null;

  // HJ-08: Jumlah Nilai Kos Stok = jumlah tepat (kos seunit x unit runcit) bagi semua SKU
  const totalStockValue = Number(
    inventory.reduce((sum, item) => sum + item.totalUnits * item.unitCost, 0).toFixed(2)
  );
  const totalUnits = inventory.reduce((sum, item) => sum + item.totalUnits, 0);

  const urgentExpiryItems = inventory.filter((item) => {
    if (item.noExpiry) return false;
    const info = getExpiryInfo(
      item.expiryDate,
      expiryThresholds.criticalDays,
      expiryThresholds.warningDays
    );
    return info.status === 'expired' || info.status === 'critical' || info.status === 'warning';
  });

  // Tinggi #4: Asingkan produk yang tiada tarikh luput supaya tidak disalah anggap "selamat"
  const missingExpiryCount = inventory.filter(
    (item) => !item.noExpiry && !item.expiryDate
  ).length;

  const totalOutstandingBuku555 = buku555.reduce(
    (sum, entry) => sum + Math.max(0, entry.totalAmount - entry.paidAmount),
    0
  );
  const unpaidCount = buku555.filter((e) => e.status !== 'paid').length;

  const quotaPct = Math.min(
    100,
    Math.round((store.scansUsed / Math.max(1, store.scanQuotaLimit)) * 100)
  );
  const currentPlan = PLANS[store.planTier];

  const hasRealReceipt = receipts.some((r) => !r.isDemo);
  const hasRealStock = inventory.some((i) => !i.isDemo);
  const hasRealBuku555 = buku555.some((b) => !b.isDemo);

  return (
    <div className="space-y-5 min-w-0">
      {/* Welcome Header & Quick Scan CTA */}
      <div className="bg-gradient-to-r from-emerald-700 to-emerald-600 rounded-2xl p-5 sm:p-6 text-white shadow-lg shadow-emerald-700/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
        <div className="min-w-0">
          <p className="text-emerald-100 text-xs font-semibold uppercase tracking-wider">
            {currentPlan.name} • Kitaran 30 Hari
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold mt-1 break-words">{store.storeName}</h1>
          <p className="text-emerald-100 text-xs sm:text-sm mt-1">
            {subscription.status === 'active'
              ? `Aktif hingga ${formatDateMY(store.subscriptionEndsAt)} (${subscription.daysLeftInCycle} hari lagi)`
              : subscription.status === 'grace'
                ? `Tempoh Ehsan 3 Hari: ${subscription.graceDaysLeft} hari lagi sebelum imbasan dijeda`
                : 'Langganan tamat — sila perbaharui pelan FPX untuk sambung imbasan AI'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('scan')}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 bg-white text-emerald-800 hover:bg-emerald-50 font-bold px-5 py-3 rounded-xl shadow-sm transition shrink-0"
        >
          <Camera className="w-5 h-5" />
          <span>Imbas Resit AI</span>
        </button>
      </div>

      {/* Onboarding Checklist */}
      {!onboardingDismissed && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-4 sm:p-5 shadow-sm min-w-0">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-slate-900">
                Panduan Mula Pantas Kedai Anda
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Ikuti 3 langkah ringkas ini untuk mula mengurus kedai anda dengan SnapStok AI.
              </p>
            </div>
            <button
              type="button"
              onClick={dismissOnboarding}
              aria-label="Sembunyikan panduan mula pantas"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="min-h-[44px] text-left p-3 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200/80 flex items-center gap-2.5 transition min-w-0"
            >
              {hasRealReceipt ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <Circle className="w-5 h-5 text-slate-400 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="font-bold text-slate-900">1. Imbas Resit Pertama</p>
                <p className="text-slate-600">Tangkap resit → auto masuk stok</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="min-h-[44px] text-left p-3 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200/80 flex items-center gap-2.5 transition min-w-0"
            >
              {hasRealStock ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <Circle className="w-5 h-5 text-slate-400 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="font-bold text-slate-900">2. Laras Margin &amp; Luput</p>
                <p className="text-slate-600">Tetapkan margin %, 5 sen &amp; luput</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('buku555')}
              className="min-h-[44px] text-left p-3 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200/80 flex items-center gap-2.5 transition min-w-0"
            >
              {hasRealBuku555 ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <Circle className="w-5 h-5 text-slate-400 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="font-bold text-slate-900">3. Catat Buku 555</p>
                <p className="text-slate-600">Rekod hutang &amp; WhatsApp 1-klik</p>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Demo Data Banner */}
      {hasDemoData && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
          <div className="flex items-start gap-3 min-w-0">
            <Sparkles className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-amber-950">
                Rekod Contoh (DEMO) Sedang Dipaparkan
              </p>
              <p className="text-xs text-amber-900 mt-0.5">
                Hanya item berlabel <strong>DEMO</strong> akan dipadam apabila dikosongkan. Data
                sebenar kedai anda tidak akan terjejas.
              </p>
            </div>
          </div>
          {!confirmClearDemo ? (
            <button
              type="button"
              onClick={() => setConfirmClearDemo(true)}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              <span>Kosongkan Data Demo</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setConfirmClearDemo(false);
                  void clearDemoData();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                Sahkan Padam DEMO
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearDemo(false)}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold"
              >
                Batal
              </button>
            </div>
          )}
        </div>
      )}

      {/* KPI Cards — zero horizontal clipping on 320px+ screens */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 min-w-0">
        <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-1 text-slate-600 text-xs font-semibold">
            <span className="truncate">Nilai Kos Stok</span>
            <Package className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <p className="text-base sm:text-xl font-extrabold text-slate-900 mt-2 tabular-nums break-words">
            {formatRM(totalStockValue)}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            {inventory.length} SKU • {totalUnits} unit runcit
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="text-left bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 shadow-sm hover:border-amber-400 transition min-w-0"
        >
          <div className="flex items-center justify-between gap-1 text-slate-600 text-xs font-semibold">
            <span className="truncate">Tarikh Luput</span>
            <CalendarClock className="w-4 h-4 text-amber-600 shrink-0" />
          </div>
          <p className="text-base sm:text-xl font-extrabold text-amber-800 mt-2">
            {urgentExpiryItems.length} Produk
          </p>
          <p className="text-xs text-slate-600 mt-1 break-words">
            {missingExpiryCount > 0
              ? `${missingExpiryCount} tiada tarikh`
              : `≤ ${expiryThresholds.warningDays} hari`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('buku555')}
          className="text-left bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 shadow-sm hover:border-emerald-400 transition min-w-0"
        >
          <div className="flex items-center justify-between gap-1 text-slate-600 text-xs font-semibold">
            <span className="truncate">Baki Buku 555</span>
            <BookOpen className="w-4 h-4 text-blue-600 shrink-0" />
          </div>
          <p className="text-base sm:text-xl font-extrabold text-slate-900 mt-2 tabular-nums break-words">
            {formatRM(totalOutstandingBuku555)}
          </p>
          <p className="text-xs text-slate-600 mt-1">{unpaidCount} belum lunas</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('billing')}
          className="text-left bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 shadow-sm hover:border-emerald-400 transition min-w-0"
        >
          <div className="flex items-center justify-between gap-1 text-slate-600 text-xs font-semibold">
            <span className="truncate">Kuota Imbasan</span>
            <Receipt className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <p className="text-base sm:text-xl font-extrabold text-slate-900 mt-2 tabular-nums">
            {store.scansUsed} / {store.scanQuotaLimit}
          </p>
          <div className="w-full h-1.5 bg-slate-200 rounded-full mt-2 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                quotaPct >= 90 ? 'bg-red-600' : 'bg-emerald-600'
              }`}
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </button>
      </div>

      {/* Two-column lower section — strict min-w-0 to eliminate any horizontal clipping */}
      <div className="grid lg:grid-cols-2 gap-5 min-w-0">
        {/* Expiring Soon Alert Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-sm min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="font-bold text-slate-900 flex items-center gap-2 text-sm sm:text-base min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="truncate">Pengesan Tarikh Luput</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {urgentExpiryItems.length === 0 ? (
            missingExpiryCount > 0 ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-950 space-y-1">
                <p className="font-bold">
                  {missingExpiryCount} produk belum ditetapkan tarikh luput.
                </p>
                <p>
                  Sila sunting produk di <strong>Stok &amp; Luput</strong> untuk masukkan tarikh
                  luput atau tandakan sebagai <em>Produk Tidak Luput</em>.
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-600 py-6 text-center">
                Semua stok yang mempunyai tarikh luput masih selamat.
              </p>
            )
          ) : (
            <div className="space-y-3">
              {urgentExpiryItems.slice(0, 4).map((item) => {
                const exp = getExpiryInfo(
                  item.expiryDate,
                  expiryThresholds.criticalDays,
                  expiryThresholds.warningDays
                );
                const badgeClass =
                  exp.status === 'expired'
                    ? 'bg-red-100 text-red-800'
                    : exp.status === 'critical'
                      ? 'bg-orange-100 text-orange-800'
                      : 'bg-amber-100 text-amber-900';
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/60 min-w-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {item.productName}
                      </p>
                      <p className="text-xs text-slate-600">
                        Baki {item.totalUnits} {item.unitLabel} • {formatDateMY(item.expiryDate)}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${badgeClass}`}
                    >
                      {exp.label}
                    </span>
                  </div>
                );
              })}
              {missingExpiryCount > 0 && (
                <p className="text-xs text-amber-800 font-semibold pt-1">
                  Nota: {missingExpiryCount} produk lain masih tiada tarikh luput.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Recent Receipts Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-sm min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="font-bold text-slate-900 flex items-center gap-2 text-sm sm:text-base min-w-0">
              <Receipt className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">Resit Pembekal Terkini</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>Imbas Baru</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {receipts.length === 0 ? (
            <p className="text-sm text-slate-600 py-6 text-center">
              Belum ada resit diimbas. Klik &ldquo;Imbas Resit AI&rdquo; untuk mula.
            </p>
          ) : (
            <div className="space-y-3">
              {receipts.slice(0, 4).map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 space-y-2 min-w-0"
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {r.supplierName}
                      </p>
                      <p className="text-xs text-slate-600 truncate">
                        {r.receiptNo} • {r.itemsCount} item •{' '}
                        <button
                          type="button"
                          onClick={() =>
                            setEditingReceiptId(editingReceiptId === r.id ? null : r.id)
                          }
                          className="font-semibold text-emerald-700 underline"
                        >
                          {formatDateMY(r.receiptDate)} (Ubah)
                        </button>
                      </p>
                    </div>
                    <span className="text-xs sm:text-sm font-bold text-emerald-800 shrink-0 tabular-nums">
                      {formatRM(r.totalAmount)}
                    </span>
                  </div>
                  {editingReceiptId === r.id && (
                    <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-200/70 text-xs">
                      <input
                        type="date"
                        value={r.receiptDate}
                        onChange={(e) => {
                          if (e.target.value) {
                            updateReceiptDate(r.id, e.target.value);
                            setEditingReceiptId(null);
                          }
                        }}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          updateReceiptDate(r.id, new Date().toISOString().slice(0, 10));
                          setEditingReceiptId(null);
                        }}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                      >
                        Guna Hari Ini
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingReceiptId(null)}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold"
                      >
                        Tutup
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
