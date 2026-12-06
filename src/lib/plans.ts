import { PlanDefinition, PlanTier, StoreProfile, SubscriptionStatus } from '@/types';

export const ROLLING_DAYS = 30;
export const GRACE_DAYS = 3;

export const PLANS: Record<PlanTier, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Pelan Percubaan',
    priceRm: 0,
    scanQuota: 15,
    description: '15 Kuota Imbasan AI percuma untuk 30 hari pertama.',
    features: [
      '15 Kuota Imbasan AI (sah 30 hari dari pendaftaran)',
      'AI Gatekeeper (gambar dinding/kabur: 0 kuota ditolak)',
      'Penukar Karton ke Unit Runcit automatik',
      'Digital Buku 555 + peringatan WhatsApp 1-klik',
      'Pengesan Tarikh Luput stok',
    ],
  },
  asas: {
    id: 'asas',
    name: 'Pelan Asas',
    priceRm: 59,
    scanQuota: 150,
    description: 'Untuk kedai runcit & gerai harian yang aktif.',
    features: [
      '150 Kuota Imbasan AI / kitaran 30 hari dari tarikh bayaran',
      'Kuota ditetapkan semula ke 0 setiap kali pembaharuan',
      '3 hari tempoh ehsan selepas tamat kitaran 30 hari',
      'Anti-Resit Berganda & Pengesan Kenaikan Harga pembekal',
      'Digital Buku 555 tanpa had + eksport Excel & PDF',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pelan Pro',
    priceRm: 129,
    scanQuota: 500,
    badge: 'Paling Popular',
    description: 'Pilihan utama pasar mini & kedai serbaneka.',
    features: [
      '500 Kuota Imbasan AI / kitaran 30 hari dari tarikh bayaran',
      'Kuota ditetapkan semula ke 0 setiap kali pembaharuan',
      '3 hari tempoh ehsan tanpa kehilangan data stok & hutang',
      'Pengesan Tarikh Luput boleh laras + amaran stok kritikal',
      'Eksport terus ke Google Drive, Google Sheets & PDF',
    ],
  },
  bisnes: {
    id: 'bisnes',
    name: 'Pelan Bisnes',
    priceRm: 249,
    scanQuota: 1500,
    description: 'Untuk pemborong kecil & kedai berbilang pembekal.',
    features: [
      '1,500 Kuota Imbasan AI / kitaran 30 hari dari tarikh bayaran',
      'Kuota ditetapkan semula ke 0 setiap kali pembaharuan',
      '3 hari tempoh ehsan + sokongan WhatsApp keutamaan',
      'Semua ciri AI Gatekeeper & Anti-Resit Berganda',
      'Laporan penuh stok, resit FPX & Buku 555 tanpa had',
    ],
  },
};

export const PAID_PLANS: PlanDefinition[] = [PLANS.asas, PLANS.pro, PLANS.bisnes];

export interface SubscriptionEvaluation {
  status: SubscriptionStatus;
  daysLeftInCycle: number;
  graceDaysLeft: number;
  canScan: boolean;
  quotaRemaining: number;
}

export function evaluateSubscription(store: StoreProfile, now = new Date()): SubscriptionEvaluation {
  const endsAt = new Date(store.subscriptionEndsAt).getTime();
  const graceEndsAt = new Date(store.graceEndsAt).getTime();
  const current = now.getTime();
  const msPerDay = 1000 * 60 * 60 * 24;

  let status: SubscriptionStatus = 'active';
  let daysLeftInCycle = 0;
  let graceDaysLeft = 0;

  if (current <= endsAt) {
    status = 'active';
    daysLeftInCycle = Math.max(0, Math.ceil((endsAt - current) / msPerDay));
    graceDaysLeft = GRACE_DAYS;
  } else if (current <= graceEndsAt) {
    status = 'grace';
    daysLeftInCycle = 0;
    graceDaysLeft = Math.max(0, Math.ceil((graceEndsAt - current) / msPerDay));
  } else {
    status = 'expired';
    daysLeftInCycle = 0;
    graceDaysLeft = 0;
  }

  const quotaRemaining = Math.max(0, store.scanQuotaLimit - Math.max(0, store.scansUsed));
  const canScan = status !== 'expired' && quotaRemaining > 0;

  return {
    status,
    daysLeftInCycle,
    graceDaysLeft,
    canScan,
    quotaRemaining,
  };
}

/**
 * Kira kitaran 30 hari dari tarikh pembayaran (atau sambung +30 hari jika pelan berbayar masih aktif)
 * + 3 hari tempoh ehsan + tetapkan semula kuota imbasan ke 0.
 * Dasar naik taraf pertengahan kitaran: kuota baharu ditetapkan semula ke 0 mengikut had pelan baharu
 * (baki kuota pelan lama tidak dibawa ke hadapan).
 */
export function computeRollingRenewal(
  currentEndsAtIso: string | undefined,
  planTier: PlanTier,
  now = new Date()
) {
  const plan = PLANS[planTier];
  const currentEnd = currentEndsAtIso ? new Date(currentEndsAtIso) : null;
  const baseDate =
    currentEnd && currentEnd.getTime() > now.getTime() && planTier !== 'free'
      ? currentEnd
      : now;

  const subscriptionEndsAt = new Date(baseDate.getTime() + ROLLING_DAYS * 24 * 60 * 60 * 1000);
  const graceEndsAt = new Date(subscriptionEndsAt.getTime() + GRACE_DAYS * 24 * 60 * 60 * 1000);

  return {
    planTier,
    subscriptionStartedAt: now.toISOString(),
    subscriptionEndsAt: subscriptionEndsAt.toISOString(),
    graceEndsAt: graceEndsAt.toISOString(),
    scanQuotaLimit: plan.scanQuota,
    scansUsed: 0,
    quotaResetAt: now.toISOString(),
  };
}
