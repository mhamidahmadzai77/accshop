// app/api/users/[id]/route.ts

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';

type UpdateUserBody = {
  username?: string;
  full_name?: string;
  role?: 'admin' | 'shopkeeper';
  is_active?: boolean;
};

async function clearUserReferences(userId: string) {
  const tasks = [
    supabaseAdmin.from('categories').update({ created_by: null }).eq('created_by', userId),
    supabaseAdmin.from('items').update({ created_by: null }).eq('created_by', userId),
    supabaseAdmin.from('sales').update({ sold_by: null }).eq('sold_by', userId),
    supabaseAdmin
      .from('sale_change_requests')
      .update({ requested_by: null })
      .eq('requested_by', userId),
    supabaseAdmin
      .from('sale_change_requests')
      .update({ reviewed_by: null })
      .eq('reviewed_by', userId),
    supabaseAdmin.from('audit_logs').update({ performed_by: null }).eq('performed_by', userId),
  ];

  for (const task of tasks) {
    const { error } = await task;
    if (error) throw error;
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as UpdateUserBody;

    const { error } = await supabaseAdmin
      .from('profiles')
      .update({
        ...(body.username !== undefined ? { username: body.username } : {}),
        ...(body.full_name !== undefined ? { full_name: body.full_name } : {}),
        ...(body.role !== undefined ? { role: body.role } : {}),
        ...(body.is_active !== undefined ? { is_active: body.is_active } : {}),
      })
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update user';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;

    await clearUserReferences(id);

    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .delete()
      .eq('id', id);

    if (profileError) {
      return NextResponse.json({ error: profileError.message }, { status: 400 });
    }

    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(id);

    if (authError) {
      return NextResponse.json(
        { error: authError.message || 'Failed to delete auth user.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete user';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}