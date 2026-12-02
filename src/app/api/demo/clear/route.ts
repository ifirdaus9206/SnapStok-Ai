import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const storeId = String(body.storeId || '');

    const supabase = getSupabaseAdmin();
    if (supabase && storeId && /^[0-9a-f-]{36}$/i.test(storeId)) {
      const { data, error } = await supabase.rpc('clear_demo_data', {
        p_store_id: storeId,
      });

      if (error) {
        return NextResponse.json(
          { ok: false, error: 'Gagal mengosongkan data demo di pelayan.' },
          { status: 500 }
        );
      }

      return NextResponse.json({ ok: true, result: data });
    }

    return NextResponse.json({ ok: true, result: { cleared: true } });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Ralat semasa mengosongkan data demo.' },
      { status: 500 }
    );
  }
}
