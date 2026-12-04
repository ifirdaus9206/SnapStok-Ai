import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase-server';
import { isToyyibPayConfigured } from '@/lib/toyyibpay';

/**
 * Endpoint semakan kesihatan pelayan (tiada sebarang kunci rahsia didedahkan).
 * - GET /api/health         -> semak status env vars
 * - GET /api/health?test=1  -> uji sambungan terus ke Gemini API dan papar kod HTTP
 */
export async function GET(req: NextRequest) {
  const rawKey = (process.env.GEMINI_API_KEY || '').trim();
  const aiKeyType = !rawKey
    ? 'missing'
    : rawKey.startsWith('AQ.')
      ? 'vertex_express'
      : rawKey.startsWith('AIza')
        ? 'ai_studio'
        : 'unknown_format';

  const runLiveTest = req.nextUrl.searchParams.get('test') === '1';
  let liveAiTest: Record<string, unknown> | undefined;

  if (runLiveTest && rawKey) {
    const model = 'gemini-2.0-flash';
    const url = rawKey.startsWith('AQ.')
      ? `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent?key=${encodeURIComponent(
          rawKey
        )}`
      : `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          rawKey
        )}`;

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Balas OK sahaja.' }] }],
        }),
      });
      const bodyText = await res.text();
      liveAiTest = {
        model,
        httpStatus: res.status,
        ok: res.ok,
        detail: res.ok ? 'Gemini API berjaya dihubungi!' : bodyText.slice(0, 260),
      };
    } catch (err) {
      liveAiTest = {
        model,
        ok: false,
        detail: err instanceof Error ? err.message : 'Network error',
      };
    }
  }

  return NextResponse.json({
    ok: true,
    version: '4.1.1',
    aiConfigured: Boolean(rawKey),
    aiKeyType,
    supabaseConfigured: isSupabaseConfigured(),
    toyyibpayConfigured: isToyyibPayConfigured(),
    ...(liveAiTest ? { liveAiTest } : {}),
  });
}
