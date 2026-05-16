import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';

type Role = 'admin' | 'shopkeeper';

type CreateUserBody = {
  email: string;
  password: string;
  username: string;
  full_name: string;
  role: Role;
};

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ users: data ?? [] });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch users';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as CreateUserBody;

    if (!body.email || !body.password || !body.username || !body.full_name || !body.role) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: body.email,
      password: body.password,
      email_confirm: true,
      user_metadata: {
        username: body.username,
        full_name: body.full_name,
        role: body.role,
      },
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const userId = data.user?.id;

    if (!userId) {
      return NextResponse.json({ error: 'User was not created' }, { status: 400 });
    }

    const { error: profileError } = await supabaseAdmin.from('profiles').upsert(
      {
        id: userId,
        username: body.username,
        full_name: body.full_name,
        role: body.role,
        email: body.email,
        is_active: true,
      },
      { onConflict: 'id' }
    );

    if (profileError) {
      return NextResponse.json({ error: profileError.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, userId });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create user';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}