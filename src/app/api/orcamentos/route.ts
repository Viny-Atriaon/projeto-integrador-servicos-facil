import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { orcamentoSchema } from '@/lib/validations/orcamentos';
import { sanitizeText } from '@/lib/security/sanitize';
import { logger } from '@/lib/logger';

/** Gera número sequencial ex: ORC-2024-0042 */
async function gerarNumero(prestadorId: string, supabase: Awaited<ReturnType<typeof createClient>>): Promise<string> {
  const ano = new Date().getFullYear();
  const { count } = await supabase
    .from('orcamentos')
    .select('*', { count: 'exact', head: true })
    .eq('prestador_id', prestadorId);
  const seq = String((count ?? 0) + 1).padStart(4, '0');
  return `ORC-${ano}-${seq}`;
}

export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const url = new URL(req.url);
  const status = url.searchParams.get('status');

  let query = supabase
    .from('orcamentos')
    .select(`
      id, numero, status, cliente_nome, cliente_email, cliente_telefone,
      desconto_percent, validade_dias, created_at, updated_at,
      orcamento_itens ( preco_unitario, quantidade )
    `)
    .eq('prestador_id', user.id)
    .order('created_at', { ascending: false });

  if (status) query = query.eq('status', status);

  const { data, error } = await query;

  if (error) {
    logger.error('[orcamentos:GET]', { message: error.message, code: error.code });
    return NextResponse.json({ error: 'Erro ao buscar orçamentos' }, { status: 500 });
  }

  // Calcula total de cada orçamento
  const orcamentos = (data ?? []).map((o) => {
    const subtotal = (o.orcamento_itens ?? []).reduce(
      (sum: number, it: { preco_unitario: number; quantidade: number }) =>
        sum + it.preco_unitario * it.quantidade,
      0
    );
    const desconto = subtotal * ((o.desconto_percent ?? 0) / 100);
    return { ...o, total: subtotal - desconto, orcamento_itens: undefined };
  });

  return NextResponse.json({ orcamentos });
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  const bloqueio = await bloqueioDePacote(user.id, 'orcamentos.ativo');
  if (bloqueio) return bloqueio;

  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }

  const parsed = orcamentoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message ?? 'Dados inválidos' }, { status: 422 });
  }

  const d = parsed.data;
  const numero = await gerarNumero(user.id, supabase);

  const { data: orc, error: orcError } = await supabase
    .from('orcamentos')
    .insert({
      prestador_id:        user.id,
      cliente_id:          d.cliente_id ?? null,
      cliente_nome:        sanitizeText(d.cliente_nome),
      cliente_email:       d.cliente_email ?? null,
      cliente_telefone:    d.cliente_telefone ?? null,
      numero,
      status:              d.status,
      validade_dias:       d.validade_dias,
      observacoes:         d.observacoes ? sanitizeText(d.observacoes) : null,
      condicoes_pagamento: d.condicoes_pagamento ? sanitizeText(d.condicoes_pagamento) : null,
      desconto_percent:    d.desconto_percent,
    })
    .select()
    .single();

  if (orcError || !orc) {
    logger.error('[orcamentos:POST] insert', { message: orcError?.message, code: orcError?.code });
    return NextResponse.json({ error: 'Erro ao criar orçamento' }, { status: 500 });
  }

  // Insere itens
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
    // Orçamento foi criado mas itens falharam — remove orçamento para consistência
    await supabase.from('orcamentos').delete().eq('id', orc.id);
    logger.error('[orcamentos:POST] itens', { message: itensError.message, code: itensError.code });
    return NextResponse.json({ error: 'Erro ao salvar itens do orçamento' }, { status: 500 });
  }

  return NextResponse.json({ orcamento: orc }, { status: 201 });
}
