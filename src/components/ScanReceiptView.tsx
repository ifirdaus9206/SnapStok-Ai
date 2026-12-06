'use client';

import React, { useRef, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  FolderUp,
  History,
  Loader2,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Upload,
  WifiOff,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { GatekeeperScanResponse, ScannedLineItem, ScanImportSummary } from '@/types';
import { formatRM } from '@/lib/utils';
import { shareOrDownloadReceiptImage } from '@/lib/google-export';
import { GoogleSheetsExportModal } from '@/components/GoogleSheetsExportModal';

interface ScanReceiptViewProps {
  isOffline?: boolean;
  onGoToInventory?: () => void;
}

async function compressImageToJpeg(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const MAX_SIDE = 1400;
      let { width, height } = img;
      if (width > MAX_SIDE || height > MAX_SIDE) {
        if (width >= height) {
          height = Math.round((height * MAX_SIDE) / width);
          width = MAX_SIDE;
        } else {
          width = Math.round((width * MAX_SIDE) / height);
          height = MAX_SIDE;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.84));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export function ScanReceiptView({ isOffline = false, onGoToInventory }: ScanReceiptViewProps) {
  const {
    store,
    subscription,
    receipts,
    scanFailureLogs,
    recordApprovedScan,
    updateReceiptDate,
    deductScanQuotaOnly,
    addScanFailureLog,
    clearScanFailureLogs,
    showToast,
  } = useStore();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [showSheetsModal, setShowSheetsModal] = useState(false);
  const [scanResult, setScanResult] = useState<GatekeeperScanResponse | null>(null);
  const [autoSavedItems, setAutoSavedItems] = useState<ScannedLineItem[]>([]);
  const [importSummary, setImportSummary] = useState<ScanImportSummary | null>(null);
  const [autoSavedMeta, setAutoSavedMeta] = useState<{
    supplierName: string;
    receiptNo: string;
    receiptDate: string;
    totalAmount: number;
  } | null>(null);

  if (!store || !subscription) return null;

  const processFile = async (file: File) => {
    if (isOffline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      const reason =
        'Tiada sambungan internet dikesan. Sila sambung semula internet anda dan cuba imbas sekali lagi. Kuota imbasan anda TIDAK ditolak.';
      setScanResult({
        approved: false,
        status: 'rejected_blurry',
        reason,
        quotaDeducted: false,
      });
      addScanFailureLog({ status: 'offline', reason, quotaDeducted: false });
      return;
    }

    setScanResult(null);
    setAutoSavedItems([]);
    setAutoSavedMeta(null);
    setImportSummary(null);
    setScanning(true);

    try {
      const compressedDataUrl = await compressImageToJpeg(file);
      setPreviewUrl(compressedDataUrl);

      const res = await fetch('/api/scan-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: store.id,
          storeName: store.storeName,
          imageBase64: compressedDataUrl,
          mimeType: 'image/jpeg',
          fileName: file.name,
          existingHashes: receipts.map((r) => r.imageHash),
          existingFingerprints: receipts.map((r) => r.receiptFingerprint),
          canScan: subscription.status !== 'expired',
          quotaRemaining: subscription.quotaRemaining,
        }),
      });

      const data = (await res.json()) as GatekeeperScanResponse;
      setScanResult(data);

      if (!data.approved) {
        addScanFailureLog({
          status: data.status,
          reason: data.reason,
          quotaDeducted: Boolean(data.quotaDeducted),
        });
        return;
      }

      if (data.approved && data.receipt) {
        if (data.quotaDeducted) {
          deductScanQuotaOnly();
        }

        const extractedItems = data.receipt.items || [];
        if (extractedItems.length > 0) {
          const summary = recordApprovedScan({
            supplierName: data.receipt.supplierName,
            receiptNo: data.receipt.receiptNo,
            receiptDate: data.receipt.receiptDate,
            totalAmount: data.receipt.totalAmount,
            imageHash: data.imageHash || `hash-${Date.now()}`,
            receiptFingerprint: data.receiptFingerprint || `fp-${Date.now()}`,
            items: extractedItems,
          });
          setImportSummary(summary);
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
      const reason =
        'Sambungan tergendala semasa menghantar gambar resit. Kuota imbasan anda TIDAK ditolak. Sila cuba semula.';
      setScanResult({
        approved: false,
        status: 'rejected_blurry',
        reason,
        quotaDeducted: false,
      });
      addScanFailureLog({ status: 'network_error', reason, quotaDeducted: false });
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

  const handleSaveReceiptPhotoToCustomerDrive = async () => {
    if (!previewUrl || !autoSavedMeta) return;
    const safeNo = autoSavedMeta.receiptNo.replace(/[^a-zA-Z0-9-_]/g, '_') || 'resit';
    const mode = await shareOrDownloadReceiptImage(
      previewUrl,
      `Resit_${autoSavedMeta.receiptDate}_${safeNo}.jpg`,
      `Resit ${autoSavedMeta.supplierName}`
    );
    showToast(
      mode === 'shared'
        ? 'Pilih Google Drive pada menu kongsi telefon anda untuk simpan resit.'
        : 'Gambar resit dimuat turun — sedia dimasukkan ke Google Drive anda.',
      'info'
    );
  };

  const getReceiptExportData = () => {
    const headers = [
      'Tarikh',
      'Pembekal',
      'No Resit',
      'Nama Produk',
      'Kategori',
      'Karton',
      'Unit/Karton',
      'Jumlah Unit',
      'Kos Seunit (RM)',
      'Harga Jual (RM)',
      'Tarikh Luput',
    ];
    const rows = autoSavedItems.map((it) => [
      autoSavedMeta?.receiptDate || '',
      autoSavedMeta?.supplierName || '',
      autoSavedMeta?.receiptNo || '',
      it.productName,
      it.category,
      it.cartonQty,
      it.unitsPerCarton,
      it.totalUnits,
      it.unitCost.toFixed(2),
      it.sellingPrice.toFixed(2),
      it.expiryDate || '-',
    ]);
    return { headers, rows };
  };

  const handleExportReceiptCsvToCustomerSheets = () => {
    if (!autoSavedMeta || autoSavedItems.length === 0) return;
    setShowSheetsModal(true);
  };

  const disabledScan = scanning || !subscription.canScan || isOffline;

  return (
    <div className="space-y-6">
      {/* Header & Gatekeeper Assurance */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Imbas Resit AI Automatik (Terus ke Stok)
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              AI baca barang sebenar pada resit, tukar karton ke unit runcit, gabung stok sedia ada
              &amp; kesan kenaikan harga pembekal secara automatik.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-800 shrink-0">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>
              Kuota Imbasan AI: {subscription.quotaRemaining} / {store.scanQuotaLimit}
            </span>
          </div>
        </div>

        <div className="mt-4 grid sm:grid-cols-2 gap-3 text-xs">
          <div className="flex items-start gap-2.5 bg-slate-50 rounded-xl p-3 border border-slate-200/60">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-slate-800">AI Gatekeeper Perlindungan Kuota</p>
              <p className="text-slate-600 mt-0.5">
                Gambar dinding, bukan resit, atau terlalu kabur ditolak automatik dengan{' '}
                <strong>0 kuota ditolak</strong>.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 bg-slate-50 rounded-xl p-3 border border-slate-200/60">
            <AlertOctagon className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-slate-800">Anti-Resit Berganda &amp; Pengesan Harga</p>
              <p className="text-slate-600 mt-0.5">
                Sekat resit sama diimbas dua kali &amp; beri amaran jika pembekal naikkan harga kos.
              </p>
            </div>
          </div>
        </div>

        {isOffline && (
          <div className="mt-4 rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-amber-900">
            <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Anda sedang berada di luar talian. Sambungkan internet untuk mengimbas resit dengan
              AI.
            </span>
          </div>
        )}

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
            disabled={disabledScan}
            onClick={() => cameraInputRef.current?.click()}
            className="min-h-[52px] flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 transition disabled:opacity-50"
          >
            {scanning ? <Loader2 className="w-5 h-5 animate-spin" /> : <Camera className="w-5 h-5" />}
            <span>{scanning ? 'AI Sedang Membaca Resit...' : 'Tangkap Gambar Resit'}</span>
          </button>

          <button
            type="button"
            disabled={disabledScan}
            onClick={() => galleryInputRef.current?.click()}
            className="min-h-[52px] flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition disabled:opacity-50"
          >
            <Upload className="w-5 h-5" />
            <span>Muat Naik dari Galeri</span>
          </button>
        </div>

        {!subscription.canScan && (
          <p className="mt-3 text-xs text-red-700 font-semibold">
            Imbasan AI dijeda sementara kerana kuota habis atau langganan melepasi tempoh ehsan 3
            hari. Sila perbaharui di tab Langganan.
          </p>
        )}
      </div>

      {/* Gatekeeper / Anti-Duplicate Rejection Feedback */}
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
                      ? 'Gambar Tidak Dapat Dibaca — Ditolak AI Gatekeeper'
                      : 'Bukan Resit — Ditolak AI Gatekeeper'}
                </h3>
                <span className="text-xs font-extrabold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                  0 KUOTA DITOLAK
                </span>
              </div>
              <p className="text-sm text-red-900 mt-1.5 leading-relaxed">{scanResult.reason}</p>
              <button
                type="button"
                onClick={() => {
                  setScanResult(null);
                  setPreviewUrl('');
                  cameraInputRef.current?.click();
                }}
                className="mt-4 min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Cuba Tangkap Semula</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auto-Saved Confirmation + AI Business Insight */}
      {scanResult?.approved && autoSavedMeta && (
        <div className="bg-white rounded-2xl border-2 border-emerald-400 p-5 shadow-sm space-y-5">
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
                  <strong>{autoSavedMeta.supplierName}</strong> • {autoSavedMeta.receiptNo}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <label className="font-semibold text-slate-700">Tarikh Resit:</label>
                  <input
                    type="date"
                    value={autoSavedMeta.receiptDate}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      setAutoSavedMeta((prev) => (prev ? { ...prev, receiptDate: nextDate } : prev));
                      if (importSummary?.receiptId && nextDate) {
                        updateReceiptDate(importSummary.receiptId, nextDate);
                      }
                    }}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-semibold text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const todayStr = new Date().toISOString().slice(0, 10);
                      setAutoSavedMeta((prev) => (prev ? { ...prev, receiptDate: todayStr } : prev));
                      if (importSummary?.receiptId) {
                        updateReceiptDate(importSummary.receiptId, todayStr);
                      }
                    }}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                  >
                    Hari Ini
                  </button>
                </div>
                {importSummary && (
                  <p className="text-xs font-semibold text-emerald-700 mt-1.5">
                    {importSummary.addedCount} barang baharu ditambah • {importSummary.mergedCount}{' '}
                    stok sedia ada digabung ({importSummary.totalUnitsAdded} unit)
                  </p>
                )}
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

          {importSummary && (
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/70">
                <p className="text-xs text-slate-600 font-semibold">Modal Resit</p>
                <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
                  {formatRM(importSummary.totalModal)}
                </p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/70">
                <p className="text-xs text-slate-600 font-semibold">Anggaran Jualan</p>
                <p className="text-sm sm:text-base font-extrabold text-blue-700 mt-0.5">
                  {formatRM(importSummary.estRevenue)}
                </p>
              </div>
              <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-200">
                <p className="text-xs text-emerald-800 font-semibold">Anggaran Untung</p>
                <p className="text-sm sm:text-base font-extrabold text-emerald-800 mt-0.5">
                  +{formatRM(importSummary.estProfit)}
                </p>
              </div>
            </div>
          )}

          {importSummary && importSummary.priceAlerts.length > 0 && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 space-y-2">
              <div className="flex items-center gap-2 text-amber-950 font-extrabold text-xs">
                <TrendingUp className="w-4 h-4 text-amber-700" />
                <span>
                  AMARAN AI: Pembekal Naikkan Harga Kos ({importSummary.priceAlerts.length} Produk)
                </span>
              </div>
              {importSummary.priceAlerts.map((alert) => (
                <p key={alert.productName} className="text-xs text-amber-950">
                  • <strong>{alert.productName}</strong>: Kos naik daripada{' '}
                  {formatRM(alert.oldUnitCost)} ke <strong>{formatRM(alert.newUnitCost)}</strong> (+
                  {alert.percentIncrease}%). Cadangan harga jual baharu:{' '}
                  <strong className="text-emerald-800">
                    {formatRM(alert.suggestedSellingPrice)}
                  </strong>
                </p>
              ))}
            </div>
          )}

          <div className="space-y-2.5">
            {autoSavedItems.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900 text-sm">{item.productName}</p>
                  <p className="text-slate-600 mt-0.5">
                    Penukar Karton: <strong>{item.cartonQty} &times; {item.unitsPerCarton}</strong> ={' '}
                    <strong className="text-emerald-800">
                      {item.totalUnits} {item.unitLabel}
                    </strong>
                    {item.expiryDate ? ` • Luput: ${item.expiryDate}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <p className="text-xs text-slate-600">Kos Seunit</p>
                    <p className="font-bold text-slate-900">{formatRM(item.unitCost)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-600">Harga Jual</p>
                    <p className="font-extrabold text-emerald-800">{formatRM(item.sellingPrice)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleSaveReceiptPhotoToCustomerDrive()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold transition"
            >
              <FolderUp className="w-4 h-4 text-blue-600" />
              <span>Simpan Gambar Resit ke Google Drive Saya</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportReceiptCsvToCustomerSheets()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Hantar Senarai ke Google Sheets Saya</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            {onGoToInventory && (
              <button
                type="button"
                onClick={onGoToInventory}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 transition"
              >
                <PackageCheck className="w-5 h-5" />
                <span>Lihat di Senarai Barang</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition"
            >
              <Camera className="w-4 h-4" />
              <span>Imbas Resit Seterusnya</span>
            </button>
          </div>
        </div>
      )}

      {/* Log Kesilapan & Pemulihan Imbasan Gagal */}
      {scanFailureLogs.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <History className="w-4 h-4 text-slate-600" />
              <span>Log Imbasan Ditolak / Gagal ({scanFailureLogs.length})</span>
            </h2>
            <button
              type="button"
              onClick={clearScanFailureLogs}
              className="text-xs font-semibold text-slate-600 hover:text-red-700"
            >
              Padam Log
            </button>
          </div>
          <div className="space-y-2">
            {scanFailureLogs.slice(0, 5).map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="text-slate-800 font-semibold">{log.reason}</p>
                  <p className="text-slate-600 mt-0.5">
                    {new Date(log.timestamp).toLocaleString('ms-MY')} •{' '}
                    <strong className="text-emerald-700">
                      {log.quotaDeducted ? '1 kuota ditolak' : '0 kuota ditolak'}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={disabledScan}
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold shrink-0"
                >
                  Cuba Semula
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      <GoogleSheetsExportModal
        open={showSheetsModal}
        title={`Senarai Barang Resit ${autoSavedMeta?.supplierName || ''}`}
        fileName={`SnapStok_Resit_${autoSavedMeta?.receiptDate || new Date().toISOString().slice(0, 10)}.csv`}
        headers={getReceiptExportData().headers}
        rows={getReceiptExportData().rows}
        onClose={() => setShowSheetsModal(false)}
        onNotify={showToast}
      />
    </div>
  );
}
