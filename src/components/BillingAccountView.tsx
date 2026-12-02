'use client';

import React, { useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Loader2,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Store,
  Trash2,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { PAID_PLANS, PLANS } from '@/lib/plans';
import { formatDateMY, formatRM } from '@/lib/utils';
import { PlanTier } from '@/types';

export function BillingAccountView() {
  const {
    store,
    subscription,
    hasDemoData,
    clearDemoData,
    activatePaidPlan,
    logoutStore,
    showToast,
  } = useStore();

  const [payingPlan, setPayingPlan] = useState<PlanTier | null>(null);
  const [clearingDemo, setClearingDemo] = useState(false);

  if (!store || !subscription) return null;

  const currentPlan = PLANS[store.planTier];

  const handlePayFPX = async (planTier: Exclude<PlanTier, 'free'>) => {
    setPayingPlan(planTier);
    try {
      const res = await fetch('/api/payment/toyyibpay/create-bill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: store.id,
          storeName: store.storeName,
          ownerName: store.ownerName,
          email: store.email,
          phone: store.phone,
          planTier,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.paymentUrl) {
        showToast(data.error || 'Gagal memulakan pembayaran FPX. Sila cuba lagi.', 'warning');
        return;
      }

      if (data.mode === 'live') {
        window.location.href = data.paymentUrl;
      } else {
        // Mod pratonton segera — terus aktifkan Rolling 30 Hari + 3 Hari Ehsan + Reset Kuota 0 + Kosongkan Demo
        activatePaidPlan(planTier);
      }
    } catch {
      showToast('Sambungan ke gerbang FPX tergendala. Sila cuba sebentar lagi.', 'warning');
    } finally {
      setPayingPlan(null);
    }
  };

  const handleClearDemo = async () => {
    setClearingDemo(true);
    try {
      await clearDemoData();
    } finally {
      setClearingDemo(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Store Profile & Current Rolling Subscription */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">{store.storeName}</h1>
              <p className="text-xs text-slate-500">
                {store.ownerName} • {store.email} • {store.phone}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={logoutStore}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Keluar</span>
          </button>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
          <div className="bg-slate-50 rounded-xl p-3.5">
            <p className="text-slate-500 font-semibold flex items-center gap-1.5">
              <CalendarCheck className="w-4 h-4 text-emerald-600" />
              <span>Pelan Semasa</span>
            </p>
            <p className="text-base font-extrabold text-slate-900 mt-1">{currentPlan.name}</p>
            <p className="text-slate-500 mt-0.5">
              Tamat Rolling 30 Hari: <strong>{formatDateMY(store.subscriptionEndsAt)}</strong>
            </p>
          </div>

          <div className="bg-slate-50 rounded-xl p-3.5">
            <p className="text-slate-500 font-semibold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <span>Tempoh Ehsan 3 Hari</span>
            </p>
            <p className="text-base font-extrabold text-slate-900 mt-1">
              {subscription.status === 'active'
                ? 'Dilindungi'
                : subscription.status === 'grace'
                  ? `${subscription.graceDaysLeft} Hari Lagi`
                  : 'Tamat Tempoh'}
            </p>
            <p className="text-slate-500 mt-0.5">
              Hingga: <strong>{formatDateMY(store.graceEndsAt)}</strong>
            </p>
          </div>

          <div className="bg-slate-50 rounded-xl p-3.5">
            <p className="text-slate-500 font-semibold flex items-center gap-1.5">
              <RotateCcw className="w-4 h-4 text-emerald-600" />
              <span>Kuota Imbasan AI</span>
            </p>
            <p className="text-base font-extrabold text-slate-900 mt-1">
              {store.scansUsed} / {store.scanQuotaLimit} digunakan
            </p>
            <p className="text-slate-500 mt-0.5">Auto-reset ke 0 setiap pembaharuan FPX</p>
          </div>
        </div>
      </div>

      {/* FPX ToyyibPay Subscription Plans */}
      <div>
        <div className="mb-4">
          <h2 className="text-lg font-extrabold text-slate-900">
            Langganan FPX (Rolling 30 Hari + 3 Hari Tempoh Ehsan)
          </h2>
          <p className="text-sm text-slate-500">
            Bayar dengan selamat melalui perbankan dalam talian FPX. Kuota imbasan AI direset
            automatik ke 0 &amp; data demo dikosongkan sejurus pembayaran disahkan.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {PAID_PLANS.map((plan) => {
            const isCurrent = store.planTier === plan.id;
            const isPopular = plan.id === 'pro';

            return (
              <div
                key={plan.id}
                className={`rounded-2xl p-5 flex flex-col justify-between bg-white border-2 shadow-sm ${
                  isPopular ? 'border-emerald-500 ring-2 ring-emerald-500/15' : 'border-slate-200/80'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-extrabold text-slate-900 text-base">{plan.name}</h3>
                    {plan.badge && (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{plan.description}</p>

                  <div className="mt-4 pb-4 border-b border-slate-100">
                    <span className="text-3xl font-extrabold text-slate-900">
                      {formatRM(plan.priceRm)}
                    </span>
                    <span className="text-xs text-slate-500 font-semibold"> / 30 hari</span>
                  </div>

                  <ul className="mt-4 space-y-2.5 text-xs text-slate-700">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={payingPlan !== null}
                  onClick={() => void handlePayFPX(plan.id as Exclude<PlanTier, 'free'>)}
                  className={`mt-6 w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60 ${
                    isPopular
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  {payingPlan === plan.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CreditCard className="w-4 h-4" />
                  )}
                  <span>
                    {isCurrent ? 'Perbaharui +30 Hari (FPX)' : `Langgan ${plan.name} (FPX)`}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Clear Demo Data Section (Customer-friendly, zero API settings) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-900 text-sm">Pengurusan Data Demo</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {hasDemoData
              ? 'Akaun anda masih mempunyai beberapa rekod contoh (Demo). Anda boleh kosongkan data demo tanpa menjejaskan rekod kedai sebenar anda.'
              : 'Semua data demo telah dikosongkan. Akaun anda hanya memaparkan data kedai sebenar.'}
          </p>
        </div>
        <button
          type="button"
          disabled={!hasDemoData || clearingDemo}
          onClick={() => void handleClearDemo()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition disabled:opacity-50 shrink-0"
        >
          {clearingDemo ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Trash2 className="w-4 h-4" />
          )}
          <span>{hasDemoData ? 'Kosongkan Data Demo' : 'Data Demo Sudah Kosong'}</span>
        </button>
      </div>
    </div>
  );
}
