// app/api/items/route.ts

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from('items')
      .select('*, categories(name)')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ items: data ?? [] });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch items';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) {
      return NextResponse.json({ error: 'Item name is required' }, { status: 400 });
    }

    const payload = {
      name,
      description:
        typeof body.description === 'string' && body.description.trim()
          ? body.description.trim()
          : null,
      category_id:
        typeof body.category_id === 'string' && body.category_id.trim()
          ? body.category_id.trim()
          : null,
      purchase_price: Number(body.purchase_price || 0),
      sale_price: Number(body.sale_price || 0),
      stock_quantity: Number(body.stock_quantity || 0),
      is_active: Boolean(body.is_active ?? true),
    };

    const { data, error } = await supabaseAdmin
      .from('items')
      .insert(payload)
      .select('*, categories(name)')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, item: data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create item';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}