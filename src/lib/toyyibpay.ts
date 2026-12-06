import { PLANS } from '@/lib/plans';
import { PlanTier } from '@/types';

export function getToyyibPayBaseUrl(): string {
  const isSandbox = process.env.TOYYIBPAY_SANDBOX !== 'false';
  return isSandbox ? 'https://dev.toyyibpay.com' : 'https://toyyibpay.com';
}

export function isToyyibPayConfigured(): boolean {
  return Boolean(
    (process.env.TOYYIBPAY_SECRET_KEY || '').trim() &&
      (process.env.TOYYIBPAY_CATEGORY_CODE || '').trim()
  );
}

export interface CreateToyyibPayBillParams {
  storeId: string;
  storeName: string;
  ownerName: string;
  email: string;
  phone: string;
  planTier: Exclude<PlanTier, 'free'>;
  appUrl: string;
}

export interface CreateToyyibPayBillResult {
  mode: 'live';
  billCode: string;
  orderId: string;
  paymentUrl: string;
  amountRm: number;
}

export async function createToyyibPayBill(
  params: CreateToyyibPayBillParams
): Promise<CreateToyyibPayBillResult> {
  const plan = PLANS[params.planTier];
  const orderId = `SSV4-${params.planTier.toUpperCase()}-${Date.now()}`;
  const amountSen = Math.round(plan.priceRm * 100);

  if (!isToyyibPayConfigured()) {
    throw new Error(
      'Pembayaran FPX dalam talian sedang diselenggara buat sementara waktu. Sila hubungi sokongan WhatsApp kami untuk pengaktifan pelan.'
    );
  }

  const baseUrl = getToyyibPayBaseUrl();
  const form = new URLSearchParams({
    userSecretKey: (process.env.TOYYIBPAY_SECRET_KEY || '').trim(),
    categoryCode: (process.env.TOYYIBPAY_CATEGORY_CODE || '').trim(),
    billName: `SnapStok AI ${plan.name} (30 Hari)`,
    billDescription: `Langganan Kitaran 30 Hari + 3 Hari Ehsan untuk ${params.storeName}`,
    billPriceSetting: '1',
    billPayorInfo: '1',
    billAmount: String(amountSen),
    billReturnUrl: `${params.appUrl}/?payment_return=1&plan=${params.planTier}&order_id=${orderId}`,
    billCallbackUrl: `${params.appUrl}/api/payment/toyyibpay/webhook`,
    billExternalReferenceNo: `${orderId}|${params.storeId}|${params.planTier}`,
    billTo: params.ownerName || params.storeName,
    billEmail: params.email,
    billPhone: params.phone.replace(/\D/g, '') || '0123456789',
    billSplitPayment: '0',
    billPaymentChannel: '0', // 0 = FPX
    billChargeToCustomer: '0',
  });

  const res = await fetch(`${baseUrl}/index.php/api/createBill`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });

  if (!res.ok) {
    throw new Error('Gagal berhubung dengan gerbang pembayaran FPX. Sila cuba sebentar lagi.');
  }

  const data = await res.json();
  const billCode = Array.isArray(data) ? data[0]?.BillCode : data?.BillCode;

  if (!billCode) {
    throw new Error('Kod bil FPX tidak diterima daripada gerbang pembayaran.');
  }

  return {
    mode: 'live',
    billCode,
    orderId,
    paymentUrl: `${baseUrl}/${billCode}`,
    amountRm: plan.priceRm,
  };
}

/**
 * Sahkan status bayaran FPX terus di pelayan ToyyibPay (elak manipulasi URL oleh pengguna)
 */
export async function verifyToyyibPayBillPaid(billCode: string): Promise<boolean> {
  if (!isToyyibPayConfigured() || !billCode) return false;
  const baseUrl = getToyyibPayBaseUrl();
  const form = new URLSearchParams({
    billCode,
    billpaymentStatus: '1',
  });

  try {
    const res = await fetch(`${baseUrl}/index.php/api/getBillTransactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    if (!res.ok) return false;
    const rows = await res.json();
    return Array.isArray(rows) && rows.some((r) => String(r?.billpaymentStatus) === '1');
  } catch {
    return false;
  }
}
