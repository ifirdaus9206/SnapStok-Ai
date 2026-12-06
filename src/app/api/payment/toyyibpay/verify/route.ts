import { NextRequest, NextResponse } from 'next/server';
import { verifyToyyibPayBillPaid } from '@/lib/toyyibpay';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const billCode = String(body.billCode || '').trim();
    if (!billCode) {
      return NextResponse.json({ paid: false }, { status: 400 });
    }
    const paid = await verifyToyyibPayBillPaid(billCode);
    return NextResponse.json({ paid });
  } catch {
    return NextResponse.json({ paid: false }, { status: 500 });
  }
}
