import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { clienteCRMSchema } from '@/lib/validations/orcamentos';
import { sanitizeText } from '@/lib/security/sanitize';
import { logger } from '@/lib/logger';
import type { Database } from '@/types/database';

type ClienteUpdate = Database['public']['Tables']['clientes_crm']['Update'];
type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, props: Params) {
  const params = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  const bloqueio = await bloqueioDePacote(user.id, 'crm.ativo');
  if (bloqueio) return bloqueio;

  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }

  const parsed = clienteCRMSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message ?? 'Dados inválidos' }, { status: 422 });
  }

  const d = parsed.data;
  const update: ClienteUpdate = {};
  if (d.nome        !== undefined) update.nome        = sanitizeText(d.nome);
  if (d.email       !== undefined) update.email       = d.email ?? null;
  if (d.telefone    !== undefined) update.telefone    = d.telefone ?? null;
  if (d.cpf_cnpj    !== undefined) update.cpf_cnpj    = d.cpf_cnpj ?? null;
  if (d.endereco    !== undefined) update.endereco    = d.endereco ? sanitizeText(d.endereco) : null;
  if (d.cidade      !== undefined) update.cidade      = d.cidade   ? sanitizeText(d.cidade)   : null;
  if (d.estado      !== undefined) update.estado      = d.estado   ?? null;
  if (d.observacoes !== undefined) update.observacoes = d.observacoes ? sanitizeText(d.observacoes) : null;

  const { data, error } = await supabase
    .from('clientes_crm')
    .update(update)
    .eq('id', params.id)
    .eq('prestador_id', user.id)
    .select()
    .single();

  if (error) {
    logger.error('[clientes:PATCH]', { message: error.message, code: error.code });
    return NextResponse.json({ error: 'Erro ao atualizar cliente' }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });

  return NextResponse.json({ cliente: data });
}

export async function DELETE(_req: Request, props: Params) {
  const params = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const { error } = await supabase
    .from('clientes_crm')
    .delete()
    .eq('id', params.id)
    .eq('prestador_id', user.id);

  if (error) {
    logger.error('[clientes:DELETE]', { message: error.message, code: error.code });
    return NextResponse.json({ error: 'Erro ao excluir cliente' }, { status: 500 });
  }

  return new NextResponse(null, { status: 204 });
}
