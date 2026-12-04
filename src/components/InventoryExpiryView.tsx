'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  FileSpreadsheet,
  Minus,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { formatDateMY, formatRM, getExpiryInfo } from '@/lib/utils';
import { shareOrDownloadCsvForGoogleDrive } from '@/lib/google-export';

type ExpiryFilter = 'all' | 'expired' | 'critical' | 'warning';

export function InventoryExpiryView() {
  const { store, inventory, addInventoryItem, updateInventoryItem, deleteInventoryItem, showToast } =
    useStore();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ExpiryFilter>('all');
  const [showAddModal, setShowAddModal] = useState(false);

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

  const counts = useMemo(() => {
    let expired = 0;
    let critical = 0;
    let warning = 0;
    for (const item of inventory) {
      const info = getExpiryInfo(item.expiryDate);
      if (info.status === 'expired') expired++;
      else if (info.status === 'critical') critical++;
      else if (info.status === 'warning') warning++;
    }
    return { all: inventory.length, expired, critical, warning };
  }, [inventory]);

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
      const exp = getExpiryInfo(item.expiryDate);
      return exp.status === filter;
    });
  }, [inventory, search, filter]);

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const totalUnits = Math.max(1, cartonQty) * Math.max(1, unitsPerCarton);
    const unitCost = Number(((cartonCost * cartonQty) / totalUnits).toFixed(2));
    addInventoryItem({
      productName: productName.trim(),
      category,
      supplierName: supplierName.trim() || 'Pembekal Kedai',
      cartonQty,
      unitsPerCarton,
      totalUnits,
      unitLabel,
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

  const handleExportToGoogleDrive = async () => {
    if (inventory.length === 0) {
      showToast('Tiada stok untuk dieksport buat masa ini.', 'info');
      return;
    }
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
        : 'Fail CSV stok dimuat turun — sedia dibuka dalam Google Sheets / Drive anda.',
      'success'
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Stok Runcit &amp; Pengesan Tarikh Luput
          </h1>
          <p className="text-sm text-slate-500">
            Pantau baki unit runcit, kos seunit dan amaran barang hampir luput.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleExportToGoogleDrive()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Google Drive / Sheets Saya</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition"
          >
            <PackagePlus className="w-4 h-4" />
            <span>Tambah Stok</span>
          </button>
        </div>
      </div>

      {/* Filter Pills + Search */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama produk, kategori atau pembekal..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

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
                label: `Kritikal ≤ 7 Hari (${counts.critical})`,
                active: 'bg-orange-600 text-white',
              },
              {
                id: 'warning',
                label: `Amaran ≤ 30 Hari (${counts.warning})`,
                active: 'bg-amber-500 text-white',
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-full transition ${
                filter === tab.id ? tab.active : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center text-slate-500 text-sm">
          Tiada produk ditemui untuk tapisan ini.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const exp = getExpiryInfo(item.expiryDate);
            const expBadge =
              exp.status === 'expired'
                ? 'bg-red-100 text-red-700 border-red-200'
                : exp.status === 'critical'
                  ? 'bg-orange-100 text-orange-700 border-orange-200'
                  : exp.status === 'warning'
                    ? 'bg-amber-100 text-amber-800 border-amber-200'
                    : exp.status === 'safe'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-500 border-slate-200';

            const isLowStock = item.totalUnits <= item.lowStockThreshold;

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-slate-900 text-sm">{item.productName}</h3>
                      {item.isDemo && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          DEMO
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.category} • {item.supplierName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteInventoryItem(item.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                    title="Padam produk"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Carton-to-Unit & Pricing */}
                <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-2.5 text-xs">
                  <div>
                    <p className="text-slate-500">Asal Karton</p>
                    <p className="font-bold text-slate-800">
                      {item.cartonQty} ctn &times; {item.unitsPerCarton}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Kos Seunit</p>
                    <p className="font-bold text-slate-800">{formatRM(item.unitCost)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Harga Jual</p>
                    <p className="font-bold text-emerald-700">{formatRM(item.sellingPrice)}</p>
                  </div>
                </div>

                {/* Expiry & Unit Stepper */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border ${expBadge}`}
                    >
                      <CalendarClock className="w-3 h-3" />
                      <span>
                        {exp.label}
                        {item.expiryDate ? ` (${formatDateMY(item.expiryDate)})` : ''}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isLowStock && (
                      <span className="text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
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
                        className="w-7 h-7 rounded-lg bg-white hover:bg-slate-200 flex items-center justify-center text-slate-700 shadow-xs"
                        aria-label="Kurangkan 1 unit"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2 text-xs font-extrabold text-slate-900 min-w-[54px] text-center">
                        {item.totalUnits} {item.unitLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateInventoryItem(item.id, {
                            totalUnits: item.totalUnits + 1,
                          })
                        }
                        className="w-7 h-7 rounded-lg bg-white hover:bg-emerald-100 flex items-center justify-center text-emerald-700 shadow-xs"
                        aria-label="Tambah 1 unit"
                      >
                        <Plus className="w-3.5 h-3.5" />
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
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-slate-900">Tambah Stok Manual</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleManualAdd} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Produk
                </label>
                <input
                  type="text"
                  required
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Contoh: Beras Jati Super 10kg"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Kategori
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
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
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Label Unit
                  </label>
                  <input
                    type="text"
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                    placeholder="pek / tin / kotak"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Bilangan Karton
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={cartonQty}
                    onChange={(e) => setCartonQty(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Unit Per Karton
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={unitsPerCarton}
                    onChange={(e) => setUnitsPerCarton(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Kos 1 Karton (RM)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={cartonCost}
                    onChange={(e) => setCartonCost(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Harga Jual Seunit (RM)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tarikh Luput (Pilihan)
                </label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold mt-2 transition"
              >
                Simpan ke Stok ({cartonQty * unitsPerCarton} {unitLabel})
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
