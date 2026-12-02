import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { StoreProvider } from '@/lib/store-context';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta',
  weight: ['400', '500', '600', '700', '800'],
});

export const metadata: Metadata = {
  title: 'SnapStok AI v4 — Pengurus Stok, Resit AI & Buku 555',
  description:
    'Aplikasi PWA kedai runcit Malaysia: AI Scan Resit + Penukar Karton ke Unit Runcit, AI Gatekeeper, Anti-Resit Berganda, Pengesan Tarikh Luput, dan Digital Buku 555 + WhatsApp 1-klik.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'SnapStok AI',
  },
  icons: {
    icon: '/icons/icon-192.svg',
    apple: '/icons/icon-192.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#059669',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ms" className={plusJakarta.variable}>
      <body className="antialiased">
        <StoreProvider>
          <ServiceWorkerRegister />
          {children}
        </StoreProvider>
      </body>
    </html>
  );
}
