import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import { computeRollingRenewal } from '@/lib/plans';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Terlalu banyak cubaan log masuk. Sila cuba semula dalam ${rl.retryAfterSec} saat.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '').trim();

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Sila masukkan emel dan kata laluan kedai anda.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    if (supabase) {
      const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authErr || !authData.user) {
        return NextResponse.json(
          { error: 'Emel atau kata laluan tidak sah. Sila cuba lagi.' },
          { status: 401 }
        );
      }

      const { data: storeRow } = await supabase
        .from('stores')
        .select('*')
        .eq('email', email)
        .maybeSingle();

      if (storeRow) {
        return NextResponse.json({
          ok: true,
          store: {
            id: storeRow.id,
            storeName: storeRow.store_name,
            ownerName: storeRow.owner_name,
            phone: storeRow.phone,
            email: storeRow.email,
            address: storeRow.address || '',
            planTier: storeRow.plan_tier,
            subscriptionStartedAt: storeRow.subscription_started_at,
            subscriptionEndsAt: storeRow.subscription_ends_at,
            graceEndsAt: storeRow.grace_ends_at,
            scanQuotaLimit: storeRow.scan_quota_limit,
            scansUsed: storeRow.scans_used,
            quotaResetAt: storeRow.quota_reset_at,
            demoCleared: Boolean(storeRow.demo_cleared),
          },
        });
      }
    }

    // Fallback sesi kedai apabila pangkalan data awan belum dipautkan
    const cycle = computeRollingRenewal(undefined, 'free');
    const derivedStoreName =
      email === 'demo@kedairuncit.my'
        ? 'Kedai Runcit Barakah'
        : `Kedai ${email.split('@')[0].replace(/[^a-zA-Z0-9]/g, ' ')}`;

    return NextResponse.json({
      ok: true,
      store: {
        id: `store-${Buffer.from(email).toString('hex').slice(0, 12)}`,
        storeName: derivedStoreName,
        ownerName: email === 'demo@kedairuncit.my' ? 'Encik Ahmad' : 'Pemilik Kedai',
        phone: '0123456789',
        email,
        address: 'Malaysia',
        ...cycle,
        demoCleared: false,
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Tidak dapat memproses log masuk buat masa ini.' },
      { status: 500 }
    );
  }
}
