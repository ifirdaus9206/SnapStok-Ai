import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase-server';
import { isToyyibPayConfigured } from '@/lib/toyyibpay';

/**
 * Endpoint semakan kesihatan pelayan (tiada sebarang kunci rahsia didedahkan).
 * Boleh dibuka di https://domain-anda.vercel.app/api/health oleh pentadbir.
 */
export async function GET() {
  const rawKey = (process.env.GEMINI_API_KEY || '').trim();
  const aiKeyType = !rawKey
    ? 'missing'
    : rawKey.startsWith('AQ.')
      ? 'vertex_express'
      : rawKey.startsWith('AIza')
        ? 'ai_studio'
        : 'unknown_format';

  return NextResponse.json({
    ok: true,
    version: '4.1.0',
    aiConfigured: Boolean(rawKey),
    aiKeyType,
    supabaseConfigured: isSupabaseConfigured(),
    toyyibpayConfigured: isToyyibPayConfigured(),
  });
}
