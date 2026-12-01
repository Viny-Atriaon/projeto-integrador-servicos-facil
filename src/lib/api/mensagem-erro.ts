/**
 * Lê a mensagem de erro de uma resposta da API no navegador.
 *
 * Aceita os dois formatos enquanto as rotas migram para o envelope padrão:
 *   antigo: { "error": "texto" }
 *   novo:   { "error": { "code": "...", "message": "texto", "requestId": "..." } }
 * Com o requestId, o suporte acha o erro exato no log.
 */
export function mensagemDeErro(corpo: unknown, padrao = 'Algo deu errado. Tente de novo.'): string {
  const erro = (corpo as { error?: unknown } | null | undefined)?.error;
  if (typeof erro === 'string' && erro.trim()) return erro;
  if (erro && typeof erro === 'object') {
    const { message, requestId } = erro as { message?: unknown; requestId?: unknown };
    if (typeof message === 'string' && message.trim()) {
      return typeof requestId === 'string' ? `${message} (código ${requestId.slice(0, 8)})` : message;
    }
  }
  return padrao;
}

/** Code estável do erro, quando a rota já usa o envelope novo (ex.: 'PLANO_SEM_ACESSO'). */
export function codigoDeErro(corpo: unknown): string | undefined {
  const erro = (corpo as { error?: unknown } | null | undefined)?.error;
  const code = erro && typeof erro === 'object' ? (erro as { code?: unknown }).code : undefined;
  return typeof code === 'string' ? code : undefined;
}
