import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`forgot:${ip}`, 5, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak permintaan tetapan semula kata laluan. Sila cuba lagi dalam ${rl.retryAfterSec} saat.`,
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'Sila masukkan alamat emel yang sah.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json(
        { error: 'Perkhidmatan tetapan semula kata laluan sedang diselenggara.' },
        { status: 503 }
      );
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL ||
      req.headers.get('origin') ||
      'https://snapstok.fzhab.online';
    const redirectTo = `${origin.replace(/\/+$/, '')}/reset-password`;

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });

    if (error) {
      const msg = error.message || '';
      if (/rate limit|too many|after \d+ seconds/i.test(msg)) {
        return NextResponse.json(
          {
            error:
              'Had penghantaran emel sementara dicapai. Sila tunggu 1-2 minit dan semak folder Inbox / Spam emel anda.',
          },
          { status: 429 }
        );
      }
      return NextResponse.json(
        { error: `Gagal menghantar emel tetapan semula: ${msg}` },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: `Pautan tetapan semula kata laluan telah dihantar ke ${email}. Sila semak Inbox dan juga folder Spam / Junk anda.`,
    });
  } catch {
    return NextResponse.json(
      { error: 'Ralat pelayan semasa menghantar emel tetapan semula. Sila cuba sebentar lagi.' },
      { status: 500 }
    );
  }
}
