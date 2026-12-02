# SnapStok AI v4 (Next.js 15 PWA)

Aplikasi web progresif (PWA) pengurus stok kedai runcit & pasar mini Malaysia — dibina dengan **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase**, **Gemini Vision**, **ToyyibPay FPX**, dan **Google Sheets Apps Script Webhook**.

> **Prinsip Paparan Pelanggan:** Tiada sebarang arahan, borang tetapan kunci API, atau maklumat teknikal dipaparkan pada skrin pelanggan. Semua integrasi dikawal 100% melalui pemboleh ubah persekitaran pelayan (Vercel / `.env`).

---

## Ciri-Ciri Utama SnapStok AI v4

1. **AI Scan Resit + Penukar Karton ke Unit Runcit**
   - Tangkap gambar terus daripada kamera telefon atau muat naik daripada galeri.
   - Menukar kuantiti borong/karton (`2 karton x 24`) kepada jumlah unit runcit (`48 unit`), mengira kos seunit & cadangan harga jualan secara automatik.
2. **AI Gatekeeper (0 Kuota Ditolak untuk Gambar Dinding/Kabur)**
   - Menyaring gambar dinding, selfie, objek bukan resit, atau gambar terlalu kabur sebelum menolak kuota imbasan pelanggan.
3. **Anti-Resit Berganda**
   - Mengesan duplikasi melalui **SHA-256 hash gambar** dan **cap jari resit** (`Pembekal + No Resit + Tarikh + Jumlah`) supaya stok tidak termasuk dua kali dan kuota tidak ditolak.
4. **Digital Buku 555 + WhatsApp 1-Klik**
   - Rekod hutang pelanggan, terima bayaran separa/penuh, dan hantar peringatan mesra 1-klik ke WhatsApp (`wa.me/60...`).
5. **Pengesan Tarikh Luput**
   - Tapisan pantas **Tamat Tempoh**, **Kritikal (≤ 7 hari)**, dan **Amaran (≤ 30 hari)** dengan amaran terus di papan pemuka.
6. **Log Masuk Kedai (Multi-Tenant)**
   - Skrin *Log Masuk Kedai* & *Daftar Kedai Baru* disokong Supabase Auth (dengan sesi demo segera untuk cubaan pantas).
7. **Pembayaran FPX ToyyibPay + Webhook**
   - `POST /api/payment/toyyibpay/create-bill` & `POST /api/payment/toyyibpay/webhook`.
8. **Langganan Rolling 30 Hari + 3 Hari Tempoh Ehsan + Auto-Reset Kuota ke 0 + Kosongkan Data Demo**
   - Pembaharuan automatik menambah 30 hari + 3 hari tempoh ehsan, menetapkan semula `scans_used = 0`, dan mengosongkan semua rekod demo (`is_demo = true`) tanpa menjejaskan data sebenar.
   - Pelanggan juga boleh menekan butang **Kosongkan Data Demo** secara manual bila-bila masa.
9. **Google Sheets Apps Script Webhook**
   - Skrip sedia pasang di `google-apps-script/SnapStokWebhook.gs` untuk sandaran senyap ke Google Sheets (`Resit_Imbasan`, `Stok_Inventori`, `Buku_555`, `Langganan_FPX`).

---

## Panduan Pemasangan (Untuk Pentadbir Sistem)

### 1. Pasang Pakej & Jalankan Secara Lokal
```bash
npm install
cp .env.example .env.local
npm run dev
```

### 2. Sediakan Pangkalan Data Supabase
1. Buka **Supabase Dashboard → SQL Editor**.
2. Jalankan keseluruhan fail [`supabase/schema.sql`](supabase/schema.sql).
3. Salin `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` ke Vercel Environment Variables.

### 3. Sediakan Gemini Vision, ToyyibPay FPX & Google Sheets Webhook (Vercel Env)
Rujuk [`.env.example`](.env.example):
- `GEMINI_API_KEY` — untuk AI Gatekeeper + OCR Resit.
- `TOYYIBPAY_SECRET_KEY`, `TOYYIBPAY_CATEGORY_CODE`, `TOYYIBPAY_SANDBOX` — untuk pembayaran FPX ToyyibPay.
- `GOOGLE_SHEETS_WEBHOOK_URL` & `GOOGLE_SHEETS_WEBHOOK_SECRET` — daripada Web App Deployment [`google-apps-script/SnapStokWebhook.gs`](google-apps-script/SnapStokWebhook.gs).
- `NEXT_PUBLIC_APP_URL` — URL produksi Vercel anda (contoh: `https://snapstok.vercel.app`).
