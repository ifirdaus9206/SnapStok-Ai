'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Share2,
  X,
} from 'lucide-react';
import {
  copyTableForGoogleSheets,
  downloadXlsxFile,
  shareXlsxForGoogleDrive,
} from '@/lib/google-export';

interface GoogleSheetsExportModalProps {
  open: boolean;
  title: string;
  fileName: string;
  headers: string[];
  rows: (string | number)[][];
  onClose: () => void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'warning') => void;
}

export function GoogleSheetsExportModal({
  open,
  title,
  fileName,
  headers,
  rows,
  onClose,
  onNotify,
}: GoogleSheetsExportModalProps) {
  const [copied, setCopied] = useState(false);
  const [downloadedName, setDownloadedName] = useState('');

  if (!open) return null;

  const xlsxDisplayName = fileName.replace(/\.csv$/i, '.xlsx').endsWith('.xlsx')
    ? fileName.replace(/\.csv$/i, '.xlsx')
    : `${fileName}.xlsx`;

  const handleDownloadXlsx = () => {
    const savedName = downloadXlsxFile({
      fileName: xlsxDisplayName,
      sheetName: 'SnapStok',
      headers,
      rows,
    });
    setDownloadedName(savedName);
    onNotify(
      `Fail Excel "${savedName}" (${rows.length} rekod siap diisi) disimpan di folder Muat Turun (Downloads). Tekan "Buka" untuk lihat terus dalam Google Sheets / Excel!`,
      'success'
    );
  };

  const handleShareToDrive = async () => {
    const { mode, xlsxName } = await shareXlsxForGoogleDrive({
      fileName: xlsxDisplayName,
      title,
      sheetName: 'SnapStok',
      headers,
      rows,
    });
    if (mode === 'shared') {
      onNotify(
        `Pilih "Simpan ke Drive / Save to Drive" untuk simpan fail "${xlsxName}" (${rows.length} rekod) secara kekal di Google Drive anda.`,
        'info'
      );
    } else {
      setDownloadedName(xlsxName);
      onNotify(
        `Fail "${xlsxName}" telah dimuat turun ke folder Downloads dengan semua ${rows.length} rekod.`,
        'success'
      );
    }
  };

  const handleCopyOnly = async () => {
    const ok = await copyTableForGoogleSheets(headers, rows);
    if (ok) {
      setCopied(true);
      onNotify(
        `${rows.length} baris data telah disalin! Sekarang tekan "Buka Google Sheets Baharu", tekan lama di petak A1 dan pilih Tampal (Paste).`,
        'success'
      );
    } else {
      onNotify(
        'Pelayar tidak membenarkan salin automatik. Sila gunakan butang 1 (Muat Turun Fail .xlsx) di atas.',
        'warning'
      );
    }
  };

  const handleOpenBlankSheets = () => {
    window.open('https://docs.google.com/spreadsheets/create', '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900 truncate">
                Simpan ke Google Sheets / Excel
              </h2>
              <p className="text-xs text-slate-600 truncate">
                {title} ({rows.length} rekod siap diisi)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Pratonton ringkas data supaya pelanggan yakin fail ADA ISI */}
        {rows.length > 0 && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-[11px] text-slate-700 space-y-1">
            <p className="font-extrabold text-slate-900">
              Pratonton Isi Fail ({rows.length} baris sedia disimpan):
            </p>
            <div className="overflow-x-auto">
              <p className="truncate font-semibold text-emerald-800">
                1. {rows[0].slice(0, 3).join(' • ')}
              </p>
              {rows[1] && (
                <p className="truncate text-slate-600">
                  2. {rows[1].slice(0, 3).join(' • ')}
                </p>
              )}
              {rows.length > 2 && (
                <p className="text-slate-500">+ {rows.length - 2} baris lagi...</p>
              )}
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          {/* Option 1: Real .xlsx download -> opens in Google Sheets / Excel WITH ALL DATA FILLED IN! */}
          <button
            type="button"
            onClick={handleDownloadXlsx}
            className="w-full min-h-[60px] text-left p-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white transition flex items-start gap-2.5 shadow-sm"
          >
            <Download className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-extrabold">
                1. Muat Turun Fail Excel / Google Sheets (.xlsx) — Terus Ada Data
              </p>
              <p className="text-[11px] text-emerald-100 mt-0.5 leading-snug">
                Semua {rows.length} rekod sudah siap diisi (tidak kosong). Disimpan terus di folder{' '}
                <strong>Downloads</strong> — tekan <strong>Buka</strong> untuk lihat dalam Google
                Sheets / Excel.
              </p>
            </div>
          </button>

          {downloadedName && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-900 font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                Tersimpan: <strong>{downloadedName}</strong> di folder Muat Turun (Downloads).
              </span>
            </div>
          )}

          {/* Option 2: Share real .xlsx to Google Drive */}
          <button
            type="button"
            onClick={() => void handleShareToDrive()}
            className="w-full min-h-[54px] text-left p-3.5 rounded-2xl border border-blue-200 bg-blue-50/60 hover:bg-blue-50 text-slate-900 transition flex items-start gap-2.5"
          >
            <Share2 className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-extrabold text-blue-950">
                2. Simpan Terus ke Google Drive / Kongsi (.xlsx)
              </p>
              <p className="text-[11px] text-slate-700 mt-0.5 leading-snug">
                Pada menu kongsi telefon, pilih <strong>Simpan ke Drive (Save to Drive)</strong>{' '}
                untuk muat naik fail Excel penuh data terus ke Google Drive anda.
              </p>
            </div>
          </button>

          {/* Option 3: Guided 2-Step Copy & Paste into Google Sheets */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5">
            <button
              type="button"
              onClick={() => void handleCopyOnly()}
              className="w-full text-left flex items-start gap-2.5"
            >
              {copied ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <Copy className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-xs font-extrabold text-slate-900">
                  3. {copied ? 'Data Berjaya Disalin! (Langkah 1 Selesai)' : 'Salin Jadual untuk Tampal ke Google Sheets'}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Jika anda mahu tampal sendiri ke dalam helaian Google Sheets baharu.
                </p>
              </div>
            </button>

            {copied && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 space-y-2 text-[11px] text-amber-950">
                <p className="leading-snug">
                  <strong>Langkah 2:</strong> Google Sheets akan dibuka <strong>kosong dahulu</strong>.
                  Tekan lama pada petak <strong>A1</strong> dan pilih <strong>Tampal (Paste)</strong>{' '}
                  — semua {rows.length} baris akan masuk &amp; tersimpan automatik di Drive.
                </p>
                <button
                  type="button"
                  onClick={handleOpenBlankSheets}
                  className="w-full min-h-[40px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center justify-center gap-1.5 transition"
                >
                  <span>Buka Google Sheets Baharu Sekarang</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
