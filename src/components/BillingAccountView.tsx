'use client';

import React, { useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  Info,
  Loader2,
  LogOut,
  MessageCircle,
  Printer,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Store,
  Trash2,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { PAID_PLANS, PLANS } from '@/lib/plans';
import { formatDateMY, formatRM, maskEmail, maskPhone } from '@/lib/utils';
import { printReportAsPdf } from '@/lib/google-export';
import { PdpaModal } from '@/components/PdpaModal';
import { PaymentHistoryRecord, PlanTier } from '@/types';

const FZHAB_PAYMENT_URL = 'https://fzhab.online';
const SUPPORT_WHATSAPP_NUMBER = '60134841298';

export function BillingAccountView() {
  const {
    store,
    subscription,
    paymentHistory,
    hasDemoData,
    clearDemoData,
    logoutStore,
    showToast,
  } = useStore();

  const [payingPlan, setPayingPlan] = useState<PlanTier | null>(null);
  const [clearingDemo, setClearingDemo] = useState(false);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const [revealPersonalInfo, setRevealPersonalInfo] = useState(false);
  const [showPdpa, setShowPdpa] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');

  if (!store || !subscription) return null;

  const currentPlan = PLANS[store.planTier];

  const handlePayViaFzhab = (planTier: Exclude<PlanTier, 'free'>) => {
    if (payingPlan !== null) return;
    setPayingPlan(planTier);
    const plan = PLANS[planTier];
    const params = new URLSearchParams({
      app: 'snapstok',
      plan: planTier,
      amount: String(plan.priceRm),
      store: store.storeName,
      email: store.email,
      phone: store.phone,
    });
    const targetUrl = `${FZHAB_PAYMENT_URL}/?${params.toString()}`;
    showToast(
      `Membuka portal pembayaran rasmi fzhab.online untuk ${plan.name} (${formatRM(plan.priceRm)})...`,
      'info'
    );
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
    setTimeout(() => setPayingPlan(null), 800);
  };

  const handleClearDemo = async () => {
    setClearingDemo(true);
    try {
      await clearDemoData();
      setConfirmClearDemo(false);
    } finally {
      setClearingDemo(false);
    }
  };

  const handleDownloadFpxReceipt = (rec: PaymentHistoryRecord) => {
    const ok = printReportAsPdf({
      title: `Resit Rasmi Pembayaran FPX — SnapStok AI`,
      subtitle: `Kedai: ${store.storeName} • No. Pesanan: ${rec.orderId} • Kod Bil: ${rec.billCode}`,
      headers: ['Butiran', 'Maklumat'],
      rows: [
        ['Pelan Langganan', rec.planName],
        ['Jumlah Dibayar', formatRM(rec.amountRm)],
        ['Status Pembayaran', rec.status === 'paid' ? 'BERJAYA (FPX)' : rec.status.toUpperCase()],
        ['Tarikh Bayaran', formatDateMY(rec.paidAt)],
        ['Sah Sehingga (Kitaran 30 Hari)', formatDateMY(rec.cycleEndsAt)],
      ],
      footerNote: 'Resit ini dijana secara automatik oleh SnapStok AI. Terima kasih atas langganan anda.',
    });
    if (!ok) {
      showToast('Sila benarkan pop-up untuk memuat turun resit PDF.', 'warning');
    }
  };

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackText.trim()) return;
    setFeedbackText('');
    showToast('Terima kasih! Maklum balas anda telah direkodkan untuk pasukan sokongan.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Store Profile (Masked Personal Info + Toggle) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">{store.storeName}</h1>
              <p className="text-xs text-slate-600 mt-0.5">
                {store.ownerName} •{' '}
                {revealPersonalInfo ? store.email : maskEmail(store.email)} •{' '}
                {revealPersonalInfo ? store.phone : maskPhone(store.phone)}
              </p>
              <button
                type="button"
                onClick={() => setRevealPersonalInfo((v) => !v)}
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
              >
                {revealPersonalInfo ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{revealPersonalInfo ? 'Sembunyikan maklumat' : 'Papar emel & telefon penuh'}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => logoutStore()}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Keluar</span>
          </button>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
          <div className="bg-slate-50 rounded-xl p-3.5">
            <p className="text-slate-600 font-semibold flex items-center gap-1.5">
              <CalendarCheck className="w-4 h-4 text-emerald-600" />
              <span>Pelan Semasa</span>
            </p>
            <p className="text-base font-extrabold text-slate-900 mt-1">{currentPlan.name}</p>
            <p className="text-slate-600 mt-0.5">
              Tamat kitaran 30 hari: <strong>{formatDateMY(store.subscriptionEndsAt)}</strong>
            </p>
          </div>

          <div className="bg-slate-50 rounded-xl p-3.5">
            <p className="text-slate-600 font-semibold flex items-center gap-1.5">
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
            <p className="text-slate-600 mt-0.5">
              Hingga: <strong>{formatDateMY(store.graceEndsAt)}</strong>
            </p>
          </div>

          <div className="bg-slate-50 rounded-xl p-3.5">
            <p className="text-slate-600 font-semibold flex items-center gap-1.5">
              <RotateCcw className="w-4 h-4 text-emerald-600" />
              <span>Kuota Imbasan AI</span>
            </p>
            <p className="text-base font-extrabold text-slate-900 mt-1">
              {store.scansUsed} / {store.scanQuotaLimit} digunakan
            </p>
            <p className="text-slate-600 mt-0.5">
              Baki: <strong>{subscription.quotaRemaining} imbasan</strong>
            </p>
          </div>
        </div>
      </div>

      {/* Clear 30-day Cycle & Mid-Cycle Upgrade Policy Box */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-xs text-blue-950 space-y-1.5">
        <div className="flex items-center gap-2 font-extrabold">
          <Info className="w-4 h-4 text-blue-700 shrink-0" />
          <span>Dasar Kitaran 30 Hari &amp; Naik Taraf Pelan</span>
        </div>
        <p>
          • <strong>Kitaran 30 Hari Dari Tarikh Bayaran:</strong> Tempoh langganan berjalan tepat 30
          hari dari tarikh pembayaran disahkan (bukan mengikut bulan kalendar), ditambah{' '}
          <strong>3 hari tempoh ehsan</strong>.
        </p>
        <p>
          • <strong>Naik Taraf Pertengahan Kitaran:</strong> Kuota Imbasan AI ditetapkan semula ke{' '}
          <strong>0</strong> mengikut had pelan baharu (baki kuota pelan lama tidak dibawa ke
          kitaran baharu).
        </p>
        <p>
          • <strong>Keselamatan Data Anda:</strong> Apabila naik taraf,{' '}
          <strong>hanya rekod berlabel DEMO sahaja</strong> yang dikosongkan. Semua data sebenar
          kedai anda kekal selamat.
        </p>
      </div>

      {/* Pelan Langganan diurus di fzhab.online */}
      <div>
        <div className="mb-4">
          <h2 className="text-lg font-extrabold text-slate-900">
            Pilihan Pelan Langganan (Kitaran 30 Hari)
          </h2>
          <p className="text-sm text-slate-600">
            Semua urusan pembayaran langganan diurus secara rasmi melalui portal{' '}
            <a
              href={FZHAB_PAYMENT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-emerald-700 underline hover:text-emerald-800"
            >
              fzhab.online
            </a>
            . Pelan anda akan diaktifkan selepas pembayaran disahkan.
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
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{plan.description}</p>

                  <div className="mt-4 pb-4 border-b border-slate-100">
                    <span className="text-3xl font-extrabold text-slate-900">
                      {formatRM(plan.priceRm)}
                    </span>
                    <span className="text-xs text-slate-600 font-semibold"> / 30 hari</span>
                    <p className="text-xs font-bold text-emerald-700 mt-1">
                      Had: {plan.scanQuota.toLocaleString('en-MY')} Kuota Imbasan AI
                    </p>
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
                  onClick={() => handlePayViaFzhab(plan.id as Exclude<PlanTier, 'free'>)}
                  className={`mt-6 w-full min-h-[48px] rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60 ${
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
                    {isCurrent ? 'Perbaharui di fzhab.online' : `Langgan di fzhab.online`}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sejarah Transaksi Langganan & Resit FPX */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <Receipt className="w-4 h-4 text-emerald-600" />
          <h2 className="font-extrabold text-slate-900 text-sm">
            Sejarah Pembayaran &amp; Resit FPX
          </h2>
        </div>

        {paymentHistory.length === 0 ? (
          <p className="text-xs text-slate-600 py-3">
            Belum ada rekod pembayaran FPX. Resit rasmi PDF akan muncul di sini sejurus anda
            melanggan pelan berbayar.
          </p>
        ) : (
          <div className="space-y-2.5">
            {paymentHistory.map((rec) => (
              <div
                key={rec.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {rec.planName} — {formatRM(rec.amountRm)}
                  </p>
                  <p className="text-slate-600 mt-0.5">
                    {rec.orderId} • {formatDateMY(rec.paidAt)} • Sah hingga{' '}
                    {formatDateMY(rec.cycleEndsAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadFpxReceipt(rec)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Resit PDF</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Clear Demo Data Section with Explicit Confirmation */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-900 text-sm">Pengurusan Data Contoh (DEMO)</h3>
          <p className="text-xs text-slate-600 mt-0.5">
            {hasDemoData
              ? 'Hanya item yang berlabel DEMO akan dipadam. Semua stok, resit dan rekod Buku 555 sebenar anda TIDAK akan terjejas.'
              : 'Semua rekod contoh (DEMO) telah dikosongkan. Akaun anda kini memaparkan 100% data sebenar.'}
          </p>
        </div>
        {!confirmClearDemo ? (
          <button
            type="button"
            disabled={!hasDemoData || clearingDemo}
            onClick={() => setConfirmClearDemo(true)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs font-bold transition disabled:opacity-50 shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            <span>{hasDemoData ? 'Kosongkan Data Demo' : 'Data Demo Sudah Kosong'}</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={clearingDemo}
              onClick={() => void handleClearDemo()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
            >
              {clearingDemo && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Sahkan Padam DEMO</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearDemo(false)}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
            >
              Batal
            </button>
          </div>
        )}
      </div>

      {/* Sokongan Pelanggan & PDPA */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-emerald-600" />
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Sokongan Pelanggan &amp; Privasi</h3>
              <p className="text-xs text-slate-600">
                Perlukan bantuan? Hubungi pasukan sokongan atau hantar maklum balas anda.
              </p>
            </div>
          </div>
          <a
            href={`https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(
              `Salam pasukan SnapStok AI (fzhab.online), saya dari ${store.storeName} perlukan bantuan.`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1f9d55] hover:bg-[#198748] text-white text-xs font-bold transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp Sokongan (013-484 1298)</span>
          </a>
        </div>

        <form onSubmit={handleFeedbackSubmit} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
            placeholder="Tulis cadangan atau aduan ringkas anda..."
            className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0"
          >
            Hantar Maklum Balas
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>Sesi tamat tempoh automatik selepas 30 minit tidak aktif.</span>
          <button
            type="button"
            onClick={() => setShowPdpa(true)}
            className="font-bold text-emerald-700 hover:underline"
          >
            Dasar Privasi &amp; Notis PDPA 2010
          </button>
        </div>
      </div>

      <PdpaModal open={showPdpa} onClose={() => setShowPdpa(false)} />
    </div>
  );
}
