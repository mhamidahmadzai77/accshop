// app/api/items/[id]/route.ts

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';

async function hasSaleItemReferences(itemId: string) {
  const { count, error } = await supabaseAdmin
    .from('sale_items')
    .select('id', { count: 'exact', head: true })
    .eq('item_id', itemId);

  if (error) throw error;
  return (count || 0) > 0;
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;

    const referenced = await hasSaleItemReferences(id);

    if (referenced) {
      const { data, error } = await supabaseAdmin
        .from('items')
        .update({ is_active: false })
        .eq('id', id)
        .select('id, is_active')
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      return NextResponse.json({
        ok: true,
        action: 'archived',
        item: data,
        message: 'Item is used in sales history, so it was archived instead of deleted.',
      });
    }

    const { error } = await supabaseAdmin.from('items').delete().eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      action: 'deleted',
      message: 'Item deleted successfully.',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete item';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}