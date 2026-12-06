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
  buildCsvContent,
  copyTableForGoogleSheets,
  shareOrDownloadCsvForGoogleDrive,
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

  if (!open) return null;

  const handleCopyAndOpenSheets = async () => {
    const ok = await copyTableForGoogleSheets(headers, rows);
    if (ok) {
      setCopied(true);
      onNotify(
        'Jadual disalin! Google Sheets baharu dibuka — tekan lama di petak A1 dan pilih Tampal (Paste). Ia terus disimpan automatik di Google Drive anda.',
        'success'
      );
      window.open('https://docs.google.com/spreadsheets/create', '_blank', 'noopener,noreferrer');
    } else {
      onNotify('Tidak dapat menyalin automatik. Sila gunakan butang Muat Turun CSV di bawah.', 'warning');
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildCsvContent(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify(
      `Fail "${fileName}" disimpan dalam folder Muat Turun (Downloads) telefon/komputer anda.`,
      'success'
    );
  };

  const handleNativeShare = async () => {
    const mode = await shareOrDownloadCsvForGoogleDrive({
      fileName,
      title,
      headers,
      rows,
    });
    if (mode === 'shared') {
      onNotify(
        'Pilih "Save to Drive / Simpan ke Drive" pada menu kongsi supaya fail kekal disimpan di Google Drive anda.',
        'info'
      );
    } else {
      onNotify(`Fail "${fileName}" telah dimuat turun ke peranti anda.`, 'success');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Simpan ke Google Sheets / Drive Anda
              </h2>
              <p className="text-xs text-slate-600">
                {title} ({rows.length} baris data)
              </p>
            </div>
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

        <div className="space-y-2.5">
          {/* Option 1: Copy + Open sheets.new -> Auto-saves in customer's Google Drive! */}
          <button
            type="button"
            onClick={() => void handleCopyAndOpenSheets()}
            className="w-full min-h-[56px] text-left p-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white transition flex items-center justify-between gap-3 shadow-sm"
          >
            <div className="flex items-start gap-2.5">
              {copied ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <Copy className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-xs font-extrabold">
                  1. Salin Jadual &amp; Buka Google Sheets Baharu (Disyorkan)
                </p>
                <p className="text-[11px] text-emerald-100 mt-0.5">
                  Tampal (Paste) di petak A1 → terus tersimpan automatik dalam Google Drive anda.
                </p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 shrink-0" />
          </button>

          {/* Option 2: Direct Download CSV to Phone Downloads / PC */}
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="w-full min-h-[52px] text-left p-3.5 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-900 transition flex items-start gap-2.5"
          >
            <Download className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-extrabold">2. Muat Turun Fail Excel / CSV ({fileName})</p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Disimpan terus ke folder <strong>Downloads</strong> telefon/komputer anda.
              </p>
            </div>
          </button>

          {/* Option 3: Native Share to Google Drive */}
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="w-full min-h-[52px] text-left p-3.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-900 transition flex items-start gap-2.5"
          >
            <Share2 className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-extrabold">3. Kongsi Fail ke Google Drive / WhatsApp</p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Pada menu kongsi telefon, pilih <strong>Simpan ke Drive (Save to Drive)</strong>{' '}
                bukan pratonton sementara.
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
