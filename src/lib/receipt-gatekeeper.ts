import crypto from 'crypto';
import { GatekeeperScanResponse, ScannedLineItem } from '@/types';
import { createReceiptFingerprint } from '@/lib/utils';

interface GeminiRawItem {
  productName?: string;
  category?: string;
  cartonQty?: number;
  unitsPerCarton?: number;
  unitLabel?: string;
  cartonCost?: number;
  expiryDate?: string;
}

interface GeminiGatekeeperOutput {
  isReadableProductList?: boolean;
  isValidReceipt?: boolean;
  rejectionType?: 'non_receipt' | 'blurry' | 'none';
  rejectionReason?: string;
  supplierName?: string;
  receiptNo?: string;
  receiptDate?: string;
  totalAmount?: number;
  items?: GeminiRawItem[];
}

export const GEMINI_MODELS = [
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
];

export function sha256Base64(base64Data: string): string {
  const clean = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  return crypto.createHash('sha256').update(clean).digest('hex');
}

function normalizeFlexibleDate(raw?: string): string {
  if (!raw) return '';
  const s = String(raw).trim();
  if (!s) return '';

  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // YYYY/MM/DD or YYYY.MM.DD
  const ymd = s.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
  if (ymd) {
    const [, y, m, d] = ymd;
    const mi = Number(m);
    const di = Number(d);
    if (mi >= 1 && mi <= 12 && di >= 1 && di <= 31) {
      return `${y}-${String(mi).padStart(2, '0')}-${String(di).padStart(2, '0')}`;
    }
  }

  // DD-MM-YYYY or DD-MM-YY or DD.MM.YY or DD/MM/YY
  const dmy = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (dmy) {
    const [, d, m, yRaw] = dmy;
    const di = Number(d);
    const mi = Number(m);
    const y = yRaw.length === 2 ? `20${yRaw}` : yRaw;
    if (mi >= 1 && mi <= 12 && di >= 1 && di <= 31) {
      return `${y}-${String(mi).padStart(2, '0')}-${String(di).padStart(2, '0')}`;
    }
  }

  // Month & Year only: MM/YYYY or MM/YY -> last day of that month
  const my = s.match(/^(\d{1,2})[./-](\d{2,4})$/);
  if (my) {
    const [, m, yRaw] = my;
    const mi = Number(m);
    const yi = Number(yRaw.length === 2 ? `20${yRaw}` : yRaw);
    if (mi >= 1 && mi <= 12 && yi >= 2000 && yi <= 2099) {
      const lastDay = new Date(yi, mi, 0).getDate();
      return `${yi}-${String(mi).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    }
  }

  return '';
}

function buildLineItems(rawItems: GeminiRawItem[]): ScannedLineItem[] {
  return rawItems
    .filter((item) => item && String(item.productName || '').trim().length > 0)
    .map((item, idx) => {
      const cartonQty = Math.max(1, Math.round(Number(item.cartonQty) || 1));
      const unitsPerCarton = Math.max(1, Math.round(Number(item.unitsPerCarton) || 1));
      const totalUnits = cartonQty * unitsPerCarton;
      const cartonCost = Math.max(0, Number(item.cartonCost) || 0);
      const unitCost =
        totalUnits > 0 ? Number(((cartonCost * cartonQty) / totalUnits).toFixed(2)) : 0;
      // Bundar 5 sen terdekat (Tunai BNM) pada margin lalai 25%
      const sellingPrice = Number((Math.round(unitCost * 1.25 * 20) / 20).toFixed(2));

      return {
        id: `scan-item-${Date.now()}-${idx}`,
        productName: String(item.productName).trim(),
        category: String(item.category || 'Barangan Runcit').trim(),
        cartonQty,
        unitsPerCarton,
        totalUnits,
        unitLabel: String(item.unitLabel || 'unit').trim().toLowerCase(),
        cartonCost: Number(cartonCost.toFixed(2)),
        unitCost,
        sellingPrice,
        expiryDate: normalizeFlexibleDate(item.expiryDate),
      };
    });
}

export function getGeminiEndpoint(model: string, apiKey: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;
}

function extractJsonObject(rawText: string): GeminiGatekeeperOutput | null {
  const cleaned = rawText
    .replace(/```json\s*/gi, '')
    .replace(/```/g, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }

  const candidate = cleaned.slice(firstBrace, lastBrace + 1);
  return JSON.parse(candidate) as GeminiGatekeeperOutput;
}

async function callGeminiModel(
  model: string,
  apiKey: string,
  prompt: string,
  base64Clean: string,
  mimeType: string
): Promise<{ output: GeminiGatekeeperOutput | null; status: number; err?: string }> {
  const endpoint = getGeminiEndpoint(model, apiKey);

  const generationConfig: Record<string, unknown> = {
    temperature: 0.1,
    responseMimeType: 'application/json',
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: mimeType || 'image/jpeg',
                data: base64Clean,
              },
            },
          ],
        },
      ],
      generationConfig,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error(`[SnapStok AI] Gemini ${model} HTTP ${res.status}:`, errText.slice(0, 300));
    return { output: null, status: res.status, err: errText.slice(0, 200) };
  }

  const json = await res.json();
  const parts: Array<{ text?: string; thought?: boolean }> =
    json?.candidates?.[0]?.content?.parts || [];
  const text = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim();

  if (!text) {
    return { output: null, status: 200, err: 'Empty text from model' };
  }

  const parsed = extractJsonObject(text);
  return { output: parsed, status: 200 };
}

async function callGeminiGatekeeper(
  base64Clean: string,
  mimeType: string
): Promise<{ output: GeminiGatekeeperOutput | null; errorCode?: 'missing_key' | 'api_failed' }> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    console.error('[SnapStok AI] GEMINI_API_KEY is not configured in server environment.');
    return { output: null, errorCode: 'missing_key' };
  }

  const today = new Date().toISOString().slice(0, 10);
  const prompt = `Anda ialah Pakar OCR Dokumen Stok & Resit Kedai Runcit Malaysia (SnapStok AI).

TUGAS 1 (SEMAKAN GAMBAR BOLEH BACA):
Tetapkan "isReadableProductList": true bagi SEMUA gambar yang mengandungi teks senarai barang yang boleh dibaca, termasuk:
- Resit pembelian / bil tunai / invois (ada harga)
- Rekod inventori / slip tambah stok / nota penghantaran (DO) / senarai barang bercetak atau bertulis tangan WALAUPUN TIADA HARGA, TIADA RM, ATAU TIADA BAYARAN!

Tetapkan "isReadableProductList": false HANYA jika:
- Gambar tiada teks senarai barang langsung (dinding, lantai, selfie, pemandangan, meja kosong) -> "rejectionType": "non_receipt".
- Gambar terlalu kabur/gelap sehingga teks nama barang langsung tidak boleh dibaca -> "rejectionType": "blurry".

TUGAS 2 (EKSTRAK SEMUA BARANG):
Jika "isReadableProductList": true, ekstrak SEMUA baris barang SEBENAR yang tertera pada gambar:
- supplierName: nama kedai/pembekal pada kepala dokumen (cth: "KEDAI RUNCIT HARMONI")
- receiptNo: nombor resit/DO jika ada, jika tiada guna ""
- receiptDate: tarikh pada dokumen format YYYY-MM-DD (jika tiada, guna "${today}")
- totalAmount: jumlah RM jika ada; jika dokumen tiada harga, set 0
- items: senarai semua barang, setiap satu mengandungi:
  - productName: nama barang sebenar
  - category: pilih satu ("Minuman", "Makanan Segera", "Barangan Dapur", "Roti & Bakeri", "Penjagaan Diri", "Barangan Runcit")
  - cartonQty: bilangan kuantiti/karton/paket/botol/papan/tin/bungkus/unit yang tertera (nombor bulat >= 1)
  - unitsPerCarton: bilangan unit dalam 1 karton (jika "24x", "CTN 24" -> 24; jika "12x", "DOZ" -> 12; jika sudah ditulis unit terus seperti "20 PAKET", "30 BOTOL", "50 PAPAN", "40 TIN" -> set cartonQty = angka tersebut dan unitsPerCarton = 1)
  - unitLabel: pilih satu ("unit", "pek", "kotak", "tin", "botol", "bungkus", "buku", "biji", "papan")
  - cartonCost: harga kos bagi 1 karton/unit dalam RM; jika dokumen tiada harga, set 0
  - expiryDate: SANGAT PENTING! Jika terdapat lajur "Date" / "Tarikh" / "EXP" / "Luput" / "Best Before" pada baris item tersebut (cth: pada Nota Penghantaran seperti "09-01-18", "09-2-28", "03.06.27", "EXP 12/2027", "03 JUN 2027"), WAJIB ekstrak dan tukar ke format "YYYY-MM-DD" (abaikan tarikh pengeluaran "MFG"/"PRD"; jika hanya bulan & tahun seperti "06/27", guna hari terakhir bulan "2027-06-30"; jika tiada tarikh pada baris itu, biarkan "")

Pulangkan JSON SAH SAHAJA tanpa markdown.`;

  for (const model of GEMINI_MODELS) {
    try {
      const result = await callGeminiModel(model, apiKey, prompt, base64Clean, mimeType);
      if (result.output) return { output: result.output };
    } catch (err) {
      console.error(`[SnapStok AI] Gemini ${model} parse/network error:`, err);
    }
  }

  return { output: null, errorCode: 'api_failed' };
}

export async function analyzeReceiptWithGatekeeper(params: {
  imageBase64: string;
  mimeType: string;
  fileName?: string;
  existingHashes: string[];
  existingFingerprints: string[];
}): Promise<GatekeeperScanResponse> {
  const base64Clean = params.imageBase64.includes(',')
    ? params.imageBase64.split(',')[1]
    : params.imageBase64;
  const imageHash = sha256Base64(base64Clean);

  if (params.existingHashes.includes(imageHash)) {
    return {
      approved: false,
      status: 'rejected_duplicate',
      reason:
        'Resit berganda dikesan! Gambar ini sudah pernah diimbas dan dimasukkan ke dalam stok anda. Kuota imbasan tidak ditolak.',
      quotaDeducted: false,
      imageHash,
    };
  }

  const { output: parsed } = await callGeminiGatekeeper(base64Clean, params.mimeType);

  if (!parsed) {
    return {
      approved: false,
      status: 'rejected_blurry',
      reason:
        'Enjin AI tidak dapat membaca gambar buat masa ini. Sila pastikan gambar jelas dan cuba sebentar lagi. Kuota imbasan anda TIDAK ditolak.',
      quotaDeducted: false,
      imageHash,
    };
  }

  const items = buildLineItems(parsed.items || []);
  const isAccepted =
    parsed.isReadableProductList === true ||
    parsed.isValidReceipt === true ||
    items.length > 0;

  if (!isAccepted) {
    const status =
      parsed.rejectionType === 'blurry' ? 'rejected_blurry' : 'rejected_non_receipt';
    return {
      approved: false,
      status,
      reason:
        parsed.rejectionReason ||
        'Gambar ditolak oleh AI Gatekeeper kerana bukan dokumen senarai barang/resit yang boleh dibaca. Kuota imbasan anda TIDAK ditolak.',
      quotaDeducted: false,
      imageHash,
    };
  }

  if (items.length === 0) {
    return {
      approved: false,
      status: 'rejected_blurry',
      reason:
        'Resit dikesan tetapi tiada baris barang yang dapat dibaca dengan jelas. Sila tangkap gambar lebih dekat dan terang. Kuota imbasan anda TIDAK ditolak.',
      quotaDeducted: false,
      imageHash,
    };
  }

  const receiptNo = (parsed.receiptNo || `RESIT-${Date.now().toString().slice(-5)}`).trim();
  const rawSupplier = (parsed.supplierName || '').trim();
  const supplierName =
    rawSupplier && !/^\d+$/.test(rawSupplier)
      ? rawSupplier
      : `Pembekal (${receiptNo})`;
  const receiptDate = parsed.receiptDate || new Date().toISOString().slice(0, 10);
  const computedTotal = items.reduce((sum, it) => sum + it.cartonCost * it.cartonQty, 0);
  const totalAmount = Number((Number(parsed.totalAmount) || computedTotal).toFixed(2));

  const receiptFingerprint = createReceiptFingerprint(
    supplierName,
    receiptNo,
    receiptDate,
    totalAmount
  );

  if (params.existingFingerprints.includes(receiptFingerprint)) {
    return {
      approved: false,
      status: 'rejected_duplicate',
      reason: `Resit berganda dikesan (${supplierName} • ${receiptNo}). Rekod ini sudah wujud dalam sistem. Kuota imbasan tidak ditolak.`,
      quotaDeducted: false,
      imageHash,
      receiptFingerprint,
    };
  }

  return {
    approved: true,
    status: 'approved',
    reason: 'Resit sah dibaca sepenuhnya oleh AI & sedia dimasukkan ke stok runcit.',
    quotaDeducted: true,
    imageHash,
    receiptFingerprint,
    receipt: {
      supplierName,
      receiptNo,
      receiptDate,
      totalAmount,
      items,
    },
  };
}
