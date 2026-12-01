import { NextResponse, type NextRequest } from 'next/server';
import { ehErroApp, requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { logger } from '@/lib/logger';
import { aplicarEvento, credenciais, gateway } from '@/lib/cobranca/nucleo';
import '@/lib/cobranca/gateways';

/**
 * POST /api/webhooks/assinatura/:gateway — avisos de cobrança recorrente (ADR-005).
 *
 * - Lê o corpo BRUTO: a assinatura do gateway é calculada sobre ele, e qualquer parse antes estraga a
 *   conferência.
 * - Gateway sem credencial configurada = recusa (503): em produção, webhook sem segredo não é aceito.
 * - Assinatura do webhook inválida = 401, sem tocar no banco.
 * - Repetido ou fora de ordem: a máquina do banco ignora (200 do mesmo jeito, para o gateway parar de tentar).
 */
const TETO_CORPO = 256_000;

export async function POST(req: NextRequest, props: { params: Promise<{ gateway: string }> }) {
  const requestId = requestIdDe(req);
  const g = gateway((await props.params).gateway);
  if (!g) return respostaErro('NAO_ENCONTRADO', 'Gateway desconhecido.', requestId);

  const c = await credenciais(g.id);
  if (!c) return respostaErro('SERVICO_EXTERNO_INDISPONIVEL', 'Gateway não conectado.', requestId);

  const corpo = await req.text();
  if (corpo.length > TETO_CORPO) return new NextResponse(null, { status: 413 });

  let evento;
  try {
    evento = await g.lerWebhook(c, corpo, req.headers, new URL(req.url));
  } catch (e) {
    // assinatura conferiu, mas o gateway (consultado de volta) não respondeu: 5xx para ele reenviar
    if (ehErroApp(e)) return tratarErro(e, requestId, { rota: 'webhook assinatura', gateway: g.id });
    logger.warn('[SECURITY] webhook de assinatura recusado', { requestId, gateway: g.id, motivo: e instanceof Error ? e.message : 'desconhecido' });
    return respostaErro('ACESSO_NEGADO', 'Assinatura do webhook inválida.', requestId);
  }
  if (!evento) return NextResponse.json({ ignorado: true });

  try {
    const r = await aplicarEvento(g.id, evento);
    logger.info('webhook de assinatura aplicado', { requestId, gateway: g.id, eventId: evento.eventId, tipo: evento.tipo, status: r?.status ?? 'sem_assinatura_local' });
    return NextResponse.json({ status: r?.status ?? 'sem_assinatura_local' });
  } catch (e) {
    // 500 de propósito: o gateway reenvia depois, e o evento não se perde
    return tratarErro(e, requestId, { rota: 'webhook assinatura', gateway: g.id });
  }
}
