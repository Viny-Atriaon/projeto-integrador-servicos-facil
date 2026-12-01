import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { prestadorSchema } from '@/lib/validations/schemas';
import { sanitizeText } from '@/lib/security/sanitize';
import type { TablesUpdate } from '@/types/database';
import { z } from 'zod';

const idSchema = z.string().uuid('ID inválido');

export async function GET(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const parsed = idSchema.safeParse(params.id);
  if (!parsed.success) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('prestadores')
    .select('*, categorias(slug, nome, emoji)')
    .eq('id', parsed.data)
    .is('deleted_at', null)
    .single();

  if (error || !data) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 });
  return NextResponse.json({ data });
}

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const parsed = idSchema.safeParse(params.id);
  if (!parsed.success) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'JSON inválido' }, { status: 400 }); }

  const validated = prestadorSchema.partial().safeParse(body);
  if (!validated.success) {
    return NextResponse.json({ error: 'Validação falhou', details: validated.error.flatten() }, { status: 400 });
  }

  // RLS + verificação explícita de ownership
  const payload: TablesUpdate<'prestadores'> = { ...validated.data };
  if (payload.nome_exibicao) payload.nome_exibicao = sanitizeText(payload.nome_exibicao);
  if (payload.descricao) payload.descricao = sanitizeText(payload.descricao);
  if (payload.servicos) payload.servicos = payload.servicos.map(sanitizeText);

  const { data, error } = await supabase
    .from('prestadores')
    .update(payload)
    .eq('id', parsed.data)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: 'Erro ao atualizar' }, { status: 500 });
  return NextResponse.json({ data });
}

/** DELETE = soft delete */
export async function DELETE(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const parsed = idSchema.safeParse(params.id);
  if (!parsed.success) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const { error } = await supabase
    .from('prestadores')
    .update({ deleted_at: new Date().toISOString(), status: 'pausado' })
    .eq('id', parsed.data)
    .eq('user_id', user.id); // dupla verificação (RLS + manual)

  if (error) return NextResponse.json({ error: 'Erro ao deletar' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
