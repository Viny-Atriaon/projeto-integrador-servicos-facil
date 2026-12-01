import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { schemaOS } from '@/lib/gestao/ordens';
import { sanitizeText } from '@/lib/security/sanitize';

/**
 * GET  /api/ordens?de=&ate= — OS de quem está logado no período (padrão: de hoje-7d a hoje+60d) e as
 *      sem data. Até 500.
 * POST /api/ordens — cria OS avulsa. Dono = sessão (o corpo não diz de quem é). Direito: orcamentos.ativo.
 */
const COLUNAS = 'id, orcamento_id, cliente_id, cliente_nome, cliente_telefone, titulo, descricao, endereco, status, inicio_em, fim_em, valor, observacoes, concluida_em, lembrete_enviado_em, created_at';
const periodo = z.object({ de: z.string().datetime({ offset: true }).optional(), ate: z.string().datetime({ offset: true }).optional() });

export async function GET(req: NextRequest) {
  const requestId = requestIdDe(req);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  const p = periodo.safeParse({ de: req.nextUrl.searchParams.get('de') ?? undefined, ate: req.nextUrl.searchParams.get('ate') ?? undefined });
  if (!p.success) return respostaErro('ENTRADA_INVALIDA', 'Período inválido.', requestId);
  const de = p.data.de ?? new Date(Date.now() - 7 * 86_400_000).toISOString();
  const ate = p.data.ate ?? new Date(Date.now() + 60 * 86_400_000).toISOString();
  try {
    const { data, error } = await supabase
      .from('ordens_servico')
      .select(COLUNAS)
      .eq('prestador_id', user.id)
      .or(`inicio_em.is.null,and(inicio_em.gte.${de},inicio_em.lte.${ate})`)
      .order('inicio_em', { ascending: true, nullsFirst: false })
      .limit(500);
    if (error) throw error;
    return NextResponse.json({ ordens: data ?? [] });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'GET /api/ordens' });
  }
}

export async function POST(req: NextRequest) {
  const requestId = requestIdDe(req);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  const bloqueio = await bloqueioDePacote(user.id, 'orcamentos.ativo');
  if (bloqueio) return bloqueio;
  const parsed = schemaOS.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return respostaErro('ENTRADA_INVALIDA', parsed.error.errors[0]?.message ?? 'Dados inválidos.', requestId);
  const d = parsed.data;
  try {
    const { data, error } = await supabase
      .from('ordens_servico')
      .insert({
        prestador_id: user.id,
        cliente_id: d.cliente_id ?? null,
        cliente_nome: sanitizeText(d.cliente_nome),
        cliente_telefone: d.cliente_telefone ?? null,
        titulo: sanitizeText(d.titulo),
        descricao: d.descricao ? sanitizeText(d.descricao) : null,
        endereco: d.endereco ? sanitizeText(d.endereco) : null,
        inicio_em: d.inicio_em ?? null,
        fim_em: d.fim_em ?? null,
        valor: d.valor,
        observacoes: d.observacoes ? sanitizeText(d.observacoes) : null,
      })
      .select(COLUNAS)
      .single();
    if (error) {
      if (error.code === 'P0001') return respostaErro('NAO_ENCONTRADO', 'Cliente não encontrado.', requestId);
      throw error;
    }
    return NextResponse.json({ ordem: data }, { status: 201 });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'POST /api/ordens' });
  }
}
