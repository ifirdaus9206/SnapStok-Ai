'use client';

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Camera,
  CheckCircle2,
  Loader2,
  Plus,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { InventoryBatch, InventoryItem } from '@/types';
import { formatDateMY } from '@/lib/utils';

interface DetectedDate {
  label: string;
  isoDate: string;
  type: 'exp' | 'mfg' | 'unknown';
  rawText: string;
  monthOnlyInferred?: boolean;
}

interface ExpiryScanResult {
  found: boolean;
  recommendedExpiryDate?: string;
  confidence: 'high' | 'medium' | 'low';
  monthOnlyInferred?: boolean;
  note?: string;
  detectedDates?: DetectedDate[];
}

interface ExpiryPackageModalProps {
  item: InventoryItem | null;
  canScan: boolean;
  onQuotaDeduct: () => void;
  onClose: () => void;
  onSave: (
    itemId: string,
    patch: Partial<InventoryItem>,
    logAction: string
  ) => void;
}

async function resizeImage(file: File, maxSide: number, quality: number): Promise<string> {
  const raw = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(file);
  });
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > maxSide || height > maxSide) {
        if (width >= height) {
          height = Math.round((height * maxSide) / width);
          width = maxSide;
        } else {
          width = Math.round((width * maxSide) / height);
          height = maxSide;
        }
      }
      const c = document.createElement('canvas');
      c.width = width;
      c.height = height;
      const ctx = c.getContext('2d');
      if (!ctx) return resolve(raw);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(raw);
    img.src = raw;
  });
}

