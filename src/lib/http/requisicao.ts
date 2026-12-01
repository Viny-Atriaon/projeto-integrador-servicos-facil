/**
 * Identidade da requisição: IP real do cliente e requestId (ADR-008).
 *
 * O app só escuta em 127.0.0.1 e a única entrada pública é o Cloudflare Tunnel. A Cloudflare sempre
 * sobrescreve `CF-Connecting-IP` com o IP de quem chegou na borda, então ele é confiável aqui.
 * `X-Forwarded-For` NÃO é lido: o primeiro item pode ser escrito pelo próprio cliente, e usar isso no
 * rate limit deixava qualquer um escapar trocando o cabeçalho.
 */

const IP_VALIDO = /^[0-9a-f.:]{3,45}$/i;

export function ipDoCliente(headers: Headers): string {
  const cf = headers.get('cf-connecting-ip')?.trim();
  if (cf && IP_VALIDO.test(cf)) return cf;
  // Sem Cloudflare = chamada feita do próprio servidor (monitor, smoke de deploy, auditoria).
  return 'local';
}

const ID_VALIDO = /^[A-Za-z0-9-]{8,64}$/;

/** Reaproveita um id que já veio (ex.: retry interno) se tiver formato seguro; senão gera um novo. */
export function requestIdPara(headers: Headers): string {
  const vindo = headers.get('x-request-id');
  return vindo && ID_VALIDO.test(vindo) ? vindo : crypto.randomUUID();
}
