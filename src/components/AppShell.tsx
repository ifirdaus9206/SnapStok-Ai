'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CreditCard,
  LayoutDashboard,
  Package,
  WifiOff,
  X,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { LoginScreen } from '@/components/LoginScreen';
import { DashboardView } from '@/components/DashboardView';
import { ScanReceiptView } from '@/components/ScanReceiptView';
import { InventoryExpiryView } from '@/components/InventoryExpiryView';
import { Buku555View } from '@/components/Buku555View';
import { BillingAccountView } from '@/components/BillingAccountView';

type TabId = 'dashboard' | 'scan' | 'inventory' | 'buku555' | 'billing';

const NAV_ITEMS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Utama', icon: LayoutDashboard },
  { id: 'scan', label: 'Imbas AI', icon: Camera },
  { id: 'inventory', label: 'Stok & Luput', icon: Package },
  { id: 'buku555', label: 'Buku 555', icon: BookOpen },
  { id: 'billing', label: 'Langganan', icon: CreditCard },
];

export function AppShell() {
  const { hydrated, store, subscription, toast, clearToast } = useStore();
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOffline(!navigator.onLine);
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-600 mx-auto animate-pulse" />
          <p className="text-sm font-semibold text-slate-700 mt-3">Memuatkan SnapStok AI v4...</p>
        </div>
      </div>
    );
  }

  if (!store) {
    return <LoginScreen />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row pb-24 md:pb-0 overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col bg-white border-r border-slate-200/80 p-5 shrink-0 sticky top-0 h-screen">
        <div className="flex items-center gap-2.5 pb-6 border-b border-slate-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="Logo SnapStok AI"
            className="w-10 h-10 rounded-full shadow-sm object-cover border border-amber-400/50 bg-black shrink-0"
          />
          <div className="min-w-0">
            <p className="font-extrabold text-slate-900 leading-none">SnapStok AI</p>
            <p className="text-xs font-semibold text-emerald-700 mt-1 truncate">
              {store.storeName}
            </p>
          </div>
        </div>

        <nav className="mt-5 space-y-1.5 flex-1" aria-label="Navigasi Utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition ${
                  active
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'text-emerald-600' : 'text-slate-500'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-slate-100 text-xs text-slate-600">
          SnapStok AI v4.2 • PWA Kedai Runcit
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="Logo SnapStok AI"
              className="w-9 h-9 rounded-full shadow-xs object-cover border border-amber-400/50 bg-black shrink-0"
            />
            <div className="min-w-0">
              <p className="font-extrabold text-slate-900 text-sm leading-none">SnapStok AI</p>
              <p className="text-xs text-slate-600 truncate max-w-[165px] mt-0.5">{store.storeName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('billing')}
            className="min-h-[36px] text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-full shrink-0"
          >
            {subscription?.quotaRemaining ?? 0} kuota
          </button>
        </header>

        {/* Offline Mode Banner */}
        {isOffline && (
          <div
            role="status"
            className="px-4 py-2.5 bg-slate-900 text-amber-200 text-xs font-semibold flex items-center gap-2"
          >
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              Tiada sambungan internet (Mod Luar Talian). Imbasan AI memerlukan internet, tetapi
              anda masih boleh melihat Stok &amp; Buku 555.
            </span>
          </div>
        )}

        {/* Grace Period / Expired Top Alert */}
        {subscription && subscription.status !== 'active' && (
          <div
            className={`px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-3 ${
              subscription.status === 'grace'
                ? 'bg-amber-600 text-white'
                : 'bg-red-600 text-white'
            }`}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {subscription.status === 'grace'
                  ? `Tempoh Ehsan 3 Hari aktif (${subscription.graceDaysLeft} hari lagi). Perbaharui pelan FPX untuk elak imbasan dijeda.`
                  : 'Langganan tamat melepasi tempoh ehsan. Perbaharui pelan FPX untuk sambung imbasan AI.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('billing')}
              className="px-3 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 font-bold shrink-0"
            >
              Perbaharui
            </button>
          </div>
        )}

        <main className="flex-1 max-w-5xl w-full mx-auto p-4 md:p-8 min-w-0">
          {activeTab === 'dashboard' && <DashboardView onNavigate={setActiveTab} />}
          {activeTab === 'scan' && (
            <ScanReceiptView
              isOffline={isOffline}
              onGoToInventory={() => setActiveTab('inventory')}
            />
          )}
          {activeTab === 'inventory' && <InventoryExpiryView />}
          {activeTab === 'buku555' && <Buku555View />}
          {activeTab === 'billing' && <BillingAccountView />}
        </main>
      </div>

      {/* Mobile Bottom Navigation (44px+ touch targets) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 px-1.5 py-1.5 grid grid-cols-5 gap-1"
        aria-label="Navigasi Bawah"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-bold transition ${
                active ? 'text-emerald-800 bg-emerald-50' : 'text-slate-600'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Global Toast — diposisikan di bahagian bawah supaya tidak pernah bertindih dengan butang di atas */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 md:bottom-6 right-4 left-4 md:left-auto md:max-w-sm z-50"
        >
          <div
            className={`rounded-2xl px-4 py-3 shadow-xl border flex items-center justify-between gap-3 text-xs font-semibold ${
              toast.type === 'warning'
                ? 'bg-amber-900 text-amber-50 border-amber-700'
                : toast.type === 'info'
                  ? 'bg-slate-900 text-white border-slate-700'
                  : 'bg-emerald-900 text-emerald-50 border-emerald-700'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={clearToast}
              aria-label="Tutup notifikasi"
              className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg hover:bg-white/10 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
