import 'server-only';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { COOKIE_REGIAO, REGIAO_DEFAULT, type RegiaoAtiva } from './types';

/**
 * Resolve a região ativa do visitante (server-side).
 * Prioridade: cookie (manual/gps/ip já resolvido) → default.
 * O middleware popula o cookie a partir do geo-IP da Vercel.
 */
export async function getRegiaoAtiva(): Promise<RegiaoAtiva> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(COOKIE_REGIAO)?.value;

  if (raw) {
    try {
      const parsed = JSON.parse(decodeURIComponent(raw)) as Partial<RegiaoAtiva>;
      if (parsed.slug && parsed.uf && parsed.municipio) {
        return {
          id: parsed.id ?? '',
          slug: parsed.slug,
          uf: parsed.uf,
          municipio: parsed.municipio,
          regiao: parsed.regiao ?? null,
          nomeExibicao: parsed.nomeExibicao ?? `${parsed.municipio}, ${parsed.uf}`,
          origem: parsed.origem ?? 'manual',
        };
      }
    } catch {
      /* cookie corrompido — ignora, cai no default */
    }
  }
  return REGIAO_DEFAULT;
}

/** Resolve o UUID da região pelo slug (necessário para queries) */
export async function resolverRegiaoId(slug: string): Promise<string | null> {
  if (!slug) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from('regioes')
    .select('id')
    .eq('slug', slug)
    .eq('ativo', true)
    .maybeSingle();
  return data?.id ?? null;
}

/** Lista regiões para o seletor (busca opcional) */
export async function listarRegioes(busca?: string) {
  const supabase = await createClient();
  let q = supabase
    .from('regioes')
    .select('id, slug, uf, municipio, regiao, nome_exibicao')
    .eq('ativo', true)
    .order('uf')
    .order('municipio')
    .limit(60);
  if (busca && busca.trim().length >= 2) {
    q = q.ilike('nome_exibicao', `%${busca.trim()}%`);
  }
  const { data } = await q;
  return data ?? [];
}
