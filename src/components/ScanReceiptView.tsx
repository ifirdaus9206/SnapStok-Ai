'use client';

import React, { useRef, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  Camera,
  CheckCircle2,
  Cloud,
  Loader2,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { GatekeeperScanResponse, ScannedLineItem } from '@/types';
import { formatRM } from '@/lib/utils';

interface ScanReceiptViewProps {
  onGoToInventory?: () => void;
}

export function ScanReceiptView({ onGoToInventory }: ScanReceiptViewProps) {
  const { store, subscription, receipts, recordApprovedScan, deductScanQuotaOnly } = useStore();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<GatekeeperScanResponse | null>(null);
  const [autoSavedItems, setAutoSavedItems] = useState<ScannedLineItem[]>([]);
  const [autoSavedMeta, setAutoSavedMeta] = useState<{
    supplierName: string;
    receiptNo: string;
    receiptDate: string;
    totalAmount: number;
  } | null>(null);

  if (!store || !subscription) return null;

  const processFile = async (file: File) => {
    setScanResult(null);
    setAutoSavedItems([]);
    setAutoSavedMeta(null);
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

      // AUTO-MASUK TERUS KE SENARAI BARANG (1-Langkah Sahaja — Tak Perlu Isi Manual!)
      if (data.approved && data.receipt) {
        if (data.quotaDeducted) {
          deductScanQuotaOnly();
        }

        const extractedItems = data.receipt.items || [];
        if (extractedItems.length > 0) {
          recordApprovedScan({
            supplierName: data.receipt.supplierName,
            receiptNo: data.receipt.receiptNo,
            receiptDate: data.receipt.receiptDate,
            totalAmount: data.receipt.totalAmount,
            imageHash: data.imageHash || `hash-${Date.now()}`,
            receiptFingerprint: data.receiptFingerprint || `fp-${Date.now()}`,
            items: extractedItems,
          });
        }

        setAutoSavedItems(extractedItems);
        setAutoSavedMeta({
          supplierName: data.receipt.supplierName,
          receiptNo: data.receipt.receiptNo,
          receiptDate: data.receipt.receiptDate,
          totalAmount: data.receipt.totalAmount,
        });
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

  return (
    <div className="space-y-6">
      {/* Header & Gatekeeper Assurance */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              AI Scan Resit Automatik (1-Klik Terus ke Stok)
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Tangkap gambar resit pembekal — semua barang terus ditukar ke unit runcit, masuk ke{' '}
              <strong>Senarai Barang</strong> &amp; disandar ke awan secara automatik.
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
            <span>{scanning ? 'AI Sedang Baca & Masukkan ke Stok...' : 'Tangkap Gambar Resit'}</span>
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

      {/* Auto-Saved Confirmation Card (Items ALREADY added directly into Senarai Barang!) */}
      {scanResult?.approved && autoSavedMeta && (
        <div className="bg-white rounded-2xl border-2 border-emerald-400 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-extrabold text-emerald-900 text-base">
                  Selesai! {autoSavedItems.length} Barang Terus Masuk ke Senarai Barang
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  <strong>{autoSavedMeta.supplierName}</strong> • {autoSavedMeta.receiptNo} •{' '}
                  {autoSavedMeta.receiptDate} • Jumlah{' '}
                  <strong className="text-emerald-700">{formatRM(autoSavedMeta.totalAmount)}</strong>
                </p>
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 mt-1.5 bg-emerald-50 px-2.5 py-1 rounded-full">
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Disimpan automatik ke Stok Kedai &amp; Sandaran Google Drive</span>
                </p>
              </div>
            </div>
            {previewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Resit Disimpan"
                className="w-14 h-14 object-cover rounded-xl border border-slate-200"
              />
            )}
          </div>

          {/* Summary of Auto-Added Items */}
          <div className="space-y-2.5">
            {autoSavedItems.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900 text-sm">{item.productName}</p>
                  <p className="text-slate-500 mt-0.5">
                    Penukar Karton: <strong>{item.cartonQty} karton &times; {item.unitsPerCarton}</strong> ={' '}
                    <strong className="text-emerald-700">
                      {item.totalUnits} {item.unitLabel}
                    </strong>
                    {item.expiryDate ? ` • Luput: ${item.expiryDate}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <p className="text-[11px] text-slate-500">Kos Seunit</p>
                    <p className="font-bold text-slate-900">{formatRM(item.unitCost)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-500">Harga Jual</p>
                    <p className="font-extrabold text-emerald-700">{formatRM(item.sellingPrice)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            {onGoToInventory && (
              <button
                type="button"
                onClick={onGoToInventory}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 transition"
              >
                <PackageCheck className="w-5 h-5" />
                <span>Lihat di Senarai Barang (Stok &amp; Luput)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition"
            >
              <Camera className="w-4 h-4" />
              <span>Imbas Resit Seterusnya</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
