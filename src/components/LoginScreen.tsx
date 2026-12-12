'use client';

import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Store,
  User,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { PdpaModal } from '@/components/PdpaModal';

export function LoginScreen() {
  const { loginStore, showToast } = useStore();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pdpaAccepted, setPdpaAccepted] = useState(true);
  const [showPdpa, setShowPdpa] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [storeName, setStoreName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'forgot') {
      if (!email.trim()) {
        setError('Sila masukkan emel kedai anda.');
        return;
      }
      setLoading(true);
      try {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim() }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Gagal menghantar emel tetapan semula kata laluan.');
          return;
        }
        showToast(
          data.message ||
            `Pautan tetapan semula telah dihantar ke ${email.trim()}. Sila semak Inbox & folder Spam.`,
          'success'
        );
        setMode('login');
      } catch {
        setError('Sambungan tergendala. Sila cuba sebentar lagi.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'register' && !pdpaAccepted) {
      setError('Sila tandakan persetujuan Dasar Privasi & PDPA 2010 sebelum mendaftar.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { storeName, ownerName, phone, email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.store) {
        setError(data.error || 'Sila semak semula maklumat anda.');
        return;
      }

      loginStore(data.store);
    } catch {
      setError('Sambungan tergendala. Sila cuba sebentar lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'demo@kedairuncit.my',
          password: 'demo-password',
        }),
      });
      const data = await res.json();
      if (data.store) {
        loginStore(data.store);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid md:grid-cols-2 bg-white rounded-3xl shadow-2xl overflow-hidden">
        {/* Left Hero Panel */}
        <div className="bg-emerald-700 text-white p-8 md:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="Logo SnapStok AI"
                className="w-14 h-14 rounded-full shadow-md border-2 border-amber-300/60 object-cover bg-black"
              />
              <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide">
                <Camera className="w-3.5 h-3.5 text-emerald-200" />
                <span>SNAPSTOK AI v4 • PWA KEDAI RUNCIT</span>
              </div>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight leading-tight">
              Urus Stok, Resit &amp; Buku 555 Dalam Satu Aplikasi.
            </h1>
            <p className="mt-4 text-emerald-100 text-sm leading-relaxed">
              Tangkap gambar resit pembekal — AI kami tukarkan karton ke unit runcit secara
              automatik, pantau tarikh luput, dan hantar peringatan hutang WhatsApp 1-klik.
            </p>
          </div>

          <div className="mt-8 space-y-3 text-sm">
            {[
              'AI Gatekeeper: gambar kabur atau dinding tidak tolak kuota',
              'Anti-Resit Berganda elak stok termasuk dua kali',
              'Digital Buku 555 lengkap dengan peringatan WhatsApp 1-klik',
              'Kitaran 30 hari dari bayaran + 3 hari tempoh ehsan',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                <span className="text-emerald-50">{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Auth Form */}
        <div className="p-8 md:p-10 flex flex-col justify-center">
          <div className="flex items-center gap-2 mb-6 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 min-h-[44px] text-sm font-semibold rounded-lg transition ${
                mode === 'login' || mode === 'forgot'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Log Masuk Kedai
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 min-h-[44px] text-sm font-semibold rounded-lg transition ${
                mode === 'register'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Kedai Baru
            </button>
          </div>

          <h2 className="text-xl font-bold text-slate-900">
            {mode === 'login'
              ? 'Selamat Kembali!'
              : mode === 'forgot'
                ? 'Tetap Semula Kata Laluan'
                : 'Buka Akaun Kedai Anda'}
          </h2>
          <p className="text-sm text-slate-600 mt-1 mb-6">
            {mode === 'login'
              ? 'Masukkan emel dan kata laluan kedai anda untuk mula.'
              : mode === 'forgot'
                ? 'Masukkan emel kedai berdaftar untuk menerima pautan tetapan semula.'
                : 'Pelan Percubaan percuma: 15 Kuota Imbasan AI untuk 30 hari pertama.'}
          </p>

          {error && (
            <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nama Kedai
                  </label>
                  <div className="relative">
                    <Store className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      required
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      placeholder="Contoh: Kedai Runcit Barakah"
                      className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Nama Pemilik
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        required
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        placeholder="Encik Ahmad"
                        className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      No. Telefon
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0123456789"
                        className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Emel Kedai
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="kedai@contoh.my"
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Kata Laluan</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setError('');
                      }}
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      Lupa kata laluan?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 aksara"
                    className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            )}

            {mode === 'register' && (
              <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pdpaAccepted}
                  onChange={(e) => setPdpaAccepted(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-emerald-600 rounded"
                />
                <span>
                  Saya bersetuju dengan{' '}
                  <button
                    type="button"
                    onClick={() => setShowPdpa(true)}
                    className="font-bold text-emerald-700 underline"
                  >
                    Dasar Privasi &amp; Notis PDPA 2010
                  </button>{' '}
                  untuk pengurusan data kedai &amp; Buku 555.
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {mode === 'login'
                  ? 'Masuk ke Kedai Saya'
                  : mode === 'forgot'
                    ? 'Hantar Pautan Tetapan Semula'
                    : 'Daftar & Mula Sekarang'}
              </span>
            </button>

            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-xs font-semibold text-slate-600 hover:text-slate-900 py-1"
              >
                Kembali ke Log Masuk
              </button>
            )}
          </form>

          <div className="mt-5 pt-5 border-t border-slate-100 space-y-3">
            <button
              type="button"
              onClick={handleQuickDemoLogin}
              disabled={loading}
              className="w-full min-h-[44px] rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold text-sm flex items-center justify-center gap-2 transition"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Cuba Akaun Demo Kedai Runcit</span>
            </button>
            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowPdpa(true)}
                className="text-xs text-slate-600 hover:text-emerald-700 underline"
              >
                Baca Dasar Privasi &amp; PDPA 2010
              </button>
            </div>
          </div>
        </div>
      </div>

      <PdpaModal open={showPdpa} onClose={() => setShowPdpa(false)} />
    </div>
  );
}
