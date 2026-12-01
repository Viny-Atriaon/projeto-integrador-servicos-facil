import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { podeMudar, schemaEditarOS, type StatusOS } from '@/lib/gestao/ordens';
import { sanitizeText } from '@/lib/security/sanitize';
import type { TablesUpdate } from '@/types/database';

/**
 * PATCH /api/ordens/:id — muda status (só transição permitida), dados, ou marca lembrete enviado.
 * OS de outro prestador = 404 (RLS + filtro pela sessão). Não há DELETE: OS se cancela (histórico fica).
 */
type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const requestId = requestIdDe(req);
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return respostaErro('NAO_ENCONTRADO', 'Ordem de serviço não encontrada.', requestId);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  const bloqueio = await bloqueioDePacote(user.id, 'orcamentos.ativo');
  if (bloqueio) return bloqueio;

  const parsed = schemaEditarOS.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return respostaErro('ENTRADA_INVALIDA', parsed.error.errors[0]?.message ?? 'Dados inválidos.', requestId);
  const d = parsed.data;

  try {
    const { data: atual, error: e1 } = await supabase.from('ordens_servico').select('status, inicio_em, fim_em').eq('id', id).eq('prestador_id', user.id).maybeSingle();
    if (e1) throw e1;
    if (!atual) return respostaErro('NAO_ENCONTRADO', 'Ordem de serviço não encontrada.', requestId);
    if (d.status && !podeMudar(atual.status as StatusOS, d.status)) {
      return respostaErro('CONFLITO', 'Essa mudança de situação não é permitida.', requestId);
    }
    const inicio = d.inicio_em !== undefined ? d.inicio_em : atual.inicio_em;
    const fim = d.fim_em !== undefined ? d.fim_em : atual.fim_em;
    if (inicio && fim && new Date(fim) < new Date(inicio)) return respostaErro('ENTRADA_INVALIDA', 'O fim não pode ser antes do início.', requestId);

    const mudancas: TablesUpdate<'ordens_servico'> = {};
    if (d.status) mudancas.status = d.status;
    if (d.cliente_nome !== undefined) mudancas.cliente_nome = sanitizeText(d.cliente_nome);
    if (d.cliente_telefone !== undefined) mudancas.cliente_telefone = d.cliente_telefone;
    if (d.titulo !== undefined) mudancas.titulo = sanitizeText(d.titulo);
    if (d.descricao !== undefined) mudancas.descricao = d.descricao ? sanitizeText(d.descricao) : null;
    if (d.endereco !== undefined) mudancas.endereco = d.endereco ? sanitizeText(d.endereco) : null;
    if (d.inicio_em !== undefined) mudancas.inicio_em = d.inicio_em;
    if (d.fim_em !== undefined) mudancas.fim_em = d.fim_em;
    if (d.valor !== undefined) mudancas.valor = d.valor;
    if (d.observacoes !== undefined) mudancas.observacoes = d.observacoes ? sanitizeText(d.observacoes) : null;
    if (d.lembrete_enviado) mudancas.lembrete_enviado_em = new Date().toISOString();
    if (Object.keys(mudancas).length === 0) return respostaErro('ENTRADA_INVALIDA', 'Nada para mudar.', requestId);

    const { data, error } = await supabase.from('ordens_servico').update(mudancas).eq('id', id).eq('prestador_id', user.id).select('*').maybeSingle();
    if (error) throw error;
    if (!data) return respostaErro('NAO_ENCONTRADO', 'Ordem de serviço não encontrada.', requestId);
    return NextResponse.json({ ordem: data });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'PATCH /api/ordens/:id' });
  }
}
