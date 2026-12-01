/**
 * Envio de erro ao GlitchTip (ADR-008), compatível com o protocolo de envelope do
 * Sentry. Feito à mão em vez do SDK: são ~60 linhas contra um pacote grande que reescreve a build
 *.
 *
 * - Sem `GLITCHTIP_DSN` não faz nada (pendência do Vinicius: criar o projeto e passar o DSN).
 * - Nunca lança e nunca segura a resposta: tempo limite de 2 s, falha só vira log.
 * - Mascara e-mail, telefone e segredos com a mesma regra do logger.
 */
import 'server-only';
import { logger, maskValue } from '@/lib/logger';

interface Dsn {
  endpoint: string;
  chave: string;
}

let dsnCache: Dsn | null | undefined;

function lerDsn(): Dsn | null {
  if (dsnCache !== undefined) return dsnCache;
  const bruto = process.env.GLITCHTIP_DSN;
  dsnCache = null;
  if (!bruto) return dsnCache;
  try {
    const u = new URL(bruto);
    const projeto = u.pathname.replace(/^\/+/, '');
    if (!u.username || !/^\d+$/.test(projeto)) throw new Error('DSN sem chave ou projeto');
    // No servidor dá para falar direto com o GlitchTip local, sem dar a volta pela Cloudflare.
    const base = process.env.GLITCHTIP_ENDPOINT_INTERNO ?? `${u.protocol}//${u.host}`;
    dsnCache = { endpoint: `${base}/api/${projeto}/envelope/`, chave: u.username };
  } catch (e) {
    logger.warn('GLITCHTIP_DSN inválido; envio de erro desligado', { erro: e instanceof Error ? e.message : String(e) });
  }
  return dsnCache;
}

export interface ContextoErro {
  requestId?: string;
  origem?: 'servidor' | 'navegador';
  url?: string;
  metodo?: string;
  extra?: Record<string, unknown>;
}

export function reportarErro(erro: unknown, ctx: ContextoErro = {}): void {
  const dsn = lerDsn();
  if (!dsn) return;

  const e = erro instanceof Error ? erro : new Error(typeof erro === 'string' ? erro : 'erro sem mensagem');
  const eventId = crypto.randomUUID().replace(/-/g, '');
  const evento = {
    event_id: eventId,
    timestamp: new Date().toISOString(),
    level: 'error',
    platform: ctx.origem === 'navegador' ? 'javascript' : 'node',
    environment: process.env.NODE_ENV ?? 'production',
    release: process.env.NEXT_PUBLIC_APP_VERSION,
    tags: { requestId: ctx.requestId, origem: ctx.origem ?? 'servidor' },
    request: ctx.url ? { url: ctx.url, method: ctx.metodo } : undefined,
    exception: {
      values: [{ type: e.name, value: maskValue(e.message), stacktrace: { frames: framesDe(e.stack) } }],
    },
    extra: ctx.extra ? maskValue(ctx.extra) : undefined,
  };
  const corpo = [JSON.stringify({ event_id: eventId, sent_at: evento.timestamp }), JSON.stringify({ type: 'event' }), JSON.stringify(evento)].join('\n');

  fetch(dsn.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-sentry-envelope',
      'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${dsn.chave}, sentry_client=servicos-facil/1`,
    },
    body: corpo,
    signal: AbortSignal.timeout(2_000),
  })
    .then((r) => {
      if (!r.ok) logger.warn('GlitchTip recusou o evento', { status: r.status, requestId: ctx.requestId });
    })
    .catch((falha) => logger.warn('GlitchTip fora do ar', { erro: falha instanceof Error ? falha.message : String(falha) }));
}

/** Stack do Node → frames do Sentry (ordem: mais antigo primeiro). Caminho absoluto vira relativo. */
function framesDe(stack?: string) {
  if (!stack) return [];
  return stack
    .split('\n')
    .slice(1, 30)
    .map((linha) => linha.trim().match(/^at (?:(.+?) )?\(?(.+?):(\d+):(\d+)\)?$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => ({
      function: m[1] ?? '?',
      filename: m[2]!.replace(/^.*[\\/](servicos-facil|sf-build)[\\/]/, ''),
      lineno: Number(m[3]),
      colno: Number(m[4]),
      in_app: !m[2]!.includes('node_modules'),
    }))
    .reverse();
}
