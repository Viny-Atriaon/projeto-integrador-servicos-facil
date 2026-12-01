import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { COOKIE_REGIAO } from '@/lib/geo/types';
import { logger } from '@/lib/logger';
import { z } from 'zod';

/**
 * POST /api/regiao/detectar — detecção automática da região do visitante.
 *
 * Dois caminhos (ambos terminam em `regiao_mais_proxima`):
 *   • GPS    → body { lat, lng } (preciso, exige permissão do navegador)
 *   • IP     → sem body: usa geo da Vercel Edge OU API gratuita ipwho.is
 *
 * Define o cookie `sf_regiao` com a origem ('gps' | 'ip').
 */

const bodySchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  })
  .partial();

/** Extrai o 1º IP público do X-Forwarded-For (ignora IPs privados/loopback) */
function ipPublico(req: NextRequest): string | null {
  const xff =
    req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? '';
  for (const parte of xff.split(',')) {
    const ip = parte.trim();
    if (
      ip &&
      !ip.startsWith('10.') &&
      !ip.startsWith('192.168.') &&
      !ip.startsWith('127.') &&
      !ip.startsWith('::1') &&
      !/^172\.(1[6-9]|2\d|3[01])\./.test(ip)
    ) {
      return ip;
    }
  }
  return null;
}

/** Resolve lat/lng a partir do IP — Vercel Edge primeiro, ipwho.is como fallback */
async function coordsPorIp(
  req: NextRequest
): Promise<{ lat: number; lng: number } | null> {
  // 1. Vercel injeta req.geo em produção (grátis, sem request externo)
  const geo = (
    req as unknown as { geo?: { latitude?: string; longitude?: string } }
  ).geo;
  if (geo?.latitude && geo?.longitude) {
    const lat = Number(geo.latitude);
    const lng = Number(geo.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  }

  // 2. Fallback: API gratuita ipwho.is (https, sem chave)
  const ip = ipPublico(req);
  if (!ip) return null;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 3000);
    const res = await fetch(
      `https://ipwho.is/${ip}?fields=success,latitude,longitude`,
      { signal: ctrl.signal }
    );
    clearTimeout(t);
    if (!res.ok) return null;
    const j = (await res.json()) as {
      success?: boolean;
      latitude?: number;
      longitude?: number;
    };
    if (j.success && typeof j.latitude === 'number' && typeof j.longitude === 'number') {
      return { lat: j.latitude, lng: j.longitude };
    }
  } catch {
    /* timeout / rede — sem detecção */
  }
  return null;
}

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(raw ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  }

  let origem: 'gps' | 'ip';
  let coords: { lat: number; lng: number } | null;

  if (parsed.data.lat != null && parsed.data.lng != null) {
    origem = 'gps';
    coords = { lat: parsed.data.lat, lng: parsed.data.lng };
  } else {
    origem = 'ip';
    coords = await coordsPorIp(req);
  }

  if (!coords) {
    // Nada detectável (ex.: localhost em dev) — mantém o padrão atual
    return NextResponse.json({ ok: false, motivo: 'sem_localizacao' });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('regiao_mais_proxima', {
    p_lat: coords.lat,
    p_lng: coords.lng,
  });

  if (error || !data || data.length === 0) {
    if (error) logger.error('[API] /regiao/detectar error', { message: error.message });
    return NextResponse.json({ ok: false, motivo: 'sem_regiao' });
  }

  const r = data[0]!;
  const payload = {
    id: r.id,
    slug: r.slug,
    uf: r.uf,
    municipio: r.municipio,
    regiao: r.regiao,
    nomeExibicao: r.nome_exibicao,
    origem,
  };

  const out = NextResponse.json({ ok: true, regiao: payload });
  out.cookies.set(COOKIE_REGIAO, encodeURIComponent(JSON.stringify(payload)), {
    maxAge: 60 * 60 * 24 * 30,
    sameSite: 'lax',
    path: '/',
    httpOnly: false, // legível pelo seletor client
  });
  return out;
}
