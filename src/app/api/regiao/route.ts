import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { COOKIE_REGIAO } from '@/lib/geo/types';
import { logger } from '@/lib/logger';
import { z } from 'zod';

/** GET /api/regiao?q=texto — lista regiões para o seletor */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim() ?? '';
  const supabase = await createClient();

  let query = supabase
    .from('regioes')
    .select('id, slug, uf, municipio, regiao, nome_exibicao')
    .eq('ativo', true)
    .order('uf')
    .order('municipio')
    .limit(60);

  if (q.length >= 2) query = query.ilike('nome_exibicao', `%${q}%`);

  const { data, error } = await query;
  if (error) {
    logger.error('[API] /regiao GET error', { message: error.message });
    return NextResponse.json({ error: 'Erro ao listar regiões' }, { status: 500 });
  }
  return NextResponse.json({ data: data ?? [] });
}

const setSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/).max(60),
  origem: z.enum(['manual', 'gps', 'ip']).default('manual'),
});

/** POST /api/regiao — define a região ativa (cookie) */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = setSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: regiao } = await supabase
    .from('regioes')
    .select('id, slug, uf, municipio, regiao, nome_exibicao')
    .eq('slug', parsed.data.slug)
    .eq('ativo', true)
    .maybeSingle();

  if (!regiao) {
    return NextResponse.json({ error: 'Região não encontrada' }, { status: 404 });
  }

  const payload = {
    id: regiao.id,
    slug: regiao.slug,
    uf: regiao.uf,
    municipio: regiao.municipio,
    regiao: regiao.regiao,
    nomeExibicao: regiao.nome_exibicao,
    origem: parsed.data.origem,
  };

  const res = NextResponse.json({ ok: true, regiao: payload });
  res.cookies.set(COOKIE_REGIAO, encodeURIComponent(JSON.stringify(payload)), {
    maxAge: 60 * 60 * 24 * 30,
    sameSite: 'lax',
    path: '/',
    // legível pelo client (seletor) — não contém dado sensível
    httpOnly: false,
  });
  return res;
}
