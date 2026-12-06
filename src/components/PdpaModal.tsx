'use client';

import React from 'react';
import { ShieldCheck, X } from 'lucide-react';

interface PdpaModalProps {
  open: boolean;
  onClose: () => void;
}

export function PdpaModal({ open, onClose }: PdpaModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdpa-title"
    >
      <div className="bg-white rounded-3xl w-full max-w-lg max-h-[85vh] overflow-y-auto p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <h2 id="pdpa-title" className="text-base font-extrabold text-slate-900">
              Dasar Privasi &amp; Notis PDPA 2010
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Dasar Privasi"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
          <p>
            <strong>SnapStok AI</strong> mematuhi{' '}
            <strong>Akta Perlindungan Data Peribadi 2010 (PDPA) Malaysia</strong> dalam memproses
            maklumat kedai, gambar resit dan rekod Buku 555 anda.
          </p>
          <div>
            <p className="font-bold text-slate-900">1. Data Yang Dikumpul</p>
            <p>
              Nama kedai, nama pemilik, alamat emel, nombor telefon, rekod inventori, gambar resit
              pembekal, serta rekod hutang pelanggan (Buku 555) yang anda masukkan sendiri.
            </p>
          </div>
          <div>
            <p className="font-bold text-slate-900">2. Penggunaan Nombor Telefon Buku 555 &amp; WhatsApp</p>
            <p>
              Nombor telefon pelanggan dalam Buku 555 hanya digunakan oleh pemilik kedai untuk
              membuka pautan peringatan WhatsApp secara terus dari peranti anda. SnapStok AI{' '}
              <strong>tidak pernah</strong> menghantar mesej automatik atau menjual nombor telefon
              pelanggan anda kepada pihak ketiga.
            </p>
          </div>
          <div>
            <p className="font-bold text-slate-900">3. Keselamatan &amp; Kawalan Data</p>
            <p>
              Sesi akaun akan log keluar secara automatik selepas 30 minit tidak aktif. Anda boleh
              mengeksport semua data stok &amp; Buku 555 ke Google Drive, Excel (CSV) atau PDF
              bila-bila masa, dan memadam rekod contoh (DEMO) tanpa menjejaskan data sebenar kedai
              anda.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition"
        >
          Faham &amp; Tutup
        </button>
      </div>
    </div>
  );
}
