import { NextResponse, type NextRequest } from 'next/server';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { logger } from '@/lib/logger';
import { mesmoSegredo } from '@/lib/cobranca/nucleo';
import { conexaoPorId, provedor, registrarEventos } from '@/lib/whatsapp/conexao';
import '@/lib/whatsapp/provedores';

/**
 * Webhook de WhatsApp de UMA conexão (F16/F17, ADR-007): `/api/webhooks/whatsapp/<id da conexão>`.
 * Cada prestador cadastra a URL dele no app dele da Meta — assim sabemos qual segredo usar ANTES de
 * ler o corpo.
 *
 * GET  — validação da URL pela Meta: `hub.mode=subscribe` + `hub.verify_token` (o nosso, tempo
 *        constante) → devolve `hub.challenge`.
 * POST — avisos: assinatura conferida sobre o corpo BRUTO; inválida = 401 sem tocar
 *        no banco; repetido não duplica (id externo único); falha nossa = 500 para a Meta reenviar.
 */
type Ctx = { params: Promise<{ conexao: string }> };
const TETO_CORPO = 512_000;

export async function GET(req: NextRequest, ctx: Ctx) {
  const c = await conexaoPorId((await ctx.params).conexao);
  const q = req.nextUrl.searchParams;
  const desafio = q.get('hub.challenge') ?? '';
  if (!c || q.get('hub.mode') !== 'subscribe' || !mesmoSegredo(q.get('hub.verify_token'), c.config.verify_token) || !/^[\w-]{1,200}$/.test(desafio)) {
    return new NextResponse('forbidden', { status: 403 });
  }
  return new NextResponse(desafio, { status: 200, headers: { 'Content-Type': 'text/plain' } });
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const requestId = requestIdDe(req);
  const c = await conexaoPorId((await ctx.params).conexao);
  const p = c ? provedor(c.modo) : null;
  if (!c || !p) return respostaErro('NAO_ENCONTRADO', 'Conexão desconhecida.', requestId);

  const corpo = await req.text();
  if (corpo.length > TETO_CORPO) return new NextResponse(null, { status: 413 });

  let eventos;
  try {
    eventos = p.lerWebhook(c.config, corpo, req.headers, new URL(req.url));
  } catch (e) {
    logger.warn('[SECURITY] webhook de WhatsApp recusado', { requestId, conexao: c.id, motivo: e instanceof Error ? e.message : 'desconhecido' });
    return respostaErro('ACESSO_NEGADO', 'Assinatura do webhook inválida.', requestId);
  }
  if (eventos.length === 0) return NextResponse.json({ ok: true });

  try {
    const r = await registrarEventos(c, eventos);
    logger.info('webhook de WhatsApp registrado', { requestId, conexao: c.id, eventos: eventos.length, novas: r.novas });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'webhook whatsapp', conexao: c.id });
  }
}
