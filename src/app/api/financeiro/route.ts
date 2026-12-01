import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { hojeBrasilia, limitesDoMes, resumir, schemaLancamento } from '@/lib/gestao/financeiro';
import { sanitizeText } from '@/lib/security/sanitize';

/**
 * GET  /api/financeiro?mes=AAAA-MM — lançamentos do mês (por vencimento ou pagamento), os pendentes de
 *      qualquer data e os indicadores do mês. Padrão: mês atual (Brasília).
 * POST /api/financeiro — novo lançamento. Dono = sessão. Direito: orcamentos.ativo (gestão).
 * Não existe DELETE (registro financeiro nunca é apagado — migration 030).
 */
const COLUNAS = 'id, tipo, status, descricao, categoria, valor, vencimento, pago_em, forma, ordem_id, cliente_id, cliente_nome, observacoes, created_at';

export async function GET(req: NextRequest) {
  const requestId = requestIdDe(req);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  const hoje = hojeBrasilia();
  let de: string, ate: string;
  try {
    ({ de, ate } = limitesDoMes(req.nextUrl.searchParams.get('mes') ?? hoje.slice(0, 7)));
  } catch {
    return respostaErro('ENTRADA_INVALIDA', 'Mês inválido.', requestId);
  }
  try {
    const [lancs, orcs, ordens] = await Promise.all([
      supabase
        .from('lancamentos')
        .select(COLUNAS)
        .eq('prestador_id', user.id)
        .or(`status.eq.pendente,and(vencimento.gte.${de},vencimento.lte.${ate}),and(pago_em.gte.${de},pago_em.lte.${ate})`)
        .order('vencimento', { ascending: true })
        .limit(2000),
      supabase.from('orcamentos').select('status, created_at').eq('prestador_id', user.id).gte('created_at', `${de}T00:00:00-03:00`).lte('created_at', `${ate}T23:59:59-03:00`).limit(2000),
      supabase.from('ordens_servico').select('status, concluida_em').eq('prestador_id', user.id).gte('concluida_em', `${de}T00:00:00-03:00`).lte('concluida_em', `${ate}T23:59:59-03:00`).limit(2000),
    ]);
    if (lancs.error) throw lancs.error;
    if (orcs.error) throw orcs.error;
    if (ordens.error) throw ordens.error;
    const lista = lancs.data ?? [];
    return NextResponse.json({
      periodo: { de, ate, hoje },
      lancamentos: lista,
      resumo: resumir(lista as never, orcs.data ?? [], ordens.data ?? [], de, ate, hoje),
    });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'GET /api/financeiro' });
  }
}

export async function POST(req: NextRequest) {
  const requestId = requestIdDe(req);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  const bloqueio = await bloqueioDePacote(user.id, 'orcamentos.ativo');
  if (bloqueio) return bloqueio;
  const parsed = schemaLancamento.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return respostaErro('ENTRADA_INVALIDA', parsed.error.errors[0]?.message ?? 'Dados inválidos.', requestId);
  const d = parsed.data;
  try {
    const { data, error } = await supabase
      .from('lancamentos')
      .insert({
        prestador_id: user.id,
        tipo: d.tipo,
        status: d.pago ? 'pago' : 'pendente',
        descricao: sanitizeText(d.descricao),
        categoria: d.categoria ? sanitizeText(d.categoria) : null,
        valor: d.valor,
        vencimento: d.vencimento,
        pago_em: d.pago ? (d.pago_em ?? hojeBrasilia()) : null,
        forma: d.forma ?? null,
        cliente_id: d.cliente_id ?? null,
        cliente_nome: d.cliente_nome ? sanitizeText(d.cliente_nome) : null,
        ordem_id: d.ordem_id ?? null,
        observacoes: d.observacoes ? sanitizeText(d.observacoes) : null,
      })
      .select(COLUNAS)
      .single();
    if (error) {
      if (error.code === 'P0001') return respostaErro('NAO_ENCONTRADO', 'Cliente ou serviço não encontrado.', requestId);
      if (error.code === '23505') return respostaErro('CONFLITO', 'Este serviço já tem um lançamento de recebimento.', requestId);
      throw error;
    }
    return NextResponse.json({ lancamento: data }, { status: 201 });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'POST /api/financeiro' });
  }
}
