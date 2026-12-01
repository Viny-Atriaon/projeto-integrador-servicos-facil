import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { servicoCatalogoSchema } from '@/lib/validations/orcamentos';
import { sanitizeText } from '@/lib/security/sanitize';
import { logger } from '@/lib/logger';
import type { Database } from '@/types/database';

type ServicoUpdate = Database['public']['Tables']['servicos_catalogo']['Update'];
type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, props: Params) {
  const params = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  const bloqueio = await bloqueioDePacote(user.id, 'orcamentos.ativo');
  if (bloqueio) return bloqueio;

  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }

  const parsed = servicoCatalogoSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message ?? 'Dados inválidos' }, { status: 422 });
  }

  const d = parsed.data;
  const update: ServicoUpdate = {};
  if (d.nome      !== undefined) update.nome      = sanitizeText(d.nome);
  if (d.descricao !== undefined) update.descricao = d.descricao ? sanitizeText(d.descricao) : null;
  if (d.unidade   !== undefined) update.unidade   = d.unidade;
  if (d.preco     !== undefined) update.preco     = d.preco;
  if (d.ativo     !== undefined) update.ativo     = d.ativo;

  const { data, error } = await supabase
    .from('servicos_catalogo')
    .update(update)
    .eq('id', params.id)
    .eq('prestador_id', user.id)
    .select()
    .single();

  if (error) {
    logger.error('[servicos-catalogo:PATCH]', { message: error.message, code: error.code });
    return NextResponse.json({ error: 'Erro ao atualizar serviço' }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: 'Serviço não encontrado' }, { status: 404 });

  return NextResponse.json({ servico: data });
}

export async function DELETE(_req: Request, props: Params) {
  const params = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const { error } = await supabase
    .from('servicos_catalogo')
    .delete()
    .eq('id', params.id)
    .eq('prestador_id', user.id);

  if (error) {
    logger.error('[servicos-catalogo:DELETE]', { message: error.message, code: error.code });
    return NextResponse.json({ error: 'Erro ao excluir serviço' }, { status: 500 });
  }

  return new NextResponse(null, { status: 204 });
}
