import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { orcamentoSchema, STATUS_ORCAMENTO } from '@/lib/validations/orcamentos';
import { sanitizeText } from '@/lib/security/sanitize';
import { logger } from '@/lib/logger';
import { z } from 'zod';

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, props: Params) {
  const params = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const { data, error } = await supabase
    .from('orcamentos')
    .select(`
      *,
      orcamento_itens ( * )
    `)
    .eq('id', params.id)
    .eq('prestador_id', user.id)
    .single();

  if (error || !data) return NextResponse.json({ error: 'Orçamento não encontrado' }, { status: 404 });

  return NextResponse.json({ orcamento: data });
}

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

  // Permite atualizar apenas status (operação rápida do CRM)
  const statusOnly = z.object({ status: z.enum(STATUS_ORCAMENTO) }).safeParse(body);
  if (statusOnly.success && Object.keys(body as object).length === 1) {
    const { data, error } = await supabase
      .from('orcamentos')
      .update({ status: statusOnly.data.status })
      .eq('id', params.id)
      .eq('prestador_id', user.id)
      .select()
      .single();

    if (error || !data) return NextResponse.json({ error: 'Orçamento não encontrado' }, { status: 404 });
    return NextResponse.json({ orcamento: data });
  }

  // Atualização completa
  const parsed = orcamentoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message ?? 'Dados inválidos' }, { status: 422 });
  }

  const d = parsed.data;

  const { data: orc, error: orcError } = await supabase
    .from('orcamentos')
    .update({
      cliente_id:          d.cliente_id ?? null,
      cliente_nome:        sanitizeText(d.cliente_nome),
      cliente_email:       d.cliente_email ?? null,
      cliente_telefone:    d.cliente_telefone ?? null,
      status:              d.status,
      validade_dias:       d.validade_dias,
      observacoes:         d.observacoes ? sanitizeText(d.observacoes) : null,
      condicoes_pagamento: d.condicoes_pagamento ? sanitizeText(d.condicoes_pagamento) : null,
      desconto_percent:    d.desconto_percent,
    })
    .eq('id', params.id)
    .eq('prestador_id', user.id)
    .select()
    .single();

  if (orcError || !orc) {
    logger.error('[orcamentos:PATCH]', { message: orcError?.message });
    return NextResponse.json({ error: 'Orçamento não encontrado' }, { status: 404 });
  }

  // Substituir itens: delete todos e reinsere
  await supabase.from('orcamento_itens').delete().eq('orcamento_id', params.id);

  const itens = d.itens.map((it, idx) => ({
    orcamento_id:        orc.id,
    servico_catalogo_id: it.servico_catalogo_id ?? null,
    descricao:           sanitizeText(it.descricao),
    unidade:             it.unidade,
    quantidade:          it.quantidade,
    preco_unitario:      it.preco_unitario,
    ordem:               idx,
  }));

  const { error: itensError } = await supabase.from('orcamento_itens').insert(itens);
  if (itensError) {
    logger.error('[orcamentos:PATCH] itens', { message: itensError.message });
    return NextResponse.json({ error: 'Erro ao salvar itens' }, { status: 500 });
  }

  return NextResponse.json({ orcamento: orc });
}

export async function DELETE(_req: Request, props: Params) {
  const params = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const { error } = await supabase
    .from('orcamentos')
    .delete()
    .eq('id', params.id)
    .eq('prestador_id', user.id);

  if (error) {
    logger.error('[orcamentos:DELETE]', { message: error.message });
    return NextResponse.json({ error: 'Erro ao excluir orçamento' }, { status: 500 });
  }

  return new NextResponse(null, { status: 204 });
}
