/**
 * Contrato único de erro da API.
 *
 *   { "error": { "code": "PLANO_SEM_ACESSO", "message": "texto para a pessoa", "requestId": "..." } }
 *
 * `code` é estável (o front e integrações decidem por ele); `message` é escrita de propósito.
 * Erro de banco, de terceiro ou inesperado vai para o log com o requestId e o cliente recebe só a
 * mensagem genérica — nunca `error.message` do Supabase/gateway.
 */
import 'server-only';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import { reportarErro } from '@/lib/observabilidade/reportar';

export const CODIGOS = {
  NAO_AUTENTICADO: 401,
  ACESSO_NEGADO: 403,
  MFA_OBRIGATORIO: 403,
  PLANO_SEM_ACESSO: 403,
  PLANO_LIMITE_ATINGIDO: 403,
  NAO_ENCONTRADO: 404,
  CONFLITO: 409,
  ENTRADA_INVALIDA: 422,
  MUITAS_REQUISICOES: 429,
  ERRO_INTERNO: 500,
  SERVICO_EXTERNO_INDISPONIVEL: 502,
} as const;

export type CodigoErro = keyof typeof CODIGOS;

/** Erro que a aplicação lança de propósito: a mensagem pode ir para o cliente. */
export class ErroApp extends Error {
  readonly code: CodigoErro;
  readonly detalhes?: Record<string, unknown>;
  constructor(code: CodigoErro, message: string, detalhes?: Record<string, unknown>) {
    super(message);
    this.name = 'ErroApp';
    this.code = code;
    this.detalhes = detalhes;
  }
}

/** Reconhece pelo formato, não por instanceof (módulo duplicado no bundle quebra instanceof). */
export function ehErroApp(e: unknown): e is ErroApp {
  return (
    typeof e === 'object' &&
    e !== null &&
    (e as { name?: unknown }).name === 'ErroApp' &&
    typeof (e as { code?: unknown }).code === 'string' &&
    (e as { code: string }).code in CODIGOS
  );
}

export function requestIdDe(req: Request | { headers: Headers }): string {
  return req.headers.get('x-request-id') ?? crypto.randomUUID();
}

/** Para rotas que não recebem `req`: o middleware já pôs o id nos cabeçalhos da requisição. */
export async function requestIdAtual(): Promise<string> {
  const h = await headers();
  return h.get('x-request-id') ?? crypto.randomUUID();
}

export function respostaErro(
  code: CodigoErro,
  message: string,
  requestId: string,
  detalhes?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json(
    { error: { code, message, requestId, ...(detalhes ? { detalhes } : {}) } },
    { status: CODIGOS[code], headers: { 'x-request-id': requestId } },
  );
}

/**
 * Converte qualquer erro em resposta segura. ErroApp passa como está; erro de limite vindo do
 * gatilho do banco (P0001 'PLANO_LIMITE_ATINGIDO') vira 403 com code estável; o resto é 500
 * genérico com o detalhe só no log.
 */
export function tratarErro(e: unknown, requestId: string, contexto?: Record<string, unknown>): NextResponse {
  if (ehErroApp(e)) return respostaErro(e.code, e.message, requestId, e.detalhes);

  const pg = e as { code?: string; message?: string; details?: string; hint?: string } | null;
  if (pg?.code === 'P0001' && pg.message === 'PLANO_LIMITE_ATINGIDO') {
    return respostaErro('PLANO_LIMITE_ATINGIDO', 'Você chegou ao limite do seu pacote. Veja os pacotes em /planos.', requestId, {
      funcionalidade: pg.details,
      limite: pg.hint ? Number(pg.hint) : undefined,
    });
  }

  logger.error('erro não tratado na API', {
    requestId,
    ...contexto,
    erro: e instanceof Error ? { nome: e.name, mensagem: e.message } : { valor: String(e) },
  });
  reportarErro(e instanceof Error ? e : new Error(pg?.message ?? String(e)), { requestId, extra: contexto });
  return respostaErro('ERRO_INTERNO', 'Não foi possível concluir agora. Tente de novo em instantes.', requestId);
}
