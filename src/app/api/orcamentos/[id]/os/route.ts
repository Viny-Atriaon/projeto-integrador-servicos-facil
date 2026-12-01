import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';

/**
 * POST /api/orcamentos/:id/os — orçamento fechado vira ordem de serviço (F18). Copia cliente e valor
 * total; uma OS por orçamento (se já existe, devolve a existente). Corpo opcional: { inicio_em }.
 */
type Ctx = { params: Promise<{ id: string }> };
const corpo = z.object({ inicio_em: z.string().datetime({ offset: true }).nullable().optional() }).strict();

export async function POST(req: NextRequest, ctx: Ctx) {
  const requestId = requestIdDe(req);
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return respostaErro('NAO_ENCONTRADO', 'Orçamento não encontrado.', requestId);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  const bloqueio = await bloqueioDePacote(user.id, 'orcamentos.ativo');
  if (bloqueio) return bloqueio;
  const parsed = corpo.safeParse((await req.json().catch(() => ({}))) ?? {});
  if (!parsed.success) return respostaErro('ENTRADA_INVALIDA', 'Dados inválidos.', requestId);

  try {
    const { data: orc, error } = await supabase
      .from('orcamentos')
      .select('id, numero, status, cliente_id, cliente_nome, cliente_telefone, desconto_percent, observacoes, orcamento_itens(descricao, quantidade, preco_unitario)')
      .eq('id', id)
      .eq('prestador_id', user.id)
      .maybeSingle();
    if (error) throw error;
    if (!orc) return respostaErro('NAO_ENCONTRADO', 'Orçamento não encontrado.', requestId);
    if (orc.status !== 'fechado') return respostaErro('CONFLITO', 'Só orçamento fechado vira ordem de serviço.', requestId);

    const { data: existente } = await supabase.from('ordens_servico').select('id').eq('orcamento_id', id).maybeSingle();
    if (existente) return NextResponse.json({ ordem: existente, existente: true });

    const itens = (orc.orcamento_itens ?? []) as { descricao: string; quantidade: number; preco_unitario: number }[];
    const subtotal = itens.reduce((s, it) => s + Number(it.preco_unitario) * Number(it.quantidade), 0);
    const total = Math.round(subtotal * (1 - Number(orc.desconto_percent ?? 0) / 100) * 100) / 100;
    const titulo = (itens[0]?.descricao ? `${itens[0].descricao}${itens.length > 1 ? ` e mais ${itens.length - 1}` : ''}` : `Orçamento ${orc.numero}`).slice(0, 160);

    const { data: ordem, error: e2 } = await supabase
      .from('ordens_servico')
      .insert({
        prestador_id: user.id,
        orcamento_id: orc.id,
        cliente_id: orc.cliente_id,
        cliente_nome: orc.cliente_nome,
        cliente_telefone: orc.cliente_telefone,
        titulo,
        descricao: itens.map((it) => `• ${it.descricao} (${Number(it.quantidade)})`).join('\n').slice(0, 2000) || null,
        valor: total,
        inicio_em: parsed.data.inicio_em ?? null,
      })
      .select('id')
      .single();
    if (e2) {
      if (e2.code === '23505') {
        const { data: ja } = await supabase.from('ordens_servico').select('id').eq('orcamento_id', id).maybeSingle();
        return NextResponse.json({ ordem: ja, existente: true });
      }
      throw e2;
    }
    return NextResponse.json({ ordem }, { status: 201 });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'POST /api/orcamentos/:id/os' });
  }
}
