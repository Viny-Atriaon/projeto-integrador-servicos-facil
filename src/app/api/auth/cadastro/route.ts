import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { signupSchema } from '@/lib/validations/schemas';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message ?? 'Dados inválidos' },
      { status: 400 }
    );
  }

  const { email, password, nome, telefone, role } = parsed.data;

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { nome, telefone: telefone ?? '', role },
  });

  if (error) {
    // Mensagem amigável para email já cadastrado
    const isExisting =
      error.message.toLowerCase().includes('already') ||
      error.message.toLowerCase().includes('duplicate') ||
      error.message.toLowerCase().includes('already registered');
    return NextResponse.json(
      { error: isExisting ? 'Este e-mail já está cadastrado.' : error.message },
      { status: isExisting ? 409 : 500 }
    );
  }

  return NextResponse.json({ ok: true, userId: data.user.id });
}
