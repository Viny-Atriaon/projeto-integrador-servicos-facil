/**
 * Resolução de domínio personalizado → slug do microsite.
 *
 * Premium: o prestador aponta seu domínio (ex.: joaomarceneiro.com.br)
 * via CNAME para a plataforma. O middleware detecta o host, consulta o
 * microsite com `dominio_personalizado` + `dominio_verificado = true`
 * e reescreve internamente para `/[slug]`.
 *
 * Edge-compatible: usa fetch direto na REST API do Supabase (PostgREST),
 * com cache em memória de curta duração para evitar 1 query por request.
 */

const MAIN_DOMAIN = process.env.NEXT_PUBLIC_MAIN_DOMAIN ?? 'servicosfacil.com.br';

/** Hosts que pertencem à própria plataforma (não são domínio personalizado). */
export function isHostPlataforma(host: string): boolean {
  const h = host.split(':')[0]!.toLowerCase();
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '0.0.0.0' ||
    h === MAIN_DOMAIN ||
    h.endsWith(`.${MAIN_DOMAIN}`) ||
    h.endsWith('.vercel.app')
  );
}

type CacheEntry = { slug: string | null; exp: number };
const cache = new Map<string, CacheEntry>();
const TTL_MS = 60_000; // 1 min

/**
 * Dado um host de domínio personalizado, retorna o slug do prestador
 * cujo microsite está ativo e com domínio verificado — ou null.
 */
export async function resolverDominioPersonalizado(
  host: string
): Promise<string | null> {
  const dominio = host.split(':')[0]!.toLowerCase().replace(/^www\./, '');

  const hit = cache.get(dominio);
  if (hit && hit.exp > Date.now()) return hit.slug;

  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !anon) return null;

  try {
    const url =
      `${base}/rest/v1/microsites` +
      `?select=prestadores(slug)` +
      `&dominio_personalizado=eq.${encodeURIComponent(dominio)}` +
      `&dominio_verificado=is.true` +
      `&ativo=is.true` +
      `&limit=1`;

    const res = await fetch(url, {
      headers: { apikey: anon, Authorization: `Bearer ${anon}` },
    });
    if (!res.ok) return null;

    const rows = (await res.json()) as Array<{ prestadores?: { slug?: string } | null }>;
    const slug = rows[0]?.prestadores?.slug ?? null;

    cache.set(dominio, { slug, exp: Date.now() + TTL_MS });
    return slug;
  } catch {
    return null;
  }
}
