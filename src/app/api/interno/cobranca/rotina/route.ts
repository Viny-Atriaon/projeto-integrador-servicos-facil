import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { ipDoCliente } from '@/lib/http/requisicao';
import { logger } from '@/lib/logger';
import { aplicarEvento, credenciais, gateway, mesmoSegredo } from '@/lib/cobranca/nucleo';
import type { IdGateway } from '@/lib/cobranca/tipos';
import '@/lib/cobranca/gateways';

/**
 * POST /api/interno/cobranca/rotina — rotina diária da cobrança (tarefa \Atriaon\ServicoRotinaCobranca).
 * Só do próprio servidor (sem CF-Connecting-IP = não veio pela Cloudflare) e com o segredo
 * ROTINA_SEGREDO. Faz, nesta ordem:
 *   1. rotina_cobranca() no banco: carência vencida → suspensa; período cancelado acabou → expirada;
 *      ciclo vencido sem aviso → carência; checkout abandonado → expirada;
 *   2. reconciliação: pergunta ao gateway a situação das assinaturas vivas e corrige o que um webhook
 *      perdido deixou para trás (o gateway é a fonte da verdade).
 */
export async function POST(req: NextRequest) {
  const requestId = requestIdDe(req);
  if (ipDoCliente(req.headers) !== 'local' || !mesmoSegredo(req.headers.get('x-rotina-segredo'), process.env.ROTINA_SEGREDO)) {
    return respostaErro('ACESSO_NEGADO', 'Acesso negado.', requestId);
  }

  try {
    const admin = createAdminClient();
    const { data: tempo, error } = await admin.rpc('rotina_cobranca', {});
    if (error) throw error;

    const { data: vivas, error: e2 } = await admin
      .from('assinaturas')
      .select('id, gateway, external_subscription_id, expira_em, status')
      .in('status', ['ativa', 'em_carencia', 'suspensa'])
      .not('external_subscription_id', 'is', null)
      .limit(500);
    if (e2) throw e2;

    let corrigidas = 0;
    let falhas = 0;
    for (const a of vivas ?? []) {
      const g = a.gateway ? gateway(a.gateway) : null;
      const c = g ? await credenciais(g.id) : null;
      if (!g || !c || !a.external_subscription_id) continue;
      try {
        const s = await g.consultar(c, a.external_subscription_id);
        const hoje = new Date().toISOString().slice(0, 10);
        const fimLocal = a.expira_em ? new Date(a.expira_em).getTime() : 0;
        if (s.status === 'ativa' && s.periodoFim && s.periodoFim.getTime() > fimLocal) {
          await aplicarEvento(g.id as IdGateway, {
            eventId: `reconciliacao:${a.id}:${s.periodoFim.toISOString().slice(0, 10)}`,
            tipo: 'pagamento_confirmado',
            externalId: a.external_subscription_id,
            ocorridoEm: new Date(),
            periodoFim: s.periodoFim,
            resumo: { origem: 'reconciliacao' },
          });
          corrigidas++;
        } else if (s.status === 'cancelada' && a.status !== 'suspensa') {
          await aplicarEvento(g.id as IdGateway, {
            eventId: `reconciliacao:${a.id}:cancelada:${hoje}`,
            tipo: 'assinatura_cancelada',
            externalId: a.external_subscription_id,
            ocorridoEm: new Date(),
            resumo: { origem: 'reconciliacao' },
          });
          corrigidas++;
        }
      } catch (e) {
        falhas++;
        logger.warn('reconciliação: gateway não respondeu', { requestId, gateway: g.id, assinatura: a.id, erro: e instanceof Error ? e.message : String(e) });
      }
    }

    const resumo = { tempo, reconciliacao: { conferidas: vivas?.length ?? 0, corrigidas, falhas } };
    logger.info('rotina de cobrança', { requestId, ...resumo });
    return NextResponse.json(resumo);
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'rotina cobranca' });
  }
}
