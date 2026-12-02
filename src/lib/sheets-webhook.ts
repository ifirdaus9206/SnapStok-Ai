/**
 * Silent server-side forwarder ke Google Sheets Apps Script Webhook.
 * Dikonfigurasi sepenuhnya melalui pemboleh ubah pelayan (GOOGLE_SHEETS_WEBHOOK_URL).
 * Tiada tetapan atau mesej teknikal dipaparkan pada skrin pelanggan.
 */
export async function forwardToGoogleSheets(params: {
  event: 'receipt_scanned' | 'buku555_updated' | 'payment_confirmed';
  storeName: string;
  data: Record<string, unknown>;
}): Promise<boolean> {
  const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
  if (!webhookUrl) return false;

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: process.env.GOOGLE_SHEETS_WEBHOOK_SECRET || '',
        event: params.event,
        storeName: params.storeName,
        timestamp: new Date().toISOString(),
        data: params.data,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
