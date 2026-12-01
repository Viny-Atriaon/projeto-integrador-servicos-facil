import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requestIdDe } from '@/lib/api/erros';
import { logger } from '@/lib/logger';
import { reportarErro } from '@/lib/observabilidade/reportar';

/**
 * POST /api/telemetria/erro — erro capturado no navegador (src/lib/observabilidade/avisar-navegador.ts).
 * Público e sem sessão de propósito: a tela que quebrou pode ser a de login. Contido pelo rate limit
 * de API do middleware (30/min por IP) e pelos tetos de tamanho abaixo. Responde 204 sempre que o
 * corpo é válido — quem chama não precisa saber se o GlitchTip está ligado.
 */
const schema = z
  .object({
    mensagem: z.string().max(500),
    stack: z.string().max(4000).optional(),
    digest: z.string().max(100).optional(),
    escopo: z.string().max(60).optional(),
    url: z.string().max(500).optional(),
  })
  .strict();

export async function POST(req: NextRequest) {
  const requestId = requestIdDe(req);
  const texto = await req.text();
  if (texto.length > 8_000) return new NextResponse(null, { status: 413 });

  let corpo: unknown;
  try {
    corpo = JSON.parse(texto);
  } catch {
    return new NextResponse(null, { status: 422 });
  }
  const parsed = schema.safeParse(corpo);
  if (!parsed.success) return new NextResponse(null, { status: 422 });

  const { mensagem, stack, digest, escopo, url } = parsed.data;
  const erro = new Error(mensagem || 'erro no navegador');
  erro.name = 'ErroNavegador';
  if (stack) erro.stack = stack;

  logger.warn('erro no navegador', { requestId, escopo, url, digest, mensagem });
  reportarErro(erro, { requestId, origem: 'navegador', url, extra: { escopo, digest } });
  return new NextResponse(null, { status: 204 });
}
