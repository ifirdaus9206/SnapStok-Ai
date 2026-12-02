import { NextRequest, NextResponse } from 'next/server';
import { forwardToGoogleSheets } from '@/lib/sheets-webhook';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { event, storeName, data } = body;

    if (!event || !data) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const sent = await forwardToGoogleSheets({
      event,
      storeName: storeName || 'Kedai Runcit',
      data,
    });

    return NextResponse.json({ ok: true, synced: sent });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
