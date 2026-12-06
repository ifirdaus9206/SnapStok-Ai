'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Bell,
  CalendarClock,
  Edit3,
  FileSpreadsheet,
  Minus,
  PackagePlus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { formatDateMY, formatRM, getExpiryInfo } from '@/lib/utils';
import {
  calculateAutoSellingPrice,
  getProfitMetrics,
  ROUNDING_LABELS,
  RoundingMode,
  UNIT_OPTIONS,
} from '@/lib/pricing';
import { printReportAsPdf } from '@/lib/google-export';
import { ExpiryPackageModal } from '@/components/ExpiryPackageModal';
import { CsvImportModal } from '@/components/CsvImportModal';
import { GoogleSheetsExportModal } from '@/components/GoogleSheetsExportModal';
import { InventoryItem } from '@/types';

type InventoryFilter =
  | 'all'
  | 'expired'
  | 'critical'
  | 'warning'
  | 'missing_date'
  | 'price_changed'
  | 'archived';

export function InventoryExpiryView() {
  const {
    store,
    subscription,
    inventory,
    expiryThresholds,
    pricingSettings,
    setExpiryThresholds,
    setPricingSettings,
    addInventoryItem,
    bulkImportInventoryItems,
    updateInventoryItem,
    deleteInventoryItem,
    archiveZeroStockItems,
    deductScanQuotaOnly,
    showToast,
  } = useStore();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<InventoryFilter>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showSettingsBox, setShowSettingsBox] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [expiryModalItem, setExpiryModalItem] = useState<InventoryItem | null>(null);
  const [marginEditingItemId, setMarginEditingItemId] = useState<string | null>(null);
  const [customMarginDraft, setCustomMarginDraft] = useState('');

  // Settings drafts (string supaya boleh padam angka dengan bebas tanpa tersekat di 1)
  const [critDraft, setCritDraft] = useState(String(expiryThresholds.criticalDays));
  const [warnDraft, setWarnDraft] = useState(String(expiryThresholds.warningDays));
  const [marginDraft, setMarginDraft] = useState(String(pricingSettings.defaultMarginPct));
  const [roundDraft, setRoundDraft] = useState<RoundingMode>(pricingSettings.roundingMode);
  const [lowStockDraft, setLowStockDraft] = useState(String(pricingSettings.lowStockThreshold));

  // Manual add form state
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('Barangan Runcit');
  const [supplierName, setSupplierName] = useState('');
  const [cartonQty, setCartonQty] = useState(1);
  const [unitsPerCarton, setUnitsPerCarton] = useState(24);
  const [unitLabel, setUnitLabel] = useState('pek');
  const [cartonCost, setCartonCost] = useState('');
  const [manualSellInput, setManualSellInput] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [noExpiry, setNoExpiry] = useState(false);
  const [formError, setFormError] = useState('');

  // Edit modal state (includes Carton-to-Unit + Per-Product Margin % + Manual/Auto price override!)
  const [editName, setEditName] = useState('');
  const [editUnitLabel, setEditUnitLabel] = useState('unit');
  const [editCartonQty, setEditCartonQty] = useState('1');
  const [editUnitsPerCarton, setEditUnitsPerCarton] = useState('1');
  const [editCartonCost, setEditCartonCost] = useState('');
  const [editMarginPct, setEditMarginPct] = useState(String(pricingSettings.defaultMarginPct));
  const [editSellingPrice, setEditSellingPrice] = useState('');
  const [editIsManual, setEditIsManual] = useState(false);
  const [editExpiry, setEditExpiry] = useState('');
  const [editNoExpiry, setEditNoExpiry] = useState(false);
  const [editError, setEditError] = useState('');

  const counts = useMemo(() => {
    let active = 0;
    let expired = 0;
    let critical = 0;
    let warning = 0;
    let missingDate = 0;
    let priceChanged = 0;
    let archived = 0;
    for (const item of inventory) {
      if (item.archived) {
        archived++;
        continue;
      }
      active++;
      if (item.priceChanged) priceChanged++;
      if (item.noExpiry) continue;
      if (!item.expiryDate) {
        missingDate++;
        continue;
      }
      const info = getExpiryInfo(
        item.expiryDate,
        expiryThresholds.criticalDays,
        expiryThresholds.warningDays
      );
      if (info.status === 'expired') expired++;
      else if (info.status === 'critical') critical++;
      else if (info.status === 'warning') warning++;
    }
    return { all: active, expired, critical, warning, missingDate, priceChanged, archived };
  }, [inventory, expiryThresholds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      if (filter === 'archived') {
        if (!item.archived) return false;
      } else if (item.archived) {
        return false;
      }

      const matchesSearch =
        !q ||
        item.productName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.supplierName.toLowerCase().includes(q);
      if (!matchesSearch) return false;

      if (filter === 'all' || filter === 'archived') return true;
      if (filter === 'price_changed') return Boolean(item.priceChanged);
      if (filter === 'missing_date') return !item.noExpiry && !item.expiryDate;
      if (item.noExpiry) return false;
      const exp = getExpiryInfo(
        item.expiryDate,
        expiryThresholds.criticalDays,
        expiryThresholds.warningDays
      );
      return exp.status === filter;
    });
  }, [inventory, search, filter, expiryThresholds]);

  const handleEnableExpiryNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Pelayar ini tidak menyokong notifikasi terus.', 'info');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      const urgentCount = counts.expired + counts.critical + counts.warning;
      new Notification('SnapStok AI — Amaran Tarikh Luput', {
        body:
          urgentCount > 0
            ? `Anda mempunyai ${urgentCount} produk yang tamat tempoh atau hampir luput!`
            : 'Notifikasi aktif! Anda akan dimaklumkan apabila ada stok hampir luput.',
        icon: '/logo.png',
      });
      showToast('Notifikasi tarikh luput telah diaktifkan.', 'success');
    } else {
      showToast('Kebenaran notifikasi tidak diberikan oleh pelayar.', 'warning');
    }
  };

  // Live preview for Manual Add form (HJ-01, HJ-02, HJ-03)
  const addParsedCost = Number(cartonCost);
  const addTotalUnits = Math.max(1, Math.round(cartonQty || 1)) * Math.max(1, Math.round(unitsPerCarton || 1));
  const addUnitCost =
    Number.isFinite(addParsedCost) && addParsedCost > 0
      ? Number(((addParsedCost * Math.max(1, Math.round(cartonQty || 1))) / addTotalUnits).toFixed(2))
      : 0;
  const addAutoSell = calculateAutoSellingPrice(
    addUnitCost,
    pricingSettings.defaultMarginPct,
    pricingSettings.roundingMode
  );

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!productName.trim()) {
      setFormError('Sila masukkan nama produk.');
      return;
    }
    // HJ-02 & HJ-03: Tolak kos RM0, kosong, atau negatif
    if (!cartonCost || !Number.isFinite(addParsedCost) || addParsedCost <= 0) {
      setFormError('Kos 1 karton/unit mestilah melebihi RM 0.00 (tidak boleh sifar atau negatif).');
      return;
    }
    if (cartonQty < 1 || unitsPerCarton < 1) {
      setFormError('Bilangan karton dan unit per karton mestilah sekurang-kurangnya 1.');
      return;
    }

    const isManual = manualSellInput.trim() !== '';
    const finalSell = isManual ? Number(manualSellInput) : addAutoSell;
    if (!Number.isFinite(finalSell) || finalSell <= 0) {
      setFormError('Harga jual mestilah melebihi RM 0.00.');
      return;
    }

    addInventoryItem({
      productName: productName.trim(),
      category,
      supplierName: supplierName.trim() || 'Pembekal Kedai',
      cartonQty: Math.round(cartonQty),
      unitsPerCarton: Math.round(unitsPerCarton),
      totalUnits: addTotalUnits,
      unitLabel,
      cartonCost: Number(addParsedCost.toFixed(2)),
      unitCost: addUnitCost,
      sellingPrice: Number(finalSell.toFixed(2)),
      isManualPrice: isManual,
      expiryDate: noExpiry ? '' : expiryDate,
      noExpiry,
      lowStockThreshold: pricingSettings.lowStockThreshold,
    });
    setProductName('');
    setSupplierName('');
    setCartonCost('');
    setManualSellInput('');
    setExpiryDate('');
    setNoExpiry(false);
    setShowAddModal(false);
  };

  const applyItemMargin = (item: InventoryItem, nextMarginPct: number) => {
    const cleanedPct = Math.max(0, Math.min(300, Math.round(nextMarginPct)));
    const newSell = calculateAutoSellingPrice(
      item.unitCost,
      cleanedPct,
      pricingSettings.roundingMode
    );
    const didChange = Math.abs(newSell - item.sellingPrice) >= 0.01;
    const prevHist = Array.isArray(item.priceHistory) ? item.priceHistory : [];

    updateInventoryItem(
      item.id,
      {
        marginPct: cleanedPct,
        sellingPrice: newSell,
        isManualPrice: false,
        previousSellingPrice: didChange ? item.sellingPrice : item.previousSellingPrice,
        priceChanged: didChange || item.priceChanged,
        priceHistory: didChange
          ? [
              {
                date: new Date().toISOString(),
                unitCost: item.unitCost,
                sellingPrice: newSell,
                note: `Margin khas ${cleanedPct}%`,
              },
              ...prevHist.slice(0, 9),
            ]
          : prevHist,
      },
      `Tukar margin kepada ${cleanedPct}% (${formatRM(newSell)})`
    );
    setMarginEditingItemId(null);
    setCustomMarginDraft('');
    showToast(
      `Margin "${item.productName}" ditetapkan ke ${cleanedPct}% → Harga Jual ${formatRM(newSell)}.`,
      'success'
    );
  };

  const openEditModal = (item: InventoryItem) => {
    setEditingItem(item);
    setEditError('');
    setEditName(item.productName);
    setEditUnitLabel(item.unitLabel || 'unit');
    setEditCartonQty(String(item.cartonQty || 1));
    setEditUnitsPerCarton(String(item.unitsPerCarton || 1));
    setEditCartonCost(item.cartonCost > 0 ? item.cartonCost.toFixed(2) : item.unitCost.toFixed(2));
    setEditMarginPct(
      String(item.marginPct !== undefined ? item.marginPct : pricingSettings.defaultMarginPct)
    );
    setEditSellingPrice(item.sellingPrice.toFixed(2));
    setEditIsManual(Boolean(item.isManualPrice));
    setEditExpiry(item.expiryDate || '');
    setEditNoExpiry(Boolean(item.noExpiry));
  };

  // Live Carton-to-Unit & Auto Price recalculation inside Edit Modal (HJ-04 & HJ-05)
  const editParsedCartonCost = Number(editCartonCost);
  const editCartonQtyNum = Math.max(1, parseInt(editCartonQty, 10) || 1);
  const editUnitsPerCartonNum = Math.max(1, parseInt(editUnitsPerCarton, 10) || 1);
  const editMarginNum = Math.max(
    0,
    Math.min(300, Number(editMarginPct === '' ? pricingSettings.defaultMarginPct : editMarginPct) || 0)
  );
  const editTotalUnits = editCartonQtyNum * editUnitsPerCartonNum;
  const editComputedUnitCost =
    Number.isFinite(editParsedCartonCost) && editParsedCartonCost > 0
      ? Number(((editParsedCartonCost * editCartonQtyNum) / editTotalUnits).toFixed(2))
      : 0;
  const editComputedAutoSell = calculateAutoSellingPrice(
    editComputedUnitCost,
    editMarginNum,
    pricingSettings.roundingMode
  );

  const handleEditCartonOrCostChange = (
    nextCartonQtyStr: string,
    nextUnitsPerCartonStr: string,
    nextCartonCostStr: string,
    nextMarginStr: string = editMarginPct,
    forceAuto: boolean = false
  ) => {
    setEditCartonQty(nextCartonQtyStr);
    setEditUnitsPerCarton(nextUnitsPerCartonStr);
    setEditCartonCost(nextCartonCostStr);
    setEditMarginPct(nextMarginStr);
    if (forceAuto) setEditIsManual(false);

    // HJ-04: Jika harga bukan manual (atau margin diubah), kira semula harga jual serta-merta!
    if (forceAuto || !editIsManual) {
      const cCost = Number(nextCartonCostStr);
      const cQty = Math.max(1, parseInt(nextCartonQtyStr, 10) || 1);
      const uPerC = Math.max(1, parseInt(nextUnitsPerCartonStr, 10) || 1);
      const mPct = Math.max(0, Math.min(300, Number(nextMarginStr) || 0));
      const tot = cQty * uPerC;
      if (Number.isFinite(cCost) && cCost > 0) {
        const uCost = Number(((cCost * cQty) / tot).toFixed(2));
        const newAuto = calculateAutoSellingPrice(uCost, mPct, pricingSettings.roundingMode);
        setEditSellingPrice(newAuto.toFixed(2));
      }
    }
  };

  const handleEditSave = (e: React.FormEvent) => {
    e.preventDefault();
    setEditError('');
    if (!editingItem || !editName.trim()) {
      setEditError('Nama produk tidak boleh kosong.');
      return;
    }
    if (!Number.isFinite(editParsedCartonCost) || editParsedCartonCost <= 0) {
      setEditError('Kos karton/unit mestilah melebihi RM 0.00.');
      return;
    }
    const finalSell = Number(editSellingPrice);
    if (!Number.isFinite(finalSell) || finalSell <= 0) {
      setEditError('Harga jual mestilah melebihi RM 0.00.');
      return;
    }

    const didChange =
      Math.abs(finalSell - editingItem.sellingPrice) >= 0.01 ||
      Math.abs(editComputedUnitCost - editingItem.unitCost) >= 0.01;
    const prevHist = Array.isArray(editingItem.priceHistory) ? editingItem.priceHistory : [];

    updateInventoryItem(editingItem.id, {
      productName: editName.trim(),
      unitLabel: editUnitLabel,
      cartonQty: editCartonQtyNum,
      unitsPerCarton: editUnitsPerCartonNum,
      totalUnits: editTotalUnits,
      cartonCost: Number(editParsedCartonCost.toFixed(2)),
      unitCost: editComputedUnitCost,
      marginPct: editIsManual ? editingItem.marginPct : editMarginNum,
      sellingPrice: Number(finalSell.toFixed(2)),
      isManualPrice: editIsManual,
      previousSellingPrice: didChange ? editingItem.sellingPrice : editingItem.previousSellingPrice,
      priceChanged: didChange || editingItem.priceChanged,
      priceHistory: didChange
        ? [
            {
              date: new Date().toISOString(),
              unitCost: editComputedUnitCost,
              sellingPrice: Number(finalSell.toFixed(2)),
              note: editIsManual ? 'Sunting manual' : `Auto (${editMarginNum}%)`,
            },
            ...prevHist.slice(0, 9),
          ]
        : prevHist,
      expiryDate: editNoExpiry ? '' : editExpiry,
      noExpiry: editNoExpiry,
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
      'Mod Harga',
      'Untung Seunit (RM)',
      'Tarikh Luput',
    ];
    const rows = inventory.map((item) => {
      const m = getProfitMetrics(item.unitCost, item.sellingPrice);
      return [
        item.productName,
        item.category,
        item.supplierName,
        item.cartonQty,
        item.unitsPerCarton,
        item.totalUnits,
        item.unitLabel,
        item.unitCost.toFixed(2),
        item.sellingPrice.toFixed(2),
        item.isManualPrice ? 'Manual' : 'Auto',
        m.profitRm.toFixed(2),
        item.noExpiry ? 'Tidak Luput' : item.expiryDate || 'Tiada Tarikh',
      ];
    });
    return { headers, rows };
  };

  const handleExportToGoogleDrive = () => {
    if (inventory.length === 0) {
      showToast('Tiada stok untuk dieksport buat masa ini.', 'info');
      return;
    }
    setShowExportModal(true);
  };

  const handlePrintPdf = () => {
    if (inventory.length === 0) {
      showToast('Tiada stok untuk dicetak sebagai PDF.', 'info');
      return;
    }
    const { headers, rows } = buildExportData();
    const ok = printReportAsPdf({
      title: `Laporan Stok — ${store?.storeName || 'Kedai Runcit'}`,
      subtitle: `Dijana pada ${formatDateMY(new Date().toISOString())} • Margin Lalai ${
        pricingSettings.defaultMarginPct
      }% • ${ROUNDING_LABELS[pricingSettings.roundingMode]}`,
      headers,
      rows,
    });
    if (!ok) {
      showToast('Sila benarkan tetingkap pop-up untuk mencetak atau simpan PDF.', 'warning');
    }
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold text-slate-900">
            Stok Runcit &amp; Pengesan Tarikh Luput
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Margin Auto: <strong>{pricingSettings.defaultMarginPct}%</strong> •{' '}
            <strong>
              {pricingSettings.roundingMode === 'nearest_5sen'
                ? 'Bundar 5 Sen (Tunai BNM)'
                : pricingSettings.roundingMode === 'up_10sen'
                  ? 'Bundar Naik 10 Sen'
                  : 'Bundar 1 Sen'}
            </strong>{' '}
            • Ambang Stok Rendah: <strong>&le; {pricingSettings.lowStockThreshold} unit</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowCsvModal(true)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-bold transition"
          >
            <Upload className="w-4 h-4" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExportToGoogleDrive()}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Excel</span>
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
            onClick={() => void handleEnableExpiryNotifications()}
            aria-label="Aktifkan notifikasi tarikh luput"
            title="Aktifkan Notifikasi Luput"
            className="min-h-[44px] px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold inline-flex items-center gap-1"
          >
            <Bell className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={archiveZeroStockItems}
            aria-label="Arkibkan produk 0 stok"
            title="Arkibkan Produk Habis Stok (0 unit)"
            className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
          >
            <Archive className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError('');
              setShowAddModal(true);
            }}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
          >
            <PackagePlus className="w-4 h-4" />
            <span>Tambah Stok</span>
          </button>
        </div>
      </div>

      {/* Search + Filters + Configurable Margin/Rounding/Expiry Settings */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3 min-w-0">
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
              setCritDraft(String(expiryThresholds.criticalDays));
              setWarnDraft(String(expiryThresholds.warningDays));
              setMarginDraft(String(pricingSettings.defaultMarginPct));
              setRoundDraft(pricingSettings.roundingMode);
              setLowStockDraft(String(pricingSettings.lowStockThreshold));
              setShowSettingsBox((v) => !v);
            }}
            aria-label="Tetapan Margin, Pembundaran & Luput"
            className="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Tetapan Harga &amp; Luput</span>
          </button>
        </div>

        {/* Configurable Pricing, Rounding, Low Stock & Expiry Settings Panel */}
        {showSettingsBox && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
            <p className="font-extrabold text-slate-900">
              Tetapan Harga Jual Auto, Pembundaran &amp; Amaran Stok
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Margin Lalai (%)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={marginDraft}
                  onChange={(e) => setMarginDraft(e.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white font-bold"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Peraturan Pembundaran</label>
                <select
                  value={roundDraft}
                  onChange={(e) => setRoundDraft(e.target.value as RoundingMode)}
                  className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white font-semibold"
                >
                  <option value="nearest_5sen">{ROUNDING_LABELS.nearest_5sen}</option>
                  <option value="nearest_1sen">{ROUNDING_LABELS.nearest_1sen}</option>
                  <option value="up_10sen">{ROUNDING_LABELS.up_10sen}</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Ambang Stok Rendah (unit)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={lowStockDraft}
                  onChange={(e) => setLowStockDraft(e.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Luput Kritikal (hari)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={critDraft}
                  onChange={(e) => setCritDraft(e.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Luput Amaran (hari)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={warnDraft}
                  onChange={(e) => setWarnDraft(e.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white font-bold"
                />
              </div>
              <div className="col-span-2 flex items-end">
                <button
                  type="button"
                  onClick={() => {
                    setPricingSettings(
                      {
                        defaultMarginPct: Math.max(0, Math.min(300, parseInt(marginDraft, 10) || 25)),
                        roundingMode: roundDraft,
                        lowStockThreshold: Math.max(1, Math.min(500, parseInt(lowStockDraft, 10) || 5)),
                      },
                      true
                    );
                    setExpiryThresholds({
                      criticalDays: Math.max(1, Math.min(90, parseInt(critDraft, 10) || 7)),
                      warningDays: Math.max(2, Math.min(365, parseInt(warnDraft, 10) || 30)),
                    });
                    setShowSettingsBox(false);
                  }}
                  className="w-full min-h-[40px] px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  Simpan &amp; Kira Semula Harga Auto
                </button>
              </div>
            </div>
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
                label: `Kritikal ≤ ${expiryThresholds.criticalDays}H (${counts.critical})`,
                active: 'bg-orange-600 text-white',
              },
              {
                id: 'warning',
                label: `Amaran ≤ ${expiryThresholds.warningDays}H (${counts.warning})`,
                active: 'bg-amber-600 text-white',
              },
              {
                id: 'missing_date',
                label: `Tiada Tarikh (${counts.missingDate})`,
                active: 'bg-slate-700 text-white',
              },
              {
                id: 'price_changed',
                label: `Harga Berubah (${counts.priceChanged})`,
                active: 'bg-blue-700 text-white',
              },
              {
                id: 'archived',
                label: `Diarkib (${counts.archived})`,
                active: 'bg-slate-600 text-white',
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

      {/* Inventory Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-800">Tiada produk dalam tapisan ini.</p>
          <p className="text-xs text-slate-600">
            Cuba ubah kata carian atau imbas resit pembekal di tab Imbas AI.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4 min-w-0">
          {filtered.map((item) => {
            const exp = item.noExpiry
              ? { status: 'safe' as const, label: 'Tidak Luput' }
              : getExpiryInfo(
                  item.expiryDate,
                  expiryThresholds.criticalDays,
                  expiryThresholds.warningDays
                );
            const expBadge = item.noExpiry
              ? 'bg-slate-100 text-slate-700 border-slate-200'
              : exp.status === 'expired'
                ? 'bg-red-100 text-red-800 border-red-200'
                : exp.status === 'critical'
                  ? 'bg-orange-100 text-orange-800 border-orange-200'
                  : exp.status === 'warning'
                    ? 'bg-amber-100 text-amber-900 border-amber-200'
                    : exp.status === 'safe'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-amber-50 text-amber-900 border-amber-300';

            const isLowStock = item.totalUnits <= pricingSettings.lowStockThreshold;
            const profit = getProfitMetrics(item.unitCost, item.sellingPrice);
            const batchCount = Array.isArray(item.expiryBatches) ? item.expiryBatches.length : 0;

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-col justify-between gap-3 min-w-0"
              >
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {item.productImage && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.productImage}
                        alt={item.productName}
                        className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="font-bold text-slate-900 text-sm break-words">
                          {item.productName}
                        </h3>
                        {item.isDemo && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                            DEMO
                          </span>
                        )}
                        {item.isManualPrice && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                            Manual
                          </span>
                        )}
                        {item.unitCost === 0 && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-800">
                            Perlu Isi Harga
                          </span>
                        )}
                        {batchCount > 1 && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            {batchCount} batch FIFO
                          </span>
                        )}
                        {profit.isLoss && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-red-600 text-white">
                            <AlertTriangle className="w-3 h-3" />
                            <span>JUAL RUGI!</span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 truncate">
                        {item.category} • {item.supplierName}
                      </p>
                    </div>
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

                {/* Carton-to-Unit & Profit Metrics */}
                <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="text-slate-600">Karton → Unit</p>
                    <p className="font-bold text-slate-900">
                      {item.cartonQty} ctn &times; {item.unitsPerCarton}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-slate-600">Kos Seunit</p>
                    <p className="font-bold text-slate-900 tabular-nums">
                      {formatRM(item.unitCost)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-slate-600">Harga Jual</p>
                    <p
                      className={`font-extrabold tabular-nums ${
                        profit.isLoss ? 'text-red-700' : 'text-emerald-800'
                      }`}
                    >
                      {formatRM(item.sellingPrice)}
                    </p>
                  </div>
                </div>

                {/* Gross Profit Line + Inline Per-Product Margin Selector */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span>
                        Untung Kasar:{' '}
                        <strong className={profit.isLoss ? 'text-red-700' : 'text-emerald-800'}>
                          {formatRM(profit.profitRm)} ({profit.marginPct}%)
                        </strong>
                      </span>
                      {item.unitCost > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (marginEditingItemId === item.id) {
                              setMarginEditingItemId(null);
                            } else {
                              setMarginEditingItemId(item.id);
                              setCustomMarginDraft(
                                String(
                                  item.marginPct !== undefined
                                    ? item.marginPct
                                    : pricingSettings.defaultMarginPct
                                )
                              );
                            }
                          }}
                          className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition"
                        >
                          {marginEditingItemId === item.id
                            ? 'Tutup'
                            : `Margin ${item.marginPct ?? pricingSettings.defaultMarginPct}% ✎`}
                        </button>
                      )}
                    </div>
                    {item.previousSellingPrice !== undefined && item.priceChanged && (
                      <span className="text-[11px] font-semibold text-blue-700">
                        Asal: {formatRM(item.previousSellingPrice)}
                      </span>
                    )}
                  </div>

                  {marginEditingItemId === item.id && item.unitCost > 0 && (
                    <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-2.5 space-y-2 text-xs">
                      <p className="font-bold text-emerald-950 text-[11px]">
                        Pilih margin keuntungan khas untuk produk ini:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {[10, 15, 20, 25, 30, 35, 40].map((pct) => {
                          const isSelected =
                            (item.marginPct ?? pricingSettings.defaultMarginPct) === pct &&
                            !item.isManualPrice;
                          return (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => applyItemMargin(item, pct)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
                                isSelected
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white text-slate-800 border border-slate-200 hover:border-emerald-400'
                              }`}
                            >
                              {pct}%
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={customMarginDraft}
                          onChange={(e) =>
                            setCustomMarginDraft(e.target.value.replace(/[^0-9]/g, ''))
                          }
                          placeholder="Taip % sendiri (cth: 28)"
                          className="flex-1 min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white font-bold text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const val = parseInt(customMarginDraft, 10);
                            if (Number.isFinite(val) && val >= 0) {
                              applyItemMargin(item, val);
                            }
                          }}
                          className="min-h-[34px] px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs"
                        >
                          Guna %
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Clickable Expiry Badge (opens AI Package Expiry Scanner + Calendar + FIFO!) & Unit Stepper */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setExpiryModalItem(item)}
                    title="Klik untuk imbas tarikh luput bungkusan atau pilih tarikh"
                    className={`min-h-[36px] inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border hover:opacity-85 transition cursor-pointer ${expBadge}`}
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>
                      {exp.label}
                      {!item.noExpiry && item.expiryDate ? ` (${formatDateMY(item.expiryDate)})` : ' + Isi'}
                    </span>
                  </button>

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
                          updateInventoryItem(
                            item.id,
                            { totalUnits: Math.max(0, item.totalUnits - 1) },
                            'Tolak 1 unit'
                          )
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
                          updateInventoryItem(
                            item.id,
                            { totalUnits: item.totalUnits + 1 },
                            'Tambah 1 unit'
                          )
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

      {/* Manual Add Modal (HJ-01, HJ-02, HJ-03) */}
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
                  placeholder="Contoh: Susu Dutch Lady 200ml"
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
                    Unit Runcit
                  </label>
                  <select
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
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
                    min="0.01"
                    required
                    value={cartonCost}
                    onChange={(e) => setCartonCost(e.target.value)}
                    placeholder="cth: 43.20"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Harga Jual Manual (Pilihan)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0.01"
                    value={manualSellInput}
                    onChange={(e) => setManualSellInput(e.target.value)}
                    placeholder={addAutoSell > 0 ? `Auto: ${addAutoSell.toFixed(2)}` : 'Auto'}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-300"
                  />
                </div>
              </div>

              {addUnitCost > 0 && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                  Kos Seunit Runcit: <strong>{formatRM(addUnitCost)}</strong> • Harga Jual Auto (
                  {pricingSettings.defaultMarginPct}%): <strong>{formatRM(addAutoSell)}</strong>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={noExpiry}
                  onChange={(e) => setNoExpiry(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600"
                />
                <span>Produk tidak luput (cth: tisu, barangan bukan makanan)</span>
              </label>

              {!noExpiry && (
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
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold mt-2 transition"
              >
                Simpan ke Stok ({addTotalUnits} {unitLabel})
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Product Modal — Carton-to-Unit + Manual/Auto Price + Loss Warning + No-Expiry */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-slate-900">Sunting Produk &amp; Harga</h2>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="Tutup"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div className="mb-3 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-semibold">
                {editError}
              </div>
            )}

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

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Karton</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editCartonQty}
                    onChange={(e) =>
                      handleEditCartonOrCostChange(
                        e.target.value.replace(/[^0-9]/g, ''),
                        editUnitsPerCarton,
                        editCartonCost
                      )
                    }
                    className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Unit/Karton
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editUnitsPerCarton}
                    onChange={(e) =>
                      handleEditCartonOrCostChange(
                        editCartonQty,
                        e.target.value.replace(/[^0-9]/g, ''),
                        editCartonCost
                      )
                    }
                    className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit</label>
                  <select
                    value={editUnitLabel}
                    onChange={(e) => setEditUnitLabel(e.target.value)}
                    className="w-full min-h-[44px] px-2 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Per-Product Margin % Selector */}
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-emerald-950">
                    Margin Untung Produk Ini (%)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editMarginPct}
                    onChange={(e) =>
                      handleEditCartonOrCostChange(
                        editCartonQty,
                        editUnitsPerCarton,
                        editCartonCost,
                        e.target.value.replace(/[^0-9]/g, ''),
                        true
                      )
                    }
                    className="w-20 min-h-[34px] px-2.5 rounded-lg border border-emerald-300 bg-white font-extrabold text-xs text-center text-emerald-900"
                    placeholder="25"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[15, 20, 25, 30, 35, 40].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        handleEditCartonOrCostChange(
                          editCartonQty,
                          editUnitsPerCarton,
                          editCartonCost,
                          String(pct),
                          true
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                        !editIsManual && Number(editMarginPct) === pct
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white text-slate-700 border border-slate-200 hover:border-emerald-400'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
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
                    min="0.01"
                    required
                    value={editCartonCost}
                    onChange={(e) =>
                      handleEditCartonOrCostChange(editCartonQty, editUnitsPerCarton, e.target.value)
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Harga Jual (RM) {editIsManual ? '• Manual' : '• Auto'}
                    </label>
                    {editIsManual && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditIsManual(false);
                          setEditSellingPrice(editComputedAutoSell.toFixed(2));
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Auto</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    step="0.05"
                    min="0.01"
                    required
                    value={editSellingPrice}
                    onChange={(e) => {
                      setEditSellingPrice(e.target.value);
                      setEditIsManual(true);
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-300 font-bold"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <p>
                  Jumlah Unit Runcit: <strong>{editTotalUnits} {editUnitLabel}</strong> • Kos Seunit:{' '}
                  <strong>{formatRM(editComputedUnitCost)}</strong>
                </p>
                {Number(editSellingPrice) > 0 && Number(editSellingPrice) <= editComputedUnitCost && (
                  <p className="text-red-700 font-extrabold">
                    ⚠ Amaran Jual Rugi: Harga jual tidak melebihi kos seunit!
                  </p>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={editNoExpiry}
                  onChange={(e) => setEditNoExpiry(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600"
                />
                <span>Produk tidak luput (tiada tarikh luput)</span>
              </label>

              {!editNoExpiry && (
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
              )}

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

      {/* 1-Tap Tarikh Luput Bungkusan & FIFO Batch Modal */}
      <ExpiryPackageModal
        item={expiryModalItem}
        canScan={Boolean(subscription?.canScan)}
        onQuotaDeduct={deductScanQuotaOnly}
        onClose={() => setExpiryModalItem(null)}
        onSave={(itemId, patch, logAction) => {
          updateInventoryItem(itemId, patch, logAction);
          showToast('Tarikh luput & maklumat bungkusan telah disimpan!', 'success');
        }}
      />

      {/* Cara C: Import Excel / CSV Pukal (auto-simpan terus ke stok) */}
      <CsvImportModal
        open={showCsvModal}
        pricingSettings={pricingSettings}
        onClose={() => setShowCsvModal(false)}
        onImport={bulkImportInventoryItems}
      />

      {/* Simpan ke Google Sheets / Drive / Muat Turun CSV */}
      <GoogleSheetsExportModal
        open={showExportModal}
        title={`Senarai Stok ${store?.storeName || 'Kedai Runcit'}`}
        fileName={`SnapStok_Stok_${new Date().toISOString().slice(0, 10)}.csv`}
        headers={buildExportData().headers}
        rows={buildExportData().rows}
        onClose={() => setShowExportModal(false)}
        onNotify={showToast}
      />
    </div>
  );
}
