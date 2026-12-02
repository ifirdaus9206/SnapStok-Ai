'use client';

import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  Camera,
  Package,
  Receipt,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { formatDateMY, formatRM, getExpiryInfo } from '@/lib/utils';
import { PLANS } from '@/lib/plans';

interface DashboardViewProps {
  onNavigate: (tab: 'dashboard' | 'scan' | 'inventory' | 'buku555' | 'billing') => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const { store, subscription, inventory, receipts, buku555, hasDemoData, clearDemoData } =
    useStore();

  if (!store || !subscription) return null;

  const totalStockValue = inventory.reduce(
    (sum, item) => sum + item.totalUnits * item.unitCost,
    0
  );
  const totalUnits = inventory.reduce((sum, item) => sum + item.totalUnits, 0);

  const urgentExpiryItems = inventory.filter((item) => {
    const info = getExpiryInfo(item.expiryDate);
    return info.status === 'expired' || info.status === 'critical' || info.status === 'warning';
  });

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

  return (
    <div className="space-y-6">
      {/* Welcome Header & Quick Scan CTA */}
      <div className="bg-gradient-to-r from-emerald-700 to-emerald-600 rounded-2xl p-6 text-white shadow-lg shadow-emerald-700/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-emerald-100 text-xs font-semibold uppercase tracking-wider">
            {currentPlan.name} • Rolling 30 Hari
          </p>
          <h1 className="text-2xl font-extrabold mt-1">{store.storeName}</h1>
          <p className="text-emerald-100 text-sm mt-1">
            {subscription.status === 'active'
              ? `Aktif hingga ${formatDateMY(store.subscriptionEndsAt)} (${subscription.daysLeftInCycle} hari lagi)`
              : subscription.status === 'grace'
                ? `Tempoh Ehsan: ${subscription.graceDaysLeft} hari lagi sebelum imbasan dijeda`
                : 'Langganan tamat — sila perbaharui pelan FPX untuk sambung imbasan AI'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('scan')}
          className="inline-flex items-center justify-center gap-2 bg-white text-emerald-800 hover:bg-emerald-50 font-bold px-5 py-3 rounded-xl shadow-sm transition shrink-0"
        >
          <Camera className="w-5 h-5" />
          <span>Imbas Resit AI</span>
        </button>
      </div>

      {/* Demo Data Banner (1-klik Kosongkan Data Demo) */}
      {hasDemoData && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-amber-900">
                Data Contoh (Demo) Sedang Dipaparkan
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Anda boleh cuba semua fungsi terlebih dahulu, atau kosongkan data demo bila-bila
                masa untuk mula guna data kedai sebenar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void clearDemoData()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Kosongkan Data Demo</span>
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Nilai Kos Stok</span>
            <Package className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-extrabold text-slate-900 mt-2">{formatRM(totalStockValue)}</p>
          <p className="text-xs text-slate-500 mt-1">
            {inventory.length} SKU • {totalUnits} unit runcit
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="text-left bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm hover:border-amber-300 transition"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Tarikh Luput</span>
            <CalendarClock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl font-extrabold text-amber-700 mt-2">
            {urgentExpiryItems.length} Produk
          </p>
          <p className="text-xs text-slate-500 mt-1">Perlu perhatian (&le; 30 hari)</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('buku555')}
          className="text-left bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm hover:border-emerald-300 transition"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Baki Buku 555</span>
            <BookOpen className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-xl font-extrabold text-slate-900 mt-2">
            {formatRM(totalOutstandingBuku555)}
          </p>
          <p className="text-xs text-slate-500 mt-1">{unpaidCount} pelanggan belum lunas</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('billing')}
          className="text-left bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm hover:border-emerald-300 transition"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Kuota Imbasan AI</span>
            <Receipt className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-extrabold text-slate-900 mt-2">
            {store.scansUsed} / {store.scanQuotaLimit}
          </p>
          <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                quotaPct >= 90 ? 'bg-red-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </button>
      </div>

      {/* Two-column lower section */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Expiring Soon Alert Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span>Pengesan Tarikh Luput</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {urgentExpiryItems.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Semua stok anda masih selamat dan belum menghampiri tarikh luput.
            </p>
          ) : (
            <div className="space-y-3">
              {urgentExpiryItems.slice(0, 4).map((item) => {
                const exp = getExpiryInfo(item.expiryDate);
                const badgeClass =
                  exp.status === 'expired'
                    ? 'bg-red-100 text-red-700'
                    : exp.status === 'critical'
                      ? 'bg-orange-100 text-orange-700'
                      : 'bg-amber-100 text-amber-800';
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {item.productName}
                      </p>
                      <p className="text-xs text-slate-500">
                        Baki {item.totalUnits} {item.unitLabel} • Luput {formatDateMY(item.expiryDate)}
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
            </div>
          )}
        </div>

        {/* Recent Receipts Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-600" />
              <span>Resit Pembekal Terkini</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
            >
              <span>Imbas Baru</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {receipts.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Belum ada resit diimbas. Klik &ldquo;Imbas Resit AI&rdquo; untuk mula.
            </p>
          ) : (
            <div className="space-y-3">
              {receipts.slice(0, 4).map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {r.supplierName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {r.receiptNo} • {r.itemsCount} item • {formatDateMY(r.receiptDate)}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-emerald-700 shrink-0">
                    {formatRM(r.totalAmount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
