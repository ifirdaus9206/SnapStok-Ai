'use client';

import React, { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { InventoryItem } from '@/types';
import { calculateAutoSellingPrice, PricingSettings } from '@/lib/pricing';
import { buildCsvContent } from '@/lib/google-export';

interface CsvImportModalProps {
  open: boolean;
  pricingSettings: PricingSettings;
  onClose: () => void;
  onImport: (items: Omit<InventoryItem, 'id' | 'updatedAt'>[]) => void;
}

export function CsvImportModal({
  open,
  pricingSettings,
  onClose,
  onImport,
}: CsvImportModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<Omit<InventoryItem, 'id' | 'updatedAt'>[]>([]);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleDownloadTemplate = () => {
    const csv = buildCsvContent(
      [
        'Nama_Produk',
        'Kategori',
        'Pembekal',
        'Karton',
        'Unit_Per_Karton',
        'Label_Unit',
        'Kos_1_Karton_RM',
        'Tarikh_Luput_YYYY_MM_DD',
      ],
      [
        ['Milo Activ-Go 200ml', 'Minuman', 'Pemborong Maju', 2, 24, 'kotak', 43.2, '2027-06-30'],
        ['Garam Halus 400g', 'Barangan Dapur', 'Pemborong Maju', 1, 20, 'pek', 18.0, ''],
      ]
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SnapStok_Templat_Import.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFile = async (file: File) => {
    setError('');
    try {
      const text = await file.text();
      const lines = text
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        setError('Fail CSV kosong atau tiada baris data.');
        return;
      }

      const parsed: Omit<InventoryItem, 'id' | 'updatedAt'>[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        const name = cols[0];
        if (!name) continue;
        const category = cols[1] || 'Barangan Runcit';
        const supplierName = cols[2] || 'Import CSV';
        const cartonQty = Math.max(1, Math.round(Number(cols[3]) || 1));
        const unitsPerCarton = Math.max(1, Math.round(Number(cols[4]) || 1));
        const unitLabel = cols[5] || 'unit';
        const cartonCost = Math.max(0, Number(cols[6]) || 0);
        const expiryRaw = cols[7] || '';
        const expiryDate = /^\d{4}-\d{2}-\d{2}$/.test(expiryRaw) ? expiryRaw : '';

        const totalUnits = cartonQty * unitsPerCarton;
        const unitCost =
          totalUnits > 0 ? Number(((cartonCost * cartonQty) / totalUnits).toFixed(2)) : 0;
        const sellingPrice = calculateAutoSellingPrice(
          unitCost,
          pricingSettings.defaultMarginPct,
          pricingSettings.roundingMode
        );

        parsed.push({
          productName: name,
          category,
          supplierName,
          cartonQty,
          unitsPerCarton,
          totalUnits,
          unitLabel,
          cartonCost,
          unitCost,
          sellingPrice,
          isManualPrice: false,
          expiryDate,
          noExpiry: false,
          lowStockThreshold: pricingSettings.lowStockThreshold,
        });
      }

      if (parsed.length === 0) {
        setError('Tiada produk sah ditemui dalam fail CSV.');
        return;
      }
      // Terus simpan automatik ke stok sebaik fail CSV dimuat naik!
      onImport(parsed);
      setPreview([]);
      onClose();
    } catch {
      setError('Gagal membaca fail CSV. Pastikan format mengikut templat.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            <h2 className="text-base font-extrabold text-slate-900">
              Import Stok Pukal (Excel / CSV)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-600">
          Sesuai untuk masukkan banyak barang sekaligus. Muat turun templat CSV, isi senarai barang
          anda di Excel/Google Sheets, kemudian muat naik semula di sini.
        </p>

        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold"
        >
          <Download className="w-4 h-4" />
          <span>1. Muat Turun Templat CSV</span>
        </button>

        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
            e.target.value = '';
          }}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
        >
          <Upload className="w-4 h-4" />
          <span>2. Muat Naik Fail CSV Anda</span>
        </button>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 font-semibold">
            {error}
          </div>
        )}

        {preview.length > 0 && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 space-y-2 text-xs">
            <p className="font-extrabold text-emerald-900">
              {preview.length} produk sedia diimport:
            </p>
            <ul className="space-y-1 max-h-32 overflow-y-auto text-emerald-950">
              {preview.slice(0, 6).map((p, idx) => (
                <li key={idx}>
                  • {p.productName} ({p.totalUnits} {p.unitLabel})
                </li>
              ))}
              {preview.length > 6 && <li>... dan {preview.length - 6} lagi</li>}
            </ul>
            <button
              type="button"
              onClick={() => {
                onImport(preview);
                setPreview([]);
                onClose();
              }}
              className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              Sahkan Import {preview.length} Produk
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
