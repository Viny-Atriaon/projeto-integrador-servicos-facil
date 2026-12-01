/**
 * Gradientes Tailwind por categoria — fonte única de verdade.
 * Usado em PrestadorCard, página de perfil, mapa, etc.
 */
export const CATEGORY_GRADIENTS: Record<string, string> = {
  Encanador: 'from-blue-500 to-cyan-500',
  Eletricista: 'from-amber-500 to-orange-500',
  Pintor: 'from-rose-500 to-pink-500',
  Pedreiro: 'from-stone-500 to-stone-700',
  Jardineiro: 'from-green-500 to-emerald-500',
  Diarista: 'from-sky-500 to-blue-500',
  Marceneiro: 'from-yellow-700 to-amber-800',
  'Ar-Condicionado': 'from-cyan-400 to-blue-600',
  Chaveiro: 'from-yellow-500 to-amber-600',
  Mecânico: 'from-zinc-500 to-zinc-700',
  'Tecnologia / TI': 'from-violet-500 to-purple-600',
  'Beleza & Estética': 'from-pink-500 to-fuchsia-600',
};

/** Variante com 3 stops para headers maiores (página de perfil) */
export const CATEGORY_GRADIENTS_RICH: Record<string, string> = {
  Encanador: 'from-blue-500 via-blue-600 to-cyan-600',
  Eletricista: 'from-amber-500 via-orange-500 to-orange-600',
  Pintor: 'from-rose-500 via-pink-500 to-pink-600',
  Pedreiro: 'from-stone-500 via-stone-600 to-stone-700',
  Jardineiro: 'from-green-500 via-emerald-500 to-emerald-600',
  Diarista: 'from-sky-500 via-blue-500 to-blue-600',
  Marceneiro: 'from-yellow-700 via-amber-700 to-amber-800',
  'Ar-Condicionado': 'from-cyan-400 via-cyan-500 to-blue-600',
  Chaveiro: 'from-yellow-500 via-amber-500 to-amber-600',
  Mecânico: 'from-zinc-500 via-zinc-600 to-zinc-700',
  'Tecnologia / TI': 'from-violet-500 via-purple-500 to-purple-600',
  'Beleza & Estética': 'from-pink-500 via-fuchsia-500 to-fuchsia-600',
};

const FALLBACK = 'from-brand-500 to-accent-500';
const FALLBACK_RICH = 'from-brand-500 to-brand-700';

export function getCategoryGradient(nome: string | null | undefined): string {
  return (nome && CATEGORY_GRADIENTS[nome]) || FALLBACK;
}

export function getCategoryGradientRich(nome: string | null | undefined): string {
  return (nome && CATEGORY_GRADIENTS_RICH[nome]) || FALLBACK_RICH;
}

/** Iniciais a partir de um nome (avatar fallback) */
export function getInitials(nome: string): string {
  return nome
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase();
}

/** Formata telefone BR (10 ou 11 dígitos) */
export function formatPhone(digits: string): string {
  if (digits.length === 11)
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10)
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return digits;
}
