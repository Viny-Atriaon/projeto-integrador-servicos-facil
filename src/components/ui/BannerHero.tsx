import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Sparkles } from 'lucide-react';

interface Props {
  /** UUID da região ativa (segmentação) */
  regiaoId?: string | null;
  categoriaId?: string | null;
}

/**
 * Banner Hero patrocinado — segmentado por região.
 * Rotaciona entre até 5 banners ativos da região (1 sorteado por visita).
 * Server Component sem cache (rotação real a cada page load).
 */
export async function BannerHero({ regiaoId, categoriaId }: Props) {
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_banners_regiao', {
    p_tipo: 'banner_hero',
    p_regiao_id: regiaoId ?? undefined,
    p_categoria_id: categoriaId ?? undefined,
  });

  if (!data || data.length === 0) return null;

  // SQL já retorna ORDER BY random() LIMIT 5 — sorteia 1 dos retornados
  const banner = data[Math.floor(Math.random() * data.length)];
  if (!banner) return null;

  // Registra impressão (fire and forget)
  supabase.rpc('registrar_impressao_patrocinio', { p_id: banner.id });

  const bgImage = banner.banner_url
    ? `url("${banner.banner_url}")`
    : `linear-gradient(135deg, #1a3c5e 0%, #2ecc71 100%)`;

  return (
    <Link
      href={banner.link_url ?? `/prestador/${banner.prestador_slug}`}
      className="container mt-6 block"
    >
      <div
        className="relative overflow-hidden rounded-2xl bg-cover bg-center p-6 shadow-lg ring-1 ring-black/5 sm:p-8"
        style={{ backgroundImage: bgImage }}
      >
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">
          <Sparkles className="h-3 w-3" /> Patrocinado
        </span>

        <div className="relative z-10 flex flex-col gap-3 text-white">
          <p className="text-xs font-bold uppercase tracking-wider opacity-90">
            {banner.categoria_emoji} {banner.categoria_nome}
          </p>
          <h2 className="text-2xl font-extrabold leading-tight drop-shadow-md sm:text-3xl">
            {banner.banner_titulo ?? banner.prestador_nome}
          </h2>
          {banner.banner_subtitulo && (
            <p className="max-w-2xl text-sm font-medium opacity-90 drop-shadow sm:text-base">
              {banner.banner_subtitulo}
            </p>
          )}
          <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-accent-500 px-4 py-2 text-sm font-bold shadow-md">
            Ver oferta →
          </span>
        </div>

        {banner.banner_url && (
          <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/30 to-transparent" />
        )}
      </div>
    </Link>
  );
}
