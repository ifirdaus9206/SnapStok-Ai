import { PLANS } from '@/lib/plans';
import { PlanTier } from '@/types';

export function getToyyibPayBaseUrl(): string {
  const isSandbox = process.env.TOYYIBPAY_SANDBOX !== 'false';
  return isSandbox ? 'https://dev.toyyibpay.com' : 'https://toyyibpay.com';
}

export function isToyyibPayConfigured(): boolean {
  return Boolean(process.env.TOYYIBPAY_SECRET_KEY && process.env.TOYYIBPAY_CATEGORY_CODE);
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
  mode: 'live' | 'instant_preview';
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
    const mockBillCode = `FPX${Date.now().toString().slice(-8)}`;
    return {
      mode: 'instant_preview',
      billCode: mockBillCode,
      orderId,
      paymentUrl: `${params.appUrl}/?payment_status=success&plan=${params.planTier}&order_id=${orderId}&billcode=${mockBillCode}`,
      amountRm: plan.priceRm,
    };
  }

  const baseUrl = getToyyibPayBaseUrl();
  const form = new URLSearchParams({
    userSecretKey: process.env.TOYYIBPAY_SECRET_KEY || '',
    categoryCode: process.env.TOYYIBPAY_CATEGORY_CODE || '',
    billName: `SnapStok AI ${plan.name} (30 Hari)`,
    billDescription: `Langganan Rolling 30 Hari + 3 Hari Ehsan untuk ${params.storeName}`,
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
    throw new Error('Gagal berhubung dengan gerbang pembayaran FPX.');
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
