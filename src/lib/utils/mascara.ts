/**
 * Máscara de telefone brasileiro (fixo ou celular com DDD).
 * Limita a 11 dígitos e formata em tempo real:
 *   (67) 9999-9999      → fixo (10 dígitos)
 *   (67) 99999-9999     → celular (11 dígitos)
 */
export function mascararTelefone(valor: string): string {
  const d = valor.replace(/\D/g, '').slice(0, 11);
  if (d.length === 0) return '';
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  }
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Só os dígitos (para enviar/validar) */
export function apenasDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}
