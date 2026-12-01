/**
 * Destino depois do login/MFA: só caminho interno do próprio site.
 * Barra 'https://outro.site', '//outro.site', '/\outro.site' e quebra de linha — tudo que o navegador
 * trataria como outro site. Sem isso, `/login?next=https://site-falso` vira isca de phishing com a nossa URL.
 */
export function destinoSeguro(next: string | null | undefined, padrao = '/dashboard'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\') || /[\r\n\t]/.test(next)) {
    return padrao;
  }
  return next.slice(0, 300);
}
