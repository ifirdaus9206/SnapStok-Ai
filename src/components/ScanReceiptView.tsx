'use client';

import React, { useRef, useState } from 'react';
import {
  AlertOctagon,
  Camera,
  CheckCircle2,
  Loader2,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { GatekeeperScanResponse, ScannedLineItem } from '@/types';
import { formatRM } from '@/lib/utils';

export function ScanReceiptView() {
  const { store, subscription, receipts, recordApprovedScan, deductScanQuotaOnly } = useStore();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<GatekeeperScanResponse | null>(null);

  // Editable review state after AI Gatekeeper approves receipt
  const [supplierName, setSupplierName] = useState('');
  const [receiptNo, setReceiptNo] = useState('');
  const [receiptDate, setReceiptDate] = useState('');
  const [items, setItems] = useState<ScannedLineItem[]>([]);
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!store || !subscription) return null;

  const processFile = async (file: File) => {
    setSavedSuccess(false);
    setScanResult(null);
    setScanning(true);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      setPreviewUrl(dataUrl);

      const res = await fetch('/api/scan-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: store.id,
          storeName: store.storeName,
          imageBase64: dataUrl,
          mimeType: file.type || 'image/jpeg',
          fileName: file.name,
          existingHashes: receipts.map((r) => r.imageHash),
          existingFingerprints: receipts.map((r) => r.receiptFingerprint),
          canScan: subscription.status !== 'expired',
          quotaRemaining: subscription.quotaRemaining,
        }),
      });

      const data = (await res.json()) as GatekeeperScanResponse;
      setScanResult(data);

      if (data.approved && data.receipt) {
        if (data.quotaDeducted) {
          deductScanQuotaOnly();
        }
        setSupplierName(data.receipt.supplierName);
        setReceiptNo(data.receipt.receiptNo);
        setReceiptDate(data.receipt.receiptDate);
        setItems(data.receipt.items);
      }
    } catch {
      setScanResult({
        approved: false,
        status: 'rejected_blurry',
        reason: 'Sambungan tergendala semasa mengimbas resit. Kuota imbasan anda tidak ditolak.',
        quotaDeducted: false,
      });
    } finally {
      setScanning(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const updateItemField = (
    id: string,
    field: keyof ScannedLineItem,
    value: string | number
  ) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const next = { ...it, [field]: value };
        const cartonQty = Math.max(1, Number(next.cartonQty) || 1);
        const unitsPerCarton = Math.max(1, Number(next.unitsPerCarton) || 1);
        const cartonCost = Math.max(0, Number(next.cartonCost) || 0);
        const totalUnits = cartonQty * unitsPerCarton;
        const unitCost =
          totalUnits > 0 ? Number(((cartonCost * cartonQty) / totalUnits).toFixed(2)) : 0;

        return {
          ...next,
          cartonQty,
          unitsPerCarton,
          totalUnits,
          unitCost,
          sellingPrice:
            field === 'sellingPrice'
              ? Number(value) || 0
              : field === 'cartonCost' || field === 'unitsPerCarton' || field === 'cartonQty'
                ? Number((unitCost * 1.25).toFixed(2))
                : next.sellingPrice,
        };
      })
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleConfirmSave = () => {
    if (!scanResult?.approved || items.length === 0) return;
    const totalAmount = Number(
      items.reduce((sum, it) => sum + it.cartonCost * it.cartonQty, 0).toFixed(2)
    );

    recordApprovedScan({
      supplierName: supplierName || 'Pembekal Runcit',
      receiptNo: receiptNo || `RESIT-${Date.now().toString().slice(-5)}`,
      receiptDate: receiptDate || new Date().toISOString().slice(0, 10),
      totalAmount,
      imageHash: scanResult.imageHash || `hash-${Date.now()}`,
      receiptFingerprint: scanResult.receiptFingerprint || `fp-${Date.now()}`,
      items,
    });

    setSavedSuccess(true);
    setScanResult(null);
    setItems([]);
    setPreviewUrl('');
  };

  const totalDraftCost = items.reduce((sum, it) => sum + it.cartonCost * it.cartonQty, 0);

  return (
    <div className="space-y-6">
      {/* Header & Gatekeeper Assurance */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              AI Scan Resit &amp; Penukar Karton
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Tangkap gambar resit pembekal untuk kira kos seunit runcit secara automatik.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-800 shrink-0">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>
              Baki Kuota: {subscription.quotaRemaining} / {store.scanQuotaLimit}
            </span>
          </div>
        </div>

        <div className="mt-4 grid sm:grid-cols-2 gap-3 text-xs">
          <div className="flex items-start gap-2.5 bg-slate-50 rounded-xl p-3 border border-slate-100">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-slate-800">AI Gatekeeper Perlindungan Kuota</p>
              <p className="text-slate-500 mt-0.5">
                Gambar dinding, bukan resit, atau terlalu kabur ditolak automatik dengan{' '}
                <strong>0 kuota ditolak</strong>.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 bg-slate-50 rounded-xl p-3 border border-slate-100">
            <AlertOctagon className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-slate-800">Anti-Resit Berganda</p>
              <p className="text-slate-500 mt-0.5">
                Sistem mengesan gambar atau nombor resit yang sudah diimbas supaya stok tidak
                berganda.
              </p>
            </div>
          </div>
        </div>

        {/* Capture / Upload Buttons */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="mt-5 grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={scanning || !subscription.canScan}
            onClick={() => cameraInputRef.current?.click()}
            className="flex items-center justify-center gap-2.5 py-4 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 transition disabled:opacity-50"
          >
            {scanning ? <Loader2 className="w-5 h-5 animate-spin" /> : <Camera className="w-5 h-5" />}
            <span>{scanning ? 'AI Sedang Menyemak Resit...' : 'Tangkap Gambar Resit'}</span>
          </button>

          <button
            type="button"
            disabled={scanning || !subscription.canScan}
            onClick={() => galleryInputRef.current?.click()}
            className="flex items-center justify-center gap-2.5 py-4 px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition disabled:opacity-50"
          >
            <Upload className="w-5 h-5" />
            <span>Muat Naik dari Galeri</span>
          </button>
        </div>

        {!subscription.canScan && (
          <p className="mt-3 text-xs text-red-600 font-semibold">
            Imbasan AI dijeda buat sementara kerana kuota habis atau langganan telah melepasi
            tempoh ehsan 3 hari. Sila perbaharui di menu Langganan.
          </p>
        )}
      </div>

      {/* Saved Success Feedback */}
      {savedSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3 text-emerald-900">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <p className="text-sm font-semibold">
            Semua item resit telah ditukar ke unit runcit dan dimasukkan ke dalam stok inventori
            anda!
          </p>
        </div>
      )}

      {/* Gatekeeper / Anti-Duplicate Rejection Feedback (0 Kuota Ditolak!) */}
      {scanResult && !scanResult.approved && (
        <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-extrabold text-red-900 text-base">
                  {scanResult.status === 'rejected_duplicate'
                    ? 'Resit Berganda Dikesan!'
                    : scanResult.status === 'rejected_blurry'
                      ? 'Gambar Kabur — Ditolak AI Gatekeeper'
                      : 'Bukan Resit — Ditolak AI Gatekeeper'}
                </h3>
                <span className="text-[11px] font-extrabold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                  0 KUOTA DITOLAK
                </span>
              </div>
              <p className="text-sm text-red-800 mt-1.5 leading-relaxed">{scanResult.reason}</p>
              <button
                type="button"
                onClick={() => {
                  setScanResult(null);
                  setPreviewUrl('');
                  cameraInputRef.current?.click();
                }}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Ambil Gambar Semula</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approved Receipt Review + Penukar Karton ke Unit Runcit */}
      {scanResult?.approved && items.length > 0 && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
              <div>
                <h2 className="font-extrabold text-slate-900">
                  Resit Sah — Semak Penukar Karton ke Unit Runcit
                </h2>
                <p className="text-xs text-slate-500">
                  Ubah bilangan karton, unit per karton, harga jualan atau tarikh luput sebelum
                  simpan ke stok.
                </p>
              </div>
            </div>
            {previewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Pratonton Resit"
                className="w-14 h-14 object-cover rounded-xl border border-slate-200"
              />
            )}
          </div>

          {/* Supplier Metadata */}
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nama Pembekal
              </label>
              <input
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">No. Resit</label>
              <input
                type="text"
                value={receiptNo}
                onChange={(e) => setReceiptNo(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Tarikh Resit
              </label>
              <input
                type="date"
                value={receiptDate}
                onChange={(e) => setReceiptDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium"
              />
            </div>
          </div>

          {/* Carton-to-Unit Line Items */}
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <input
                    type="text"
                    value={item.productName}
                    onChange={(e) => updateItemField(item.id, 'productName', e.target.value)}
                    className="flex-1 bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-bold text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="p-2 text-slate-400 hover:text-red-600 rounded-lg"
                    title="Padam item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                  <div>
                    <label className="block text-slate-500 font-semibold mb-1">Bil. Karton</label>
                    <input
                      type="number"
                      min={1}
                      value={item.cartonQty}
                      onChange={(e) =>
                        updateItemField(item.id, 'cartonQty', Number(e.target.value))
                      }
                      className="w-full bg-white px-2.5 py-2 rounded-lg border border-slate-200 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 font-semibold mb-1">Unit / Karton</label>
                    <input
                      type="number"
                      min={1}
                      value={item.unitsPerCarton}
                      onChange={(e) =>
                        updateItemField(item.id, 'unitsPerCarton', Number(e.target.value))
                      }
                      className="w-full bg-white px-2.5 py-2 rounded-lg border border-slate-200 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 font-semibold mb-1">
                      Kos 1 Karton (RM)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={item.cartonCost}
                      onChange={(e) =>
                        updateItemField(item.id, 'cartonCost', Number(e.target.value))
                      }
                      className="w-full bg-white px-2.5 py-2 rounded-lg border border-slate-200 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 font-semibold mb-1">
                      Harga Jual (RM)
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      min={0}
                      value={item.sellingPrice}
                      onChange={(e) =>
                        updateItemField(item.id, 'sellingPrice', Number(e.target.value))
                      }
                      className="w-full bg-white px-2.5 py-2 rounded-lg border border-emerald-300 font-bold text-emerald-800"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-slate-500 font-semibold mb-1">Tarikh Luput</label>
                    <input
                      type="date"
                      value={item.expiryDate}
                      onChange={(e) => updateItemField(item.id, 'expiryDate', e.target.value)}
                      className="w-full bg-white px-2.5 py-2 rounded-lg border border-slate-200 font-medium"
                    />
                  </div>
                </div>

                {/* Live Conversion Pill */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 text-xs">
                  <span className="font-semibold text-emerald-800 bg-emerald-100/80 px-2.5 py-1 rounded-lg">
                    Penukar Karton: {item.cartonQty} karton &times; {item.unitsPerCarton} ={' '}
                    <strong>
                      {item.totalUnits} {item.unitLabel}
                    </strong>
                  </span>
                  <span className="text-slate-600">
                    Kos Seunit: <strong className="text-slate-900">{formatRM(item.unitCost)}</strong>{' '}
                    • Untung Seunit:{' '}
                    <strong className="text-emerald-700">
                      {formatRM(Math.max(0, item.sellingPrice - item.unitCost))}
                    </strong>
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div>
              <p className="text-xs text-slate-500">Jumlah Kos Resit</p>
              <p className="text-xl font-extrabold text-slate-900">{formatRM(totalDraftCost)}</p>
            </div>
            <button
              type="button"
              onClick={handleConfirmSave}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 transition"
            >
              <PackageCheck className="w-5 h-5" />
              <span>Simpan {items.length} Produk ke Stok Runcit</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
