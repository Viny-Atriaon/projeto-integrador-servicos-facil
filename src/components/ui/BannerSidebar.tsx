import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Sparkles } from 'lucide-react';

export async function BannerSidebar({
  categoriaId,
  cidade,
}: { categoriaId?: string | null; cidade?: string | null }) {
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_patrocinio_ativo', {
    p_tipo: 'banner_sidebar',
    p_categoria_id: categoriaId ?? undefined,
    p_cidade: cidade ?? undefined,
  });

  const banner = data?.[0];
  if (!banner) return null;

  supabase.rpc('registrar_impressao_patrocinio', { p_id: banner.id });

  return (
    <Link
      href={banner.link_url ?? `/prestador/${banner.prestador_slug}`}
      className="group relative block overflow-hidden rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 p-5 text-white shadow-md transition hover:shadow-xl"
    >
      <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-black/30 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
        <Sparkles className="h-2.5 w-2.5" /> Ad
      </span>
      <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">
        {banner.categoria_emoji} {banner.categoria_nome}
      </p>
      <h3 className="mt-1 text-lg font-extrabold leading-tight">
        {banner.banner_titulo ?? banner.prestador_nome}
      </h3>
      {banner.banner_subtitulo && (
        <p className="mt-1 text-xs opacity-80">{banner.banner_subtitulo}</p>
      )}
      <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold underline-offset-2 group-hover:underline">
        Ver mais →
      </span>
    </Link>
  );
}
