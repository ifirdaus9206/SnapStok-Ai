import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase-server';
import { isToyyibPayConfigured } from '@/lib/toyyibpay';
import { GEMINI_MODELS, getGeminiEndpoint } from '@/lib/receipt-gatekeeper';

// 1x1 white PNG untuk uji panggilan Vision sebenar
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

/**
 * Endpoint semakan kesihatan pelayan (tiada sebarang kunci rahsia didedahkan).
 * - GET /api/health         -> semak status env vars
 * - GET /api/health?test=1  -> uji panggilan Vision ke semua model Gemini & papar kod HTTP sebenar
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
  let liveAiTests: Array<Record<string, unknown>> | undefined;

  if (runLiveTest && rawKey) {
    liveAiTests = [];
    for (const model of GEMINI_MODELS) {
      const url = getGeminiEndpoint(model, rawKey);
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  { text: 'Balas {"ok":true} sahaja.' },
                  { inlineData: { mimeType: 'image/png', data: TINY_PNG_BASE64 } },
                ],
              },
            ],
            generationConfig: {
              temperature: 0,
              responseMimeType: 'application/json',
              ...(model.startsWith('gemini-2.5')
                ? { thinkingConfig: { thinkingBudget: 0 } }
                : {}),
            },
          }),
        });
        const bodyText = await res.text();
        liveAiTests.push({
          model,
          httpStatus: res.status,
          ok: res.ok,
          detail: res.ok ? 'BERJAYA (Vision + JSON aktif)' : bodyText.slice(0, 220),
        });
      } catch (err) {
        liveAiTests.push({
          model,
          ok: false,
          detail: err instanceof Error ? err.message : 'Network error',
        });
      }
    }
  }

  return NextResponse.json({
    ok: true,
    version: '4.1.2',
    aiConfigured: Boolean(rawKey),
    aiKeyType,
    supabaseConfigured: isSupabaseConfigured(),
    toyyibpayConfigured: isToyyibPayConfigured(),
    ...(liveAiTests ? { liveAiTests } : {}),
  });
}
