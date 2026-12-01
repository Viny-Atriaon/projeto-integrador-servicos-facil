import validator from 'validator';

/**
 * Sanitização de inputs — segunda linha de defesa
 *
 * IMPORTANTE: NUNCA confie em sanitização sozinha.
 *   1. Use sempre queries parametrizadas (Supabase já faz)
 *   2. Use sempre validação Zod ANTES desta camada
 *   3. Esta camada apenas remove conteúdo perigoso
 *
 * NOTA: implementação via regex pura (sem DOMPurify/jsdom) para evitar
 * que xhr-sync-worker.js de jsdom carregue no servidor e chame process.exit(0).
 */

/** Remove TODAS as tags HTML — para campos texto puro */
export function sanitizeText(input: string): string {
  if (!input) return '';
  return input.replace(/<[^>]*>/g, '').trim();
}

/** Permite apenas tags seguras de formatação — para campos rich text */
export function sanitizeRichText(input: string): string {
  if (!input) return '';
  const ALLOWED = new Set(['b', 'i', 'em', 'strong', 'p', 'br', 'ul', 'ol', 'li', 'a']);
  const SAFE_URL = /^(?:https?|mailto|tel):/i;
  return input
    .replace(/<(\/?)(\w+)([^>]*)>/g, (_, slash, tag, attrs) => {
      const t = tag.toLowerCase();
      if (!ALLOWED.has(t)) return '';
      if (slash) return `</${t}>`;
      if (t !== 'a') return `<${t}>`;
      const hrefM = /href="([^"]*)"/.exec(attrs);
      const href = hrefM?.[1] ?? '';
      if (!SAFE_URL.test(href)) return '<a>';
      const relM = /rel="([^"]*)"/.exec(attrs);
      const targetM = /target="([^"]*)"/.exec(attrs);
      const rel = relM ? ` rel="${relM[1]}"` : '';
      const target = targetM ? ` target="${targetM[1]}"` : '';
      return `<a href="${href}"${target}${rel}>`;
    })
    .trim();
}

/** Normaliza e valida email */
export function sanitizeEmail(input: string): string | null {
  if (!input) return null;
  const normalized = validator.normalizeEmail(input.trim().toLowerCase(), {
    all_lowercase: true,
    gmail_remove_dots: false,
  });
  if (!normalized || !validator.isEmail(normalized)) return null;
  return normalized;
}

/** Sanitiza telefone — só números, com DDD */
export function sanitizePhone(input: string): string | null {
  if (!input) return null;
  const digits = input.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 13) return null;
  return digits;
}

/** URL — só http/https, sem javascript: ou data: */
export function sanitizeUrl(input: string): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!validator.isURL(trimmed, { protocols: ['http', 'https'], require_protocol: true })) {
    return null;
  }
  return trimmed;
}

/** CPF — valida dígitos verificadores */
export function validateCPF(cpf: string): boolean {
  const digits = cpf.replace(/\D/g, '');
  if (digits.length !== 11) return false;
  if (/^(\d)\1+$/.test(digits)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(digits[i]!) * (10 - i);
  let check = 11 - (sum % 11);
  if (check >= 10) check = 0;
  if (check !== parseInt(digits[9]!)) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(digits[i]!) * (11 - i);
  check = 11 - (sum % 11);
  if (check >= 10) check = 0;
  return check === parseInt(digits[10]!);
}

/** CNPJ — valida dígitos verificadores */
export function validateCNPJ(cnpj: string): boolean {
  const digits = cnpj.replace(/\D/g, '');
  if (digits.length !== 14) return false;
  if (/^(\d)\1+$/.test(digits)) return false;

  const calc = (slice: number) => {
    const arr = digits.slice(0, slice).split('').map(Number);
    let n = slice - 7;
    let sum = 0;
    for (let i = slice; i >= 1; i--) {
      sum += arr[slice - i]! * n--;
      if (n < 2) n = 9;
    }
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };

  return (
    calc(12) === parseInt(digits[12]!) && calc(13) === parseInt(digits[13]!)
  );
}

/** Slug seguro para URLs */
export function toSlug(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .substring(0, 80);
}
