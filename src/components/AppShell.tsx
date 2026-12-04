'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CreditCard,
  LayoutDashboard,
  Package,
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
  { id: 'scan', label: 'Scan AI', icon: Camera },
  { id: 'inventory', label: 'Stok & Luput', icon: Package },
  { id: 'buku555', label: 'Buku 555', icon: BookOpen },
  { id: 'billing', label: 'Langganan', icon: CreditCard },
];

export function AppShell() {
  const { hydrated, store, subscription, toast, clearToast } = useStore();
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-600 mx-auto animate-pulse" />
          <p className="text-sm font-semibold text-slate-600 mt-3">Memuatkan SnapStok AI v4...</p>
        </div>
      </div>
    );
  }

  if (!store) {
    return <LoginScreen />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row pb-20 md:pb-0">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col bg-white border-r border-slate-200/80 p-5 shrink-0 sticky top-0 h-screen">
        <div className="flex items-center gap-2.5 pb-6 border-b border-slate-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="Logo SnapStok AI"
            className="w-10 h-10 rounded-full shadow-sm object-cover border border-amber-400/50 bg-black"
          />
          <div className="min-w-0">
            <p className="font-extrabold text-slate-900 leading-none">SnapStok AI</p>
            <p className="text-[11px] font-semibold text-emerald-700 mt-1 truncate">
              {store.storeName}
            </p>
          </div>
        </div>

        <nav className="mt-5 space-y-1.5 flex-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-bold transition ${
                  active
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-400">
          SnapStok AI v4 • PWA Kedai Runcit
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="Logo SnapStok AI"
              className="w-9 h-9 rounded-full shadow-xs object-cover border border-amber-400/50 bg-black"
            />
            <div>
              <p className="font-extrabold text-slate-900 text-sm leading-none">SnapStok AI v4</p>
              <p className="text-[11px] text-slate-500 truncate max-w-[180px]">{store.storeName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('billing')}
            className="text-xs font-bold bg-emerald-50 text-emerald-800 px-3 py-1.5 rounded-full"
          >
            {subscription?.quotaRemaining ?? 0} kuota
          </button>
        </header>

        {/* Grace Period / Expired Top Alert */}
        {subscription && subscription.status !== 'active' && (
          <div
            className={`px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-3 ${
              subscription.status === 'grace'
                ? 'bg-amber-500 text-white'
                : 'bg-red-600 text-white'
            }`}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {subscription.status === 'grace'
                  ? `Tempoh Ehsan 3 Hari aktif (${subscription.graceDaysLeft} hari lagi). Perbaharui pelan FPX untuk elak imbasan dijeda.`
                  : 'Langganan telah tamat melepasi tempoh ehsan. Perbaharui pelan FPX untuk sambung imbasan AI.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('billing')}
              className="px-3 py-1 rounded-lg bg-white/20 hover:bg-white/30 font-bold shrink-0"
            >
              Perbaharui
            </button>
          </div>
        )}

        <main className="flex-1 max-w-5xl w-full mx-auto p-4 md:p-8">
          {activeTab === 'dashboard' && <DashboardView onNavigate={setActiveTab} />}
          {activeTab === 'scan' && (
            <ScanReceiptView onGoToInventory={() => setActiveTab('inventory')} />
          )}
          {activeTab === 'inventory' && <InventoryExpiryView />}
          {activeTab === 'buku555' && <Buku555View />}
          {activeTab === 'billing' && <BillingAccountView />}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 px-2 py-1.5 grid grid-cols-5 gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-bold transition ${
                active ? 'text-emerald-700 bg-emerald-50' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Global Toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:max-w-sm z-50">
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
              className="p-1 rounded-lg hover:bg-white/10 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
