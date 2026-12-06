import { NextRequest, NextResponse } from 'next/server';
import { GEMINI_MODELS, getGeminiEndpoint } from '@/lib/receipt-gatekeeper';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export interface DetectedExpiryDate {
  label: string;
  isoDate: string; // YYYY-MM-DD
  type: 'exp' | 'mfg' | 'unknown';
  rawText: string;
  monthOnlyInferred?: boolean;
}

interface GeminiExpiryOutput {
  found: boolean;
  recommendedExpiryDate?: string;
  confidence: 'high' | 'medium' | 'low';
  monthOnlyInferred?: boolean;
  note?: string;
  detectedDates?: DetectedExpiryDate[];
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`expiry:${ip}`, 25, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { found: false, confidence: 'low', note: `Sila tunggu ${rl.retryAfterSec} saat sebelum mencuba lagi.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const imageBase64 = String(body.imageBase64 || '');
    const mimeType = String(body.mimeType || 'image/jpeg');
    if (!imageBase64) {
      return NextResponse.json({ found: false, confidence: 'low', note: 'Tiada gambar diterima.' }, { status: 400 });
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return NextResponse.json(
        { found: false, confidence: 'low', note: 'Enjin AI sedang tidak tersedia.' },
        { status: 503 }
      );
    }

    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;

    const prompt = `Anda ialah Pakar OCR Tarikh Luput Bungkusan Produk Kedai Runcit Malaysia.

TUGAS ANDA:
Baca semua tarikh yang tercetak / timbul (embossed) / inkjet pada gambar bungkusan produk ini.
1. BEZAKAN dengan tegas antara:
   - Tarikh Pengeluaran ("MFG", "PRD", "PRODUCED", "TARIKH KILANG") -> type: "mfg" (JANGAN pilih sebagai tarikh luput!)
   - Tarikh Luput ("EXP", "BEST BEFORE", "BB", "USE BY", "LUPUT", "GUNA SEBELUM", "BAIK SEBELUM") -> type: "exp"
2. SOKONG SEMUA FORMAT TARIKH:
   - "EXP 12/2027" atau "LUPUT 06/27" (hanya bulan & tahun) -> tukar ke HARI TERAKHIR bulan tersebut (cth: 2027-12-31, 2027-06-30) dan set "monthOnlyInferred": true!
   - "BEST BEFORE 03 JUN 2027" -> "2027-06-03"
   - "03.06.27" atau "03-06-27" atau "03/06/2027" -> "2027-06-03"
   - "USE BY 2027-06-03" -> "2027-06-03"
3. Tentukan tahap keyakinan ("high" jika cetakan jelas & pasti EXP; "medium" jika agak pudar atau hanya bulan/tahun; "low" jika ragu atau ada 2 tarikh tanpa label jelas).

Pulangkan JSON SAH SAHAJA:
{
  "found": true/false,
  "recommendedExpiryDate": "YYYY-MM-DD" atau "",
  "confidence": "high" | "medium" | "low",
  "monthOnlyInferred": true/false,
  "note": "penjelasan ringkas dalam Bahasa Melayu",
  "detectedDates": [
    { "label": "Tarikh Luput (EXP)", "isoDate": "YYYY-MM-DD", "type": "exp", "rawText": "EXP 06/27", "monthOnlyInferred": true }
  ]
}`;

    for (const model of GEMINI_MODELS) {
      try {
        const res = await fetch(getGeminiEndpoint(model, apiKey), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  { text: prompt },
                  { inlineData: { mimeType, data: cleanBase64 } },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
            },
          }),
        });
        if (!res.ok) continue;

        const json = await res.json();
        const parts: Array<{ text?: string; thought?: boolean }> =
          json?.candidates?.[0]?.content?.parts || [];
        const text = parts
          .filter((p) => !p.thought && typeof p.text === 'string')
          .map((p) => p.text)
          .join('')
          .trim();

        const first = text.indexOf('{');
        const last = text.lastIndexOf('}');
        if (first === -1 || last === -1) continue;

        const parsed = JSON.parse(text.slice(first, last + 1)) as GeminiExpiryOutput;
        return NextResponse.json(parsed);
      } catch {
        continue;
      }
    }

    return NextResponse.json({
      found: false,
      confidence: 'low',
      note: 'Tidak dapat mengesan tarikh luput pada gambar ini. Sila tangkap lebih dekat tanpa silau atau pilih melalui kalendar.',
      detectedDates: [],
    });
  } catch {
    return NextResponse.json(
      { found: false, confidence: 'low', note: 'Ralat memproses gambar tarikh luput.' },
      { status: 500 }
    );
  }
}
