import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { hojeBrasilia, schemaEditarLancamento } from '@/lib/gestao/financeiro';
import { sanitizeText } from '@/lib/security/sanitize';
import type { TablesUpdate } from '@/types/database';

/**
 * PATCH /api/financeiro/:id — { acao: 'pagar' | 'reabrir' | 'cancelar' } e/ou dados.
 * Pago não muda valor (o banco recusa); cancelado é definitivo. Não existe DELETE.
 */
type Ctx = { params: Promise<{ id: string }> };

const MENSAGEM_BANCO: Record<string, string> = {
  LANCAMENTO_CANCELADO: 'Lançamento cancelado não volta. Se precisar, lance de novo.',
  LANCAMENTO_PAGO_IMUTAVEL: 'Lançamento pago não muda de valor. Cancele e lance o certo.',
};

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const requestId = requestIdDe(req);
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return respostaErro('NAO_ENCONTRADO', 'Lançamento não encontrado.', requestId);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  const bloqueio = await bloqueioDePacote(user.id, 'orcamentos.ativo');
  if (bloqueio) return bloqueio;
  const parsed = schemaEditarLancamento.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return respostaErro('ENTRADA_INVALIDA', parsed.error.errors[0]?.message ?? 'Dados inválidos.', requestId);
  const d = parsed.data;

  const mudancas: TablesUpdate<'lancamentos'> = {};
  if (d.acao === 'pagar') Object.assign(mudancas, { status: 'pago', pago_em: d.pago_em ?? hojeBrasilia(), forma: d.forma ?? null });
  if (d.acao === 'reabrir') Object.assign(mudancas, { status: 'pendente', pago_em: null });
  if (d.acao === 'cancelar') Object.assign(mudancas, { status: 'cancelado', pago_em: null });
  if (d.descricao !== undefined) mudancas.descricao = sanitizeText(d.descricao);
  if (d.categoria !== undefined) mudancas.categoria = d.categoria ? sanitizeText(d.categoria) : null;
  if (d.vencimento !== undefined) mudancas.vencimento = d.vencimento;
  if (d.observacoes !== undefined) mudancas.observacoes = d.observacoes ? sanitizeText(d.observacoes) : null;
  if (Object.keys(mudancas).length === 0) return respostaErro('ENTRADA_INVALIDA', 'Nada para mudar.', requestId);

  try {
    const { data, error } = await supabase.from('lancamentos').update(mudancas).eq('id', id).eq('prestador_id', user.id).select('*').maybeSingle();
    if (error) {
      if (error.code === 'P0001' && MENSAGEM_BANCO[error.message]) return respostaErro('CONFLITO', MENSAGEM_BANCO[error.message]!, requestId);
      throw error;
    }
    if (!data) return respostaErro('NAO_ENCONTRADO', 'Lançamento não encontrado.', requestId);
    return NextResponse.json({ lancamento: data });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'PATCH /api/financeiro/:id' });
  }
}
