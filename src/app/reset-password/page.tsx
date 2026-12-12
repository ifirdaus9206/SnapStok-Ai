'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import { CheckCircle2, Loader2, Lock, ShieldCheck } from 'lucide-react';

export default function ResetPasswordPage() {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

  useEffect(() => {
    if (!supabaseUrl || !supabaseKey) {
      setError('Konfigurasi pelayan tidak lengkap. Sila hubungi sokongan WhatsApp.');
      setChecking(false);
      return;
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const initRecovery = async () => {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const code = searchParams.get('code');

        if (code) {
          const { error: exchErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchErr) {
            setError(
              'Pautan tetapan semula tidak sah atau sudah tamat tempoh. Sila minta pautan baharu.'
            );
            setChecking(false);
            return;
          }
          setReady(true);
          setChecking(false);
          return;
        }

        // Semak hash URL (#access_token=...&refresh_token=...&type=recovery)
        const hash = window.location.hash.replace(/^#/, '');
        const hashParams = new URLSearchParams(hash);
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');

        if (accessToken && refreshToken) {
          const { error: sessErr } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessErr) {
            setError(
              'Pautan tetapan semula sudah luput. Sila kembali ke halaman log masuk dan minta pautan baharu.'
            );
            setChecking(false);
            return;
          }
          setReady(true);
          setChecking(false);
          return;
        }

        // Semak sesi aktif sedia ada
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          setReady(true);
        } else {
          setError(
            'Pautan tetapan semula kata laluan tidak ditemui atau sudah tamat tempoh. Sila minta pautan baharu.'
          );
        }
      } catch {
        setError('Gagal mengesahkan pautan tetapan semula. Sila cuba minta pautan baharu.');
      } finally {
        setChecking(false);
      }
    };

    void initRecovery();
  }, [supabaseUrl, supabaseKey]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('Kata laluan baharu mestilah sekurang-kurangnya 6 aksara.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Kata laluan baharu dan pengesahan tidak sepadan.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient(supabaseUrl, supabaseKey);
      const { error: updErr } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updErr) {
        setError(updErr.message || 'Gagal mengemas kini kata laluan. Sila cuba lagi.');
        return;
      }

      setSuccess(true);
    } catch {
      setError('Sambungan tergendala. Sila cuba sebentar lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-7 space-y-5">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="SnapStok AI"
            className="w-11 h-11 rounded-full object-cover border border-emerald-200"
          />
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">Tetapkan Kata Laluan Baharu</h1>
            <p className="text-xs text-slate-600">SnapStok AI — Keselamatan Akaun Kedai</p>
          </div>
        </div>

        {checking ? (
          <div className="py-8 flex flex-col items-center gap-2 text-slate-600 text-sm">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
            <span>Mengesahkan pautan tetapan semula...</span>
          </div>
        ) : success ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900 flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Kata laluan berjaya dikemas kini!</p>
                <p className="text-xs mt-1">
                  Anda kini boleh log masuk ke kedai anda menggunakan kata laluan baharu.
                </p>
              </div>
            </div>
            <Link
              href="/"
              className="w-full min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Kembali ke Halaman Log Masuk</span>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 font-semibold">
                {error}
              </div>
            )}

            {ready && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Kata Laluan Baharu
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 aksara"
                      className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Sahkan Kata Laluan Baharu
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Taip semula kata laluan baharu"
                      className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Simpan Kata Laluan Baharu</span>
                </button>
              </>
            )}

            <Link
              href="/"
              className="block w-full text-center text-xs font-semibold text-slate-600 hover:text-slate-900 py-1"
            >
              Kembali ke Log Masuk
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}
