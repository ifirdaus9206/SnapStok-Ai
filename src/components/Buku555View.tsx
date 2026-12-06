'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  MessageCircle,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import {
  buildWhatsAppReminderUrl,
  formatDateMY,
  formatRM,
  isValidMalaysiaPhone,
} from '@/lib/utils';
import { printReportAsPdf } from '@/lib/google-export';
import { GoogleSheetsExportModal } from '@/components/GoogleSheetsExportModal';
import { Buku555Entry } from '@/types';

export function Buku555View() {
  const {
    store,
    buku555,
    addBuku555Entry,
    recordBuku555Payment,
    markBuku555Reminded,
    deleteBuku555Entry,
    showToast,
  } = useStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unpaid' | 'paid'>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [payingEntry, setPayingEntry] = useState<Buku555Entry | null>(null);

  // Add form state
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [addError, setAddError] = useState('');

  // Payment modal state
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Tunai');
  const [payNote, setPayNote] = useState('');

  const summary = useMemo(() => {
    const totalOwed = buku555.reduce(
      (sum, e) => sum + Math.max(0, e.totalAmount - e.paidAmount),
      0
    );
    const totalCollected = buku555.reduce((sum, e) => sum + e.paidAmount, 0);
    return { totalOwed, totalCollected };
  }, [buku555]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return buku555.filter((entry) => {
      const matchesQ =
        !q ||
        entry.customerName.toLowerCase().includes(q) ||
        entry.customerPhone.includes(q) ||
        entry.notes.toLowerCase().includes(q);
      if (!matchesQ) return false;
      if (statusFilter === 'unpaid') return entry.status !== 'paid';
      if (statusFilter === 'paid') return entry.status === 'paid';
      return true;
    });
  }, [buku555, search, statusFilter]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    const amt = Number(totalAmount);
    if (!customerName.trim()) {
      setAddError('Sila masukkan nama pelanggan.');
      return;
    }
    if (!isValidMalaysiaPhone(customerPhone)) {
      setAddError('Sila masukkan nombor telefon Malaysia yang sah (contoh: 0123456789).');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setAddError('Jumlah hutang mestilah melebihi RM 0.00.');
      return;
    }

    addBuku555Entry({
      customerName,
      customerPhone,
      notes,
      totalAmount: Number(amt.toFixed(2)),
      dueDate,
    });
    setCustomerName('');
    setCustomerPhone('');
    setNotes('');
    setTotalAmount('');
    setDueDate('');
    setShowAddModal(false);
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingEntry) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const remaining = Math.max(0, payingEntry.totalAmount - payingEntry.paidAmount);
    if (amt > remaining) {
      showToast(
        `Bayaran melebihi baki — direkodkan penuh sebanyak ${formatRM(remaining)} (Lunas).`,
        'info'
      );
    }
    recordBuku555Payment(payingEntry.id, Math.min(amt, remaining), payMethod, payNote);
    setPayingEntry(null);
    setPayAmount('');
    setPayNote('');
  };

  const handleWhatsAppRemind = (entry: Buku555Entry) => {
    if (!isValidMalaysiaPhone(entry.customerPhone)) {
      showToast('Nombor telefon pelanggan tidak sah untuk pautan WhatsApp.', 'warning');
      return;
    }
    const balance = Math.max(0, entry.totalAmount - entry.paidAmount);
    const url = buildWhatsAppReminderUrl({
      phone: entry.customerPhone,
      customerName: entry.customerName,
      storeName: store?.storeName || 'Kedai Runcit',
      balance,
      notes: entry.notes,
    });
    markBuku555Reminded(entry.id);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const buildExportData = () => {
    const headers = [
      'Nama Pelanggan',
      'No Telefon',
      'Catatan',
      'Jumlah Hutang (RM)',
      'Sudah Bayar (RM)',
      'Baki (RM)',
      'Status',
      'Tarikh Janji Bayar',
    ];
    const rows = buku555.map((e) => [
      e.customerName,
      e.customerPhone,
      e.notes,
      e.totalAmount.toFixed(2),
      e.paidAmount.toFixed(2),
      Math.max(0, e.totalAmount - e.paidAmount).toFixed(2),
      e.status === 'paid' ? 'Lunas' : e.status === 'partial' ? 'Separa' : 'Belum Bayar',
      e.dueDate || '-',
    ]);
    return { headers, rows };
  };

  const handleExportBuku555 = () => {
    if (buku555.length === 0) {
      showToast('Tiada rekod Buku 555 untuk dieksport.', 'info');
      return;
    }
    setShowExportModal(true);
  };

  const handlePrintPdf = () => {
    if (buku555.length === 0) {
      showToast('Tiada rekod Buku 555 untuk dicetak sebagai PDF.', 'info');
      return;
    }
    const { headers, rows } = buildExportData();
    const ok = printReportAsPdf({
      title: `Laporan Digital Buku 555 — ${store?.storeName || 'Kedai Runcit'}`,
      subtitle: `Dijana pada ${formatDateMY(new Date().toISOString())} • Belum Dikutip: ${formatRM(
        summary.totalOwed
      )} • Sudah Dikutip: ${formatRM(summary.totalCollected)}`,
      headers,
      rows,
    });
    if (!ok) {
      showToast('Sila benarkan tetingkap pop-up untuk mencetak atau simpan PDF.', 'warning');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Digital Buku 555 &amp; WhatsApp 1-Klik
          </h1>
          <p className="text-sm text-slate-600">
            Catat hutang pelanggan dengan kemas dan hantar peringatan mesra melalui WhatsApp.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleExportBuku555()}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Excel / Sheets</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold transition"
          >
            <Printer className="w-4 h-4" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAddError('');
              setShowAddModal(true);
            }}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Hutang</span>
          </button>
        </div>
      </div>

      {/* Color-blind Accessible Summary Cards (Icons + Labels + High Contrast) */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-red-200/80 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700">Jumlah Belum Dikutip</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-800">
              <Clock className="w-3 h-3" />
              <span>Tunggakan</span>
            </span>
          </div>
          <p className="text-2xl font-extrabold text-red-700 mt-2">
            {formatRM(summary.totalOwed)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700">Jumlah Sudah Dikutip</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              <CheckCircle2 className="w-3 h-3" />
              <span>Lunas</span>
            </span>
          </div>
          <p className="text-2xl font-extrabold text-emerald-800 mt-2">
            {formatRM(summary.totalCollected)}
          </p>
        </div>
      </div>

      {/* PDPA Note */}
      <div className="bg-slate-100/80 border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs text-slate-700">
        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
        <span>
          <strong>Notis PDPA:</strong> Nombor telefon pelanggan hanya digunakan untuk membuka
          peringatan WhatsApp terus dari telefon anda.
        </span>
      </div>

      {/* Search + Filter */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau no. telefon..."
            aria-label="Cari nama pelanggan atau nombor telefon"
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <div className="flex gap-2 text-xs font-bold">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'unpaid', label: 'Belum Lunas' },
              { id: 'paid', label: 'Sudah Lunas' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-full transition ${
                statusFilter === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ledger List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-1.5">
          <p className="text-sm font-bold text-slate-800">
            {statusFilter === 'unpaid'
              ? 'Tiada hutang tertunggak buat masa ini.'
              : statusFilter === 'paid'
                ? 'Belum ada rekod yang sudah lunas.'
                : 'Tiada rekod Buku 555 ditemui.'}
          </p>
          <p className="text-xs text-slate-600">
            Klik &ldquo;Catat Hutang&rdquo; untuk menambah rekod pelanggan baharu.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((entry) => {
            const balance = Math.max(0, entry.totalAmount - entry.paidAmount);
            const isPaid = entry.status === 'paid';

            return (
              <div
                key={entry.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-slate-900">{entry.customerName}</h3>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                          isPaid
                            ? 'bg-emerald-100 text-emerald-800'
                            : entry.status === 'partial'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {isPaid
                          ? '✓ Lunas'
                          : entry.status === 'partial'
                            ? '◷ Bayar Separa'
                            : '• Belum Bayar'}
                      </span>
                      {entry.isDemo && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                          DEMO
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {entry.customerPhone}
                      {entry.dueDate ? ` • Janji bayar: ${formatDateMY(entry.dueDate)}` : ''}
                    </p>
                    {entry.notes && (
                      <p className="text-xs text-slate-700 mt-1.5 bg-slate-50 px-2.5 py-1.5 rounded-lg inline-block">
                        {entry.notes}
                      </p>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-xs text-slate-600">Baki</p>
                    <p
                      className={`text-lg font-extrabold ${
                        isPaid ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {formatRM(balance)}
                    </p>
                    <p className="text-xs text-slate-600">Jumlah {formatRM(entry.totalAmount)}</p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap gap-2">
                    {!isPaid && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleWhatsAppRemind(entry)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1f9d55] hover:bg-[#198748] text-white text-xs font-bold shadow-xs transition"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>WhatsApp 1-Klik</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPayingEntry(entry);
                            setPayAmount(balance.toFixed(2));
                          }}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                        >
                          <Wallet className="w-4 h-4" />
                          <span>Terima Bayaran</span>
                        </button>
                      </>
                    )}
                    {isPaid && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Hutang telah selesai dibayar</span>
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteBuku555Entry(entry.id)}
                    aria-label={`Padam rekod ${entry.customerName}`}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Hutang Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-slate-900">Catat Buku 555 Baharu</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Tutup"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {addError && (
              <div className="mb-3 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-semibold">
                {addError}
              </div>
            )}
            <form onSubmit={handleAddSubmit} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Pelanggan
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Contoh: Pak Abu Taman Melati"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  No. WhatsApp Pelanggan
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="0123456789"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jumlah Hutang (RM)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.10"
                    required
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(e.target.value)}
                    placeholder="45.50"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tarikh Janji Bayar
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Senarai Barang / Catatan
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Beras 5kg, telur 1 papan, minyak masak"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold mt-2 transition"
              >
                Simpan Rekod Hutang
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Receive Payment Modal */}
      {payingEntry && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-slate-900">Terima Bayaran Hutang</h2>
              <button
                type="button"
                onClick={() => setPayingEntry(null)}
                aria-label="Tutup"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 mb-4">
              Pelanggan: <strong className="text-slate-900">{payingEntry.customerName}</strong> •
              Baki semasa:{' '}
              <strong className="text-red-700">
                {formatRM(Math.max(0, payingEntry.totalAmount - payingEntry.paidAmount))}
              </strong>
            </p>
            <form onSubmit={handlePaymentSubmit} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jumlah Bayaran (RM)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.10"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kaedah Bayaran
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option>Tunai</option>
                  <option>DuitNow QR</option>
                  <option>Pindahan Bank</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan (Pilihan)
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Contoh: Bayar separuh dahulu"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold mt-2 transition"
              >
                Sahkan Bayaran
              </button>
            </form>
          </div>
        </div>
      )}

      {showExportModal && (() => {
        const { headers, rows } = buildExportData();
        const today = new Date().toISOString().slice(0, 10);
        return (
          <GoogleSheetsExportModal
            open={showExportModal}
            title={`Simpan Buku 555 — ${store?.storeName || 'Kedai Runcit'}`}
            fileName={`SnapStok_Buku555_${today}.csv`}
            headers={headers}
            rows={rows}
            onClose={() => setShowExportModal(false)}
            onNotify={showToast}
          />
        );
      })()}
    </div>
  );
}
