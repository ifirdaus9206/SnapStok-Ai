import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import { computeRollingRenewal, PLANS } from '@/lib/plans';
import { forwardToGoogleSheets } from '@/lib/sheets-webhook';
import { PlanTier } from '@/types';

/**
 * ToyyibPay FPX Server-to-Server Callback Webhook
 * Menerima status_id = '1' (Berjaya), '2' (Menunggu), '3' (Gagal)
 * Apabila berjaya:
 *  - Aktifkan Langganan Rolling 30 Hari + 3 Hari Tempoh Ehsan
 *  - Auto-Reset Kuota Imbasan ke 0
 *  - Kosongkan Data Demo secara automatik
 *  - Rekod senyap ke Google Sheets Webhook (jika aktif di pelayan)
 */
export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';
    let payload: Record<string, string> = {};

    if (contentType.includes('application/json')) {
      payload = await req.json();
    } else {
      const formData = await req.formData();
      formData.forEach((value, key) => {
        payload[key] = String(value);
      });
    }

    const statusId = String(payload.status_id || payload.status || '');
    const billCode = String(payload.billcode || payload.billCode || '');
    const orderRef = String(payload.order_id || payload.refno || '');
    const transactionRef = String(payload.refno || payload.transaction_id || '');

    // Format billExternalReferenceNo: "ORDER_ID|STORE_ID|PLAN_TIER"
    const [orderId, storeId, rawPlan] = orderRef.split('|');
    const planTier = (['asas', 'pro', 'bisnes'].includes(rawPlan) ? rawPlan : 'pro') as Exclude<
      PlanTier,
      'free'
    >;
    const plan = PLANS[planTier];

    const supabase = getSupabaseAdmin();

    if (statusId === '1') {
      const renewal = computeRollingRenewal(undefined, planTier);

      if (supabase && storeId && /^[0-9a-f-]{36}$/i.test(storeId)) {
        await supabase
          .from('payment_transactions')
          .update({
            status: 'paid',
            toyyibpay_status_id: statusId,
            transaction_ref: transactionRef,
            webhook_payload: payload,
            paid_at: new Date().toISOString(),
          })
          .eq('bill_code', billCode);

        await supabase.rpc('activate_rolling_subscription', {
          p_store_id: storeId,
          p_plan_tier: planTier,
          p_quota_limit: plan.scanQuota,
        });
      }

      void forwardToGoogleSheets({
        event: 'payment_confirmed',
        storeName: storeId || 'Kedai Runcit',
        data: {
          orderId: orderId || orderRef,
          billCode,
          planTier,
          amountRm: plan.priceRm,
          subscriptionEndsAt: renewal.subscriptionEndsAt,
          graceEndsAt: renewal.graceEndsAt,
        },
      });

      return NextResponse.json({
        ok: true,
        status: 'paid',
        renewal,
      });
    }

    if (supabase && billCode) {
      await supabase
        .from('payment_transactions')
        .update({
          status: statusId === '3' ? 'failed' : 'pending',
          toyyibpay_status_id: statusId,
          webhook_payload: payload,
        })
        .eq('bill_code', billCode);
    }

    return NextResponse.json({ ok: true, status: statusId === '3' ? 'failed' : 'pending' });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
