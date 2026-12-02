import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import { computeRollingRenewal } from '@/lib/plans';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const storeName = String(body.storeName || '').trim();
    const ownerName = String(body.ownerName || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '').trim();

    if (!storeName || !ownerName || !phone || !email || password.length < 6) {
      return NextResponse.json(
        { error: 'Sila lengkapkan semua maklumat kedai (kata laluan minimum 6 aksara).' },
        { status: 400 }
      );
    }

    const cycle = computeRollingRenewal(undefined, 'free');
    const supabase = getSupabaseAdmin();

    if (supabase) {
      const { data: createdUser, error: userErr } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { storeName, ownerName, phone },
      });

      if (userErr) {
        return NextResponse.json(
          { error: 'Emel ini sudah didaftarkan. Sila log masuk menggunakan akaun anda.' },
          { status: 409 }
        );
      }

      const { data: storeRow, error: storeErr } = await supabase
        .from('stores')
        .insert({
          owner_user_id: createdUser.user?.id,
          store_name: storeName,
          owner_name: ownerName,
          phone,
          email,
          plan_tier: cycle.planTier,
          subscription_status: 'active',
          subscription_started_at: cycle.subscriptionStartedAt,
          subscription_ends_at: cycle.subscriptionEndsAt,
          grace_ends_at: cycle.graceEndsAt,
          scan_quota_limit: cycle.scanQuotaLimit,
          scans_used: 0,
          quota_reset_at: cycle.quotaResetAt,
          demo_cleared: false,
        })
        .select('*')
        .single();

      if (!storeErr && storeRow) {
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

    return NextResponse.json({
      ok: true,
      store: {
        id: `store-${Date.now()}`,
        storeName,
        ownerName,
        phone,
        email,
        address: 'Malaysia',
        ...cycle,
        demoCleared: false,
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Pendaftaran kedai tidak berjaya. Sila cuba sebentar lagi.' },
      { status: 500 }
    );
  }
}