export function ExpiryPackageModal({
  item,
  canScan,
  onQuotaDeduct,
  onClose,
  onSave,
}: ExpiryPackageModalProps) {
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);

  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ExpiryScanResult | null>(null);
  const [selectedDate, setSelectedDate] = useState(item?.expiryDate || '');
  const [noExpiry, setNoExpiry] = useState(Boolean(item?.noExpiry));
  const [thumbUrl, setThumbUrl] = useState(item?.productImage || '');
  const [batches, setBatches] = useState<InventoryBatch[]>(
    item?.expiryBatches && item.expiryBatches.length > 0
      ? [...item.expiryBatches].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
      : item?.expiryDate
        ? [
            {
              id: `batch-init-${item.id}`,
              expiryDate: item.expiryDate,
              qty: item.totalUnits,
              addedAt: item.updatedAt,
            },
          ]
        : []
  );
  const [newBatchDate, setNewBatchDate] = useState('');
  const [newBatchQty, setNewBatchQty] = useState('');

  if (!item) return null;

  const handleImageFile = async (file: File) => {
    if (!canScan) {
      setScanResult({
        found: false,
        confidence: 'low',
        note: 'Kuota Imbasan AI anda telah habis atau langganan tamat. Sila pilih tarikh melalui kalendar atau naik taraf pelan.',
      });
      return;
    }

    setScanning(true);
    setScanResult(null);
    try {
      const [ocrImg, smallThumb] = await Promise.all([
        resizeImage(file, 1200, 0.85),
        resizeImage(file, 160, 0.72),
      ]);
      setThumbUrl(smallThumb);

      const res = await fetch('/api/scan-expiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: ocrImg, mimeType: 'image/jpeg' }),
      });
      const data = (await res.json()) as ExpiryScanResult;
      setScanResult(data);
      if (data.found && data.recommendedExpiryDate) {
        onQuotaDeduct(); // Potong 1 kuota apabila AI berjaya baca tarikh luput bungkusan
        setSelectedDate(data.recommendedExpiryDate);
        setNoExpiry(false);
      }
    } catch {
      setScanResult({
        found: false,
        confidence: 'low',
        note: 'Gagal membaca tarikh luput. Sila pilih tarikh melalui kalendar di bawah.',
      });
    } finally {
      setScanning(false);
    }
  };

  const handleAddBatch = () => {
    const qtyNum = parseInt(newBatchQty, 10);
    if (!newBatchDate || !Number.isFinite(qtyNum) || qtyNum < 1) return;
    const next = [...batches];
    const idx = next.findIndex((b) => b.expiryDate === newBatchDate);
    if (idx !== -1) {
      next[idx] = { ...next[idx], qty: next[idx].qty + qtyNum };
    } else {
      next.push({
        id: `batch-${Date.now()}`,
        expiryDate: newBatchDate,
        qty: qtyNum,
        addedAt: new Date().toISOString(),
      });
    }
    next.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    setBatches(next);
    setSelectedDate(next[0].expiryDate);
    setNoExpiry(false);
    setNewBatchDate('');
    setNewBatchQty('');
  };

  const handleConfirmSave = () => {
    let finalBatches = [...batches];
    if (!noExpiry && selectedDate) {
      if (finalBatches.length === 0) {
        finalBatches = [
          {
            id: `batch-${Date.now()}`,
            expiryDate: selectedDate,
            qty: item.totalUnits,
            addedAt: new Date().toISOString(),
          },
        ];
      } else if (!finalBatches.some((b) => b.expiryDate === selectedDate)) {
        finalBatches[0] = { ...finalBatches[0], expiryDate: selectedDate };
      }
      finalBatches.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    }

    const earliest = noExpiry
      ? ''
      : finalBatches.length > 0
        ? finalBatches[0].expiryDate
        : selectedDate;

    onSave(
      item.id,
      {
        expiryDate: earliest,
        expiryBatches: noExpiry ? [] : finalBatches,
        noExpiry,
        expiryNeedsConfirm: false,
        productImage: thumbUrl || item.productImage,
      },
      noExpiry
        ? 'Ditanda sebagai produk tidak luput'
        : `Kemas kini tarikh luput: ${earliest || 'Tiada'}`
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {thumbUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={thumbUrl}
                alt={item.productName}
                className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <CalendarClock className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-slate-900 truncate">
                Tarikh Luput &amp; Gambar Bungkusan
              </h2>
              <p className="text-xs text-slate-600 truncate">{item.productName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Panduan Gambar Bungkusan */}
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 space-y-1">
          <p className="font-bold flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>Imbas Bungkusan Produk (Bukan Resit)</span>
          </p>
          <p>
            Ambil gambar bahagian tarikh luput (<strong>EXP / Best Before / Luput</strong>) pada
            bungkusan dengan jelas tanpa silau. AI membezakan tarikh pengeluaran (MFG) daripada
            tarikh luput (EXP) secara automatik.
          </p>
        </div>

        {/* Camera / Gallery Inputs */}
        <input
          ref={camRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleImageFile(f);
            e.target.value = '';
          }}
          className="hidden"
        />
        <input
          ref={galRef}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleImageFile(f);
            e.target.value = '';
          }}
          className="hidden"
        />

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={scanning}
            onClick={() => camRef.current?.click()}
            className="min-h-[46px] flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
          >
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            <span>{scanning ? 'AI Membaca...' : 'Tangkap Bungkusan'}</span>
          </button>
          <button
            type="button"
            disabled={scanning}
            onClick={() => galRef.current?.click()}
            className="min-h-[46px] flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold disabled:opacity-60"
          >
            <Upload className="w-4 h-4" />
            <span>Pilih Galeri</span>
          </button>
        </div>

        {/* AI Expiry Scan Result & Confidence + Multiple Dates Picker */}
        {scanResult && (
          <div
            className={`rounded-xl p-3.5 border text-xs space-y-2 ${
              scanResult.found && scanResult.confidence === 'high'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold flex items-center gap-1.5">
                {scanResult.confidence === 'high' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-700" />
                )}
                <span>
                  {scanResult.confidence === 'high'
                    ? 'Tarikh Luput Dikesan (Keyakinan Tinggi)'
                    : 'Sila Sahkan Tarikh Luput'}
                </span>
              </span>
            </div>
            {scanResult.note && <p>{scanResult.note}</p>}
            {scanResult.monthOnlyInferred && (
              <p className="font-semibold">
                Nota: Hanya bulan &amp; tahun ditemui — sistem tetapkan ke hari terakhir bulan
                tersebut.
              </p>
            )}
            {Array.isArray(scanResult.detectedDates) && scanResult.detectedDates.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="font-bold">Tarikh ditemui pada bungkusan (klik untuk pilih):</p>
                <div className="flex flex-wrap gap-1.5">
                  {scanResult.detectedDates.map((d, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSelectedDate(d.isoDate);
                        setNoExpiry(false);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold ${
                        selectedDate === d.isoDate
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : d.type === 'mfg'
                            ? 'bg-slate-100 text-slate-500 border-slate-300 line-through'
                            : 'bg-white text-slate-900 border-slate-300'
                      }`}
                    >
                      {d.type === 'mfg' ? 'MFG (Abaikan): ' : 'EXP: '}
                      {d.rawText} → {formatDateMY(d.isoDate)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Calendar Picker + No Expiry Toggle */}
        <div className="space-y-2.5 pt-1">
          <label className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <input
              type="checkbox"
              checked={noExpiry}
              onChange={(e) => setNoExpiry(e.target.checked)}
              className="w-4 h-4 accent-emerald-600"
            />
            <span>Tiada tarikh luput (cth: garam, gula, tisu)</span>
          </label>

          {!noExpiry && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Pilih Tarikh Luput (Kalendar)
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 font-bold text-sm"
              />
            </div>
          )}
        </div>

        {/* Multi-Batch FIFO Section */}
        {!noExpiry && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2 text-xs">
            <p className="font-extrabold text-slate-900">
              Batch Tarikh Luput Berbeza (FIFO — Stok Lama Jual Dahulu)
            </p>
            {batches.length > 0 && (
              <div className="space-y-1.5">
                {batches.map((b, i) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-slate-200"
                  >
                    <span>
                      <strong>Batch {i + 1}:</strong> {formatDateMY(b.expiryDate)}
                      {i === 0 && (
                        <span className="ml-1.5 text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                          JUAL DAHULU
                        </span>
                      )}
                    </span>
                    <span className="font-bold">
                      {b.qty} {item.unitLabel}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <input
                type="date"
                value={newBatchDate}
                onChange={(e) => setNewBatchDate(e.target.value)}
                className="flex-1 min-h-[38px] px-2 rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={newBatchQty}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/[^0-9]/g, '');
                  setNewBatchQty(digitsOnly);
                }}
                className="w-16 min-h-[38px] px-2 rounded-lg border border-slate-300 bg-white font-bold text-center"
                placeholder="Qty"
              />
              <button
                type="button"
                onClick={handleAddBatch}
                className="min-h-[38px] px-3 rounded-lg bg-slate-900 text-white font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Batch</span>
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleConfirmSave}
          className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition"
        >
          Sahkan &amp; Simpan Tarikh Luput
        </button>
      </div>
    </div>
  );
}
