'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Edit3,
  FileSpreadsheet,
  Minus,
  PackagePlus,
  Plus,
  Printer,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { formatDateMY, formatRM, getExpiryInfo } from '@/lib/utils';
import { printReportAsPdf, shareOrDownloadCsvForGoogleDrive } from '@/lib/google-export';
import { InventoryItem } from '@/types';

type ExpiryFilter = 'all' | 'expired' | 'critical' | 'warning';

export function InventoryExpiryView() {
  const {
    store,
    inventory,
    expiryThresholds,
    setExpiryThresholds,
    addInventoryItem,
    updateInventoryItem,
    deleteInventoryItem,
    showToast,
  } = useStore();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ExpiryFilter>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showThresholdBox, setShowThresholdBox] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

  // Threshold draft
  const [critDraft, setCritDraft] = useState(expiryThresholds.criticalDays);
  const [warnDraft, setWarnDraft] = useState(expiryThresholds.warningDays);

  // Manual add form state
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('Barangan Runcit');
  const [supplierName, setSupplierName] = useState('');
  const [cartonQty, setCartonQty] = useState(1);
  const [unitsPerCarton, setUnitsPerCarton] = useState(24);
  const [unitLabel, setUnitLabel] = useState('pek');
  const [cartonCost, setCartonCost] = useState(48);
  const [sellingPrice, setSellingPrice] = useState(2.5);
  const [expiryDate, setExpiryDate] = useState('');
  const [formError, setFormError] = useState('');

  // Edit modal state
  const [editName, setEditName] = useState('');
  const [editSellingPrice, setEditSellingPrice] = useState('');
  const [editUnitCost, setEditUnitCost] = useState('');
  const [editExpiry, setEditExpiry] = useState('');

  const counts = useMemo(() => {
    let expired = 0;
    let critical = 0;
    let warning = 0;
    for (const item of inventory) {
      const info = getExpiryInfo(
        item.expiryDate,
        expiryThresholds.criticalDays,
        expiryThresholds.warningDays
      );
      if (info.status === 'expired') expired++;
      else if (info.status === 'critical') critical++;
      else if (info.status === 'warning') warning++;
    }
    return { all: inventory.length, expired, critical, warning };
  }, [inventory, expiryThresholds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      const matchesSearch =
        !q ||
        item.productName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.supplierName.toLowerCase().includes(q);
      if (!matchesSearch) return false;

      if (filter === 'all') return true;
      const exp = getExpiryInfo(
        item.expiryDate,
        expiryThresholds.criticalDays,
        expiryThresholds.warningDays
      );
      return exp.status === filter;
    });
  }, [inventory, search, filter, expiryThresholds]);

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!productName.trim()) {
      setFormError('Sila masukkan nama produk.');
      return;
    }
    if (cartonQty < 1 || unitsPerCarton < 1) {
      setFormError('Bilangan karton dan unit per karton mestilah sekurang-kurangnya 1.');
      return;
    }
    if (cartonCost < 0 || sellingPrice < 0) {
      setFormError('Harga kos dan harga jual tidak boleh bernilai negatif.');
      return;
    }

    const totalUnits = Math.round(cartonQty) * Math.round(unitsPerCarton);
    const unitCost = Number(((cartonCost * cartonQty) / totalUnits).toFixed(2));
    addInventoryItem({
      productName: productName.trim(),
      category,
      supplierName: supplierName.trim() || 'Pembekal Kedai',
      cartonQty: Math.round(cartonQty),
      unitsPerCarton: Math.round(unitsPerCarton),
      totalUnits,
      unitLabel: unitLabel.trim() || 'unit',
      cartonCost,
      unitCost,
      sellingPrice,
      expiryDate,
      lowStockThreshold: Math.max(5, Math.round(unitsPerCarton * 0.25)),
    });
    setProductName('');
    setSupplierName('');
    setExpiryDate('');
    setShowAddModal(false);
  };

  const openEditModal = (item: InventoryItem) => {
    setEditingItem(item);
    setEditName(item.productName);
    setEditUnitCost(item.unitCost.toFixed(2));
    setEditSellingPrice(item.sellingPrice.toFixed(2));
    setEditExpiry(item.expiryDate || '');
  };

  const handleEditSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editName.trim()) return;
    const cost = Math.max(0, Number(editUnitCost) || 0);
    const sell = Math.max(0, Number(editSellingPrice) || 0);
    updateInventoryItem(editingItem.id, {
      productName: editName.trim(),
      unitCost: Number(cost.toFixed(2)),
      sellingPrice: Number(sell.toFixed(2)),
      expiryDate: editExpiry,
    });
    showToast(`Produk "${editName.trim()}" berjaya dikemas kini.`, 'success');
    setEditingItem(null);
  };

  const buildExportData = () => {
    const headers = [
      'Nama Produk',
      'Kategori',
      'Pembekal',
      'Karton',
      'Unit/Karton',
      'Baki Unit',
      'Label Unit',
      'Kos Seunit (RM)',
      'Harga Jual (RM)',
      'Tarikh Luput',
    ];
    const rows = inventory.map((item) => [
      item.productName,
      item.category,
      item.supplierName,
      item.cartonQty,
      item.unitsPerCarton,
      item.totalUnits,
      item.unitLabel,
      item.unitCost.toFixed(2),
      item.sellingPrice.toFixed(2),
      item.expiryDate || '-',
    ]);
    return { headers, rows };
  };

  const handleExportToGoogleDrive = async () => {
    if (inventory.length === 0) {
      showToast('Tiada stok untuk dieksport buat masa ini.', 'info');
      return;
    }
    const { headers, rows } = buildExportData();
    const today = new Date().toISOString().slice(0, 10);
    const mode = await shareOrDownloadCsvForGoogleDrive({
      fileName: `SnapStok_Stok_${today}.csv`,
      title: `Senarai Stok ${store?.storeName || 'Kedai Runcit'}`,
      headers,
      rows,
    });
    showToast(
      mode === 'shared'
        ? 'Pilih Google Drive atau Google Sheets pada telefon anda untuk simpan stok.'
        : 'Fail Excel/CSV stok dimuat turun — sedia dibuka dalam Google Sheets / Excel.',
      'success'
    );
  };

  const handlePrintPdf = () => {
    if (inventory.length === 0) {
      showToast('Tiada stok untuk dicetak sebagai PDF.', 'info');
      return;
    }
    const { headers, rows } = buildExportData();
    const ok = printReportAsPdf({
      title: `Laporan Stok — ${store?.storeName || 'Kedai Runcit'}`,
      subtitle: `Dijana pada ${formatDateMY(new Date().toISOString())} • Jumlah ${inventory.length} SKU`,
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
            Stok Runcit &amp; Pengesan Tarikh Luput
          </h1>
          <p className="text-sm text-slate-600">
            Pantau baki unit runcit, kos seunit dan amaran barang hampir luput.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleExportToGoogleDrive()}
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
            onClick={() => setShowAddModal(true)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
          >
            <PackagePlus className="w-4 h-4" />
            <span>Tambah Stok</span>
          </button>
        </div>
      </div>

      {/* Search + Filters + Custom Expiry Threshold Toggle */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari produk atau pembekal..."
              aria-label="Cari produk atau pembekal"
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setCritDraft(expiryThresholds.criticalDays);
              setWarnDraft(expiryThresholds.warningDays);
              setShowThresholdBox((v) => !v);
            }}
            aria-label="Tetapan hari amaran tarikh luput"
            className="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden sm:inline">Tetapan Luput</span>
          </button>
        </div>

        {/* Customizable Expiry Warning Days */}
        {showThresholdBox && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-end gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Had Kritikal (hari)</label>
              <input
                type="number"
                min={1}
                max={90}
                value={critDraft}
                onChange={(e) => setCritDraft(Number(e.target.value))}
                className="w-24 min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Had Amaran (hari)</label>
              <input
                type="number"
                min={2}
                max={365}
                value={warnDraft}
                onChange={(e) => setWarnDraft(Number(e.target.value))}
                className="w-24 min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white font-bold"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setExpiryThresholds({ criticalDays: critDraft, warningDays: warnDraft });
                setShowThresholdBox(false);
              }}
              className="min-h-[40px] px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              Simpan Tetapan
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-2 text-xs font-bold">
          {(
            [
              { id: 'all', label: `Semua (${counts.all})`, active: 'bg-slate-900 text-white' },
              {
                id: 'expired',
                label: `Tamat Tempoh (${counts.expired})`,
                active: 'bg-red-600 text-white',
              },
              {
                id: 'critical',
                label: `Kritikal ≤ ${expiryThresholds.criticalDays} Hari (${counts.critical})`,
                active: 'bg-orange-600 text-white',
              },
              {
                id: 'warning',
                label: `Amaran ≤ ${expiryThresholds.warningDays} Hari (${counts.warning})`,
                active: 'bg-amber-600 text-white',
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-full transition ${
                filter === tab.id ? tab.active : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Cards / Empty States */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-800">
            {filter === 'all'
              ? 'Tiada produk ditemui.'
              : filter === 'expired'
                ? 'Bagus! Tiada produk yang tamat tempoh.'
                : filter === 'critical'
                  ? `Tiada produk kritikal dalam tempoh ${expiryThresholds.criticalDays} hari.`
                  : `Tiada produk amaran dalam tempoh ${expiryThresholds.warningDays} hari.`}
          </p>
          <p className="text-xs text-slate-600">
            Cuba ubah kata carian atau imbas resit pembekal di tab Imbas AI.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const exp = getExpiryInfo(
              item.expiryDate,
              expiryThresholds.criticalDays,
              expiryThresholds.warningDays
            );
            const expBadge =
              exp.status === 'expired'
                ? 'bg-red-100 text-red-800 border-red-200'
                : exp.status === 'critical'
                  ? 'bg-orange-100 text-orange-800 border-orange-200'
                  : exp.status === 'warning'
                    ? 'bg-amber-100 text-amber-900 border-amber-200'
                    : exp.status === 'safe'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200';

            const isLowStock = item.totalUnits <= item.lowStockThreshold;

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-slate-900 text-sm">{item.productName}</h3>
                      {item.isDemo && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                          DEMO
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {item.category} • {item.supplierName}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label={`Sunting ${item.productName}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteInventoryItem(item.id)}
                      aria-label={`Padam ${item.productName}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Carton-to-Unit & Pricing */}
                <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-2.5 text-xs">
                  <div>
                    <p className="text-slate-600">Asal Karton</p>
                    <p className="font-bold text-slate-900">
                      {item.cartonQty} ctn &times; {item.unitsPerCarton}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-600">Kos Seunit</p>
                    <p className="font-bold text-slate-900">{formatRM(item.unitCost)}</p>
                  </div>
                  <div>
                    <p className="text-slate-600">Harga Jual</p>
                    <p className="font-bold text-emerald-800">{formatRM(item.sellingPrice)}</p>
                  </div>
                </div>

                {/* Expiry & Unit Stepper */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border ${expBadge}`}
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>
                      {exp.label}
                      {item.expiryDate ? ` (${formatDateMY(item.expiryDate)})` : ''}
                    </span>
                  </span>

                  <div className="flex items-center gap-2">
                    {isLowStock && (
                      <span className="text-xs font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded-full">
                        Stok Rendah
                      </span>
                    )}
                    <div className="inline-flex items-center gap-1.5 bg-slate-100 rounded-xl p-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateInventoryItem(item.id, {
                            totalUnits: Math.max(0, item.totalUnits - 1),
                          })
                        }
                        className="w-9 h-9 rounded-lg bg-white hover:bg-slate-200 flex items-center justify-center text-slate-800 shadow-xs"
                        aria-label={`Kurangkan 1 unit ${item.productName}`}
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="px-2 text-xs font-extrabold text-slate-900 min-w-[56px] text-center">
                        {item.totalUnits} {item.unitLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateInventoryItem(item.id, {
                            totalUnits: item.totalUnits + 1,
                          })
                        }
                        className="w-9 h-9 rounded-lg bg-white hover:bg-emerald-100 flex items-center justify-center text-emerald-700 shadow-xs"
                        aria-label={`Tambah 1 unit ${item.productName}`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Manual Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-slate-900">Tambah Stok Manual</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Tutup"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-3 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-semibold">
                {formError}
              </div>
            )}

            <form onSubmit={handleManualAdd} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Produk
                </label>
                <input
                  type="text"
                  required
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Contoh: Beras Jati Super 10kg"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option>Barangan Runcit</option>
                    <option>Minuman</option>
                    <option>Makanan Segera</option>
                    <option>Barangan Dapur</option>
                    <option>Roti &amp; Bakeri</option>
                    <option>Penjagaan Diri</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Label Unit
                  </label>
                  <input
                    type="text"
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                    placeholder="pek / tin / kotak"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bilangan Karton
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={cartonQty}
                    onChange={(e) => setCartonQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Unit Per Karton
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={unitsPerCarton}
                    onChange={(e) => setUnitsPerCarton(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kos 1 Karton (RM)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={cartonCost}
                    onChange={(e) => setCartonCost(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Harga Jual Seunit (RM)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tarikh Luput (Pilihan)
                </label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold mt-2 transition"
              >
                Simpan ke Stok ({cartonQty * unitsPerCarton} {unitLabel})
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-slate-900">Sunting Produk</h2>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="Tutup"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditSave} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Produk
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kos Seunit (RM)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={editUnitCost}
                    onChange={(e) => setEditUnitCost(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Harga Jual (RM)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    value={editSellingPrice}
                    onChange={(e) => setEditSellingPrice(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-300 font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tarikh Luput
                </label>
                <input
                  type="date"
                  value={editExpiry}
                  onChange={(e) => setEditExpiry(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold mt-2 transition"
              >
                Simpan Perubahan
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
