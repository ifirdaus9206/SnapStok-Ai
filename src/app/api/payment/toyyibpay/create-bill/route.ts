import { NextRequest, NextResponse } from 'next/server';
import { createToyyibPayBill } from '@/lib/toyyibpay';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { PlanTier } from '@/types';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`pay:${ip}`, 6, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Sila tunggu ${rl.retryAfterSec} saat sebelum memulakan bil FPX baharu bagi mengelakkan bayaran berganda.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const planTier = body.planTier as Exclude<PlanTier, 'free'>;

    if (!['asas', 'pro', 'bisnes'].includes(planTier)) {
      return NextResponse.json({ error: 'Pelan langganan tidak sah.' }, { status: 400 });
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL ||
      req.headers.get('origin') ||
      'http://localhost:3000';

    const bill = await createToyyibPayBill({
      storeId: String(body.storeId || 'local-store'),
      storeName: String(body.storeName || 'Kedai Runcit'),
      ownerName: String(body.ownerName || 'Pemilik Kedai'),
      email: String(body.email || 'kedai@snapstok.my'),
      phone: String(body.phone || '0123456789'),
      planTier,
      appUrl: origin.replace(/\/$/, ''),
    });

    const supabase = getSupabaseAdmin();
    if (supabase && body.storeId && /^[0-9a-f-]{36}$/i.test(body.storeId)) {
      await supabase.from('payment_transactions').insert({
        store_id: body.storeId,
        bill_code: bill.billCode,
        order_id: bill.orderId,
        plan_tier: planTier,
        amount_rm: bill.amountRm,
        status: 'pending',
      });
    }

    return NextResponse.json({
      ok: true,
      ...bill,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Tidak dapat memulakan pembayaran FPX buat masa ini.',
      },
      { status: 500 }
    );
  }
}
