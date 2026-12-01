import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { z } from 'zod';

const schema = z.object({ prestador_id: z.string().uuid() });

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Validação' }, { status: 400 });

  const { error } = await supabase.from('favoritos').insert({
    user_id: user.id,
    prestador_id: parsed.data.prestador_id,
  });
  if (error && error.code !== '23505') {
    return NextResponse.json({ error: 'Erro' }, { status: 500 });
  }
  // 200 se já existia, 201 se criado agora
  return NextResponse.json({ ok: true }, { status: error?.code === '23505' ? 200 : 201 });
}

export async function DELETE(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Validação' }, { status: 400 });

  await supabase.from('favoritos').delete().eq('user_id', user.id).eq('prestador_id', parsed.data.prestador_id);
  return NextResponse.json({ ok: true });
}
