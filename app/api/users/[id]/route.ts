import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';

type Role = 'admin' | 'shopkeeper';

type UpdateUserBody = {
  email?: string;
  password?: string;
  username: string;
  full_name: string;
  role: Role;
  is_active: boolean;
};

async function readBody(req: Request): Promise<UpdateUserBody> {
  return (await req.json()) as UpdateUserBody;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await readBody(req);

    const payload: {
      email?: string;
      password?: string;
      user_metadata: {
        username: string;
        full_name: string;
        role: Role;
      };
    } = {
      user_metadata: {
        username: body.username,
        full_name: body.full_name,
        role: body.role,
      },
    };

    if (body.email && body.email.trim()) {
      payload.email = body.email.trim();
    }

    if (body.password && body.password.trim()) {
      payload.password = body.password.trim();
    }

    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(
      id,
      payload
    );

    if (authError) {
      return NextResponse.json({ error: authError.message }, { status: 400 });
    }

    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .update({
        username: body.username,
        full_name: body.full_name,
        role: body.role,
        is_active: body.is_active,
        ...(body.email && body.email.trim() ? { email: body.email.trim() } : {}),
      })
      .eq('id', id);

    if (profileError) {
      return NextResponse.json({ error: profileError.message }, { status: 400 });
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

    const { error } = await supabaseAdmin.auth.admin.deleteUser(id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete user';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}