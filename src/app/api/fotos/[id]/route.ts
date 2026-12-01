import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { z } from 'zod';

const idSchema = z.string().uuid();

export async function DELETE(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const parsed = idSchema.safeParse(params.id);
  if (!parsed.success) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  // RLS já filtra: só dono consegue deletar
  const { error } = await supabase.from('prestador_fotos').delete().eq('id', parsed.data);
  if (error) return NextResponse.json({ error: 'Erro' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
