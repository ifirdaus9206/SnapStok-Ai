import { PlanDefinition, PlanTier, StoreProfile, SubscriptionStatus } from '@/types';

export const ROLLING_DAYS = 30;
export const GRACE_DAYS = 3;

export const PLANS: Record<PlanTier, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Percubaan',
    priceRm: 0,
    scanQuota: 15,
    description: 'Sesuai untuk mencuba AI Scan Resit & Buku 555.',
    features: [
      '15 imbasan resit AI / 30 hari',
      'AI Gatekeeper (gambar kabur tidak tolak kuota)',
      'Penukar Karton ke Unit Runcit automatik',
      'Digital Buku 555 + WhatsApp 1-klik',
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
      '150 imbasan resit AI / Rolling 30 hari',
      'Auto-Reset kuota ke 0 setiap pembaharuan',
      '3 hari tempoh ehsan selepas tamat langganan',
      'Anti-Resit Berganda & Penukar Karton automatik',
      'Digital Buku 555 tanpa had + WhatsApp 1-klik',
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
      '500 imbasan resit AI / Rolling 30 hari',
      'Auto-Reset kuota ke 0 setiap pembaharuan',
      '3 hari tempoh ehsan tanpa gangguan data',
      'Pengesan Tarikh Luput + amaran stok kritikal',
      'Sandaran rekod automatik ke awan',
    ],
  },
  bisnes: {
    id: 'bisnes',
    name: 'Pelan Bisnes',
    priceRm: 249,
    scanQuota: 1500,
    description: 'Untuk pemborong kecil & kedai berbilang pembekal.',
    features: [
      '1,500 imbasan resit AI / Rolling 30 hari',
      'Auto-Reset kuota ke 0 setiap pembaharuan',
      '3 hari tempoh ehsan + sokongan keutamaan',
      'Semua ciri AI Gatekeeper & Anti-Resit Berganda',
      'Laporan penuh stok & Buku 555 tanpa had',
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

  const quotaRemaining = Math.max(0, store.scanQuotaLimit - store.scansUsed);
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
 * Kira tarikh tamat Rolling 30 Hari + 3 Hari Tempoh Ehsan + Auto-Reset Kuota ke 0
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
    scansUsed: 0, // Auto-Reset Kuota ke 0
    quotaResetAt: now.toISOString(),
  };
}
