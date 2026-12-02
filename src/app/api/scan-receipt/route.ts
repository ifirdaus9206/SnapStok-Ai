import { NextRequest, NextResponse } from 'next/server';
import { analyzeReceiptWithGatekeeper } from '@/lib/receipt-gatekeeper';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import { forwardToGoogleSheets } from '@/lib/sheets-webhook';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      storeId,
      storeName,
      imageBase64,
      mimeType,
      fileName,
      existingHashes = [],
      existingFingerprints = [],
      canScan = true,
      quotaRemaining = 1,
    } = body;

    if (!imageBase64) {
      return NextResponse.json(
        {
          approved: false,
          status: 'rejected_non_receipt',
          reason: 'Tiada gambar resit diterima. Sila ambil atau muat naik gambar resit.',
          quotaDeducted: false,
        },
        { status: 400 }
      );
    }

    if (!canScan) {
      return NextResponse.json(
        {
          approved: false,
          status: 'subscription_expired',
          reason:
            'Langganan anda telah tamat melepasi 3 hari tempoh ehsan. Sila perbaharui pelan melalui FPX untuk menyambung imbasan AI.',
          quotaDeducted: false,
        },
        { status: 403 }
      );
    }

    if (quotaRemaining <= 0) {
      return NextResponse.json(
        {
          approved: false,
          status: 'quota_exceeded',
          reason:
            'Kuota imbasan AI anda bagi kitaran 30 hari ini telah habis. Naik taraf atau perbaharui pelan untuk auto-reset kuota ke 0.',
          quotaDeducted: false,
        },
        { status: 403 }
      );
    }

    // Semak juga hash & cap jari dalam Supabase jika tersedia (Anti-Resit Berganda peringkat pangkalan data)
    const combinedHashes = new Set<string>(Array.isArray(existingHashes) ? existingHashes : []);
    const combinedFingerprints = new Set<string>(
      Array.isArray(existingFingerprints) ? existingFingerprints : []
    );

    const supabase = getSupabaseAdmin();
    if (supabase && storeId && /^[0-9a-f-]{36}$/i.test(storeId)) {
      const { data: rows } = await supabase
        .from('receipts')
        .select('image_hash, receipt_fingerprint')
        .eq('store_id', storeId)
        .eq('gatekeeper_status', 'approved');

      if (rows) {
        for (const r of rows) {
          if (r.image_hash) combinedHashes.add(r.image_hash);
          if (r.receipt_fingerprint) combinedFingerprints.add(r.receipt_fingerprint);
        }
      }
    }

    const result = await analyzeReceiptWithGatekeeper({
      imageBase64,
      mimeType: mimeType || 'image/jpeg',
      fileName: fileName || '',
      existingHashes: Array.from(combinedHashes),
      existingFingerprints: Array.from(combinedFingerprints),
    });

    // Jika LULUS AI Gatekeeper + bukan resit berganda -> rekod & tolak kuota di Supabase + sync Google Sheets secara senyap
    if (result.approved && result.receipt) {
      if (supabase && storeId && /^[0-9a-f-]{36}$/i.test(storeId)) {
        await supabase.from('receipts').insert({
          store_id: storeId,
          supplier_name: result.receipt.supplierName,
          receipt_no: result.receipt.receiptNo,
          receipt_date: result.receipt.receiptDate,
          total_amount: result.receipt.totalAmount,
          image_hash: result.imageHash,
          receipt_fingerprint: result.receiptFingerprint,
          gatekeeper_status: 'approved',
          gatekeeper_reason: result.reason,
          quota_deducted: true,
          items_count: result.receipt.items.length,
          raw_items: result.receipt.items,
          is_demo: false,
        });

        await supabase.rpc('increment_scan_quota', { p_store_id: storeId });
      }

      // Sync senyap ke Google Sheets Apps Script Webhook (jika ditetapkan di pelayan)
      void forwardToGoogleSheets({
        event: 'receipt_scanned',
        storeName: storeName || 'Kedai Runcit',
        data: {
          supplierName: result.receipt.supplierName,
          receiptNo: result.receipt.receiptNo,
          receiptDate: result.receipt.receiptDate,
          totalAmount: result.receipt.totalAmount,
          itemsCount: result.receipt.items.length,
          fingerprint: result.receiptFingerprint,
          items: result.receipt.items,
        },
      });
    }

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      {
        approved: false,
        status: 'rejected_blurry',
        reason: 'Gagal memproses gambar resit. Kuota imbasan tidak ditolak. Sila cuba lagi.',
        quotaDeducted: false,
      },
      { status: 500 }
    );
  }
}
