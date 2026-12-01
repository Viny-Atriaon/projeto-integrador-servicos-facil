import { createClient } from '@/lib/supabase/server';
import { PrestadorCard } from '@/components/ui/PrestadorCard';
import { BuscaPorRaio } from '@/components/ui/BuscaPorRaio';
import { FiltrosAvancados } from '@/components/ui/FiltrosAvancados';
import type { PrestadorListItem, PrestadorNoRaio } from '@/types/domain';
import { SectionErrorBoundary } from '@/components/ui/SectionErrorBoundary';
import { getRegiaoAtiva, resolverRegiaoId } from '@/lib/geo/server';
import Link from 'next/link';
import { MapaPrestadoresLazy as MapaPrestadores } from '@/components/ui/MapaPrestadoresLazy';
import { z } from 'zod';
import { Map, List } from 'lucide-react';

const searchSchema = z.object({
  q: z.string().trim().max(100).optional(),
  categoria: z.string().trim().max(50).optional(),
  cidade: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  raio: z.coerce.number().int().min(1).max(500).default(25).optional(),
  view: z.enum(['lista', 'mapa']).default('lista'),
});

interface SearchPageProps {
  searchParams: Promise<Record<string, string | undefined>>;
}

export const dynamic = 'force-dynamic';

export default async function BuscarPage(props: SearchPageProps) {
  const searchParams = await props.searchParams;
  const parsed = searchSchema.safeParse(searchParams);
  const filtros = parsed.success ? parsed.data : { page: 1, view: 'lista' as const };

  const supabase = await createClient();
  const PER_PAGE = 24;

  let prestadores: Array<PrestadorListItem | PrestadorNoRaio> = [];

  if (filtros.lat && filtros.lng) {
    const { data } = await supabase.rpc('prestadores_no_raio', {
      p_lat: filtros.lat,
      p_lng: filtros.lng,
      p_raio_km: filtros.raio ?? 25,
      p_categoria_slug: filtros.categoria,
      p_busca: filtros.q,
      p_limit: PER_PAGE,
      p_offset: (filtros.page - 1) * PER_PAGE,
    });
    prestadores = data ?? [];
  } else {
    // Sem GPS → usa a região ativa do visitante com fallback em cascata
    const regiao = await getRegiaoAtiva();
    const regiaoId = await resolverRegiaoId(regiao.slug);
    const { data } = await supabase.rpc('listar_prestadores_geo', {
      p_regiao_id: regiaoId ?? undefined,
      p_uf: regiao.uf,
      p_municipio: filtros.cidade ?? regiao.municipio,
      p_categoria_slug: filtros.categoria,
      p_busca: filtros.q,
      p_limit: PER_PAGE,
      p_offset: (filtros.page - 1) * PER_PAGE,
    });
    prestadores = data ?? [];
  }

  const { data: categorias } = await supabase
    .from('categorias')
    .select('slug, nome, emoji')
    .eq('ativo', true)
    .order('ordem');

  const total = prestadores.length;
  const isMapa = filtros.view === 'mapa';

  // Pins para o mapa (apenas com geo)
  const pins = prestadores
    .filter((p) => p.latitude && p.longitude)
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      nome_exibicao: p.nome_exibicao,
      latitude: Number(p.latitude),
      longitude: Number(p.longitude),
      categoria_nome: p.categoria_nome,
      categoria_emoji: p.categoria_emoji,
      verificado: p.verificado ?? false,
      destaque: p.destaque ?? false,
      distancia_km:
        'distancia_km' in p && p.distancia_km != null ? Number(p.distancia_km) : undefined,
    }));

  const userPos = filtros.lat && filtros.lng ? { lat: filtros.lat, lng: filtros.lng } : null;

  const linkComView = (view: 'lista' | 'mapa') => {
    const q = new URLSearchParams();
    Object.entries(filtros).forEach(([k, v]) => {
      if (v && k !== 'view') q.set(k, String(v));
    });
    q.set('view', view);
    return `?${q.toString()}`;
  };

  return (
    <div className="container py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-500">
            {filtros.q
              ? `Resultados para "${filtros.q}"`
              : filtros.categoria
              ? `Profissionais — ${categorias?.find((c) => c.slug === filtros.categoria)?.nome ?? filtros.categoria}`
              : userPos
              ? `Profissionais a até ${filtros.raio} km`
              : 'Todos os profissionais'}
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            {total} profissional{total !== 1 ? 'is' : ''} encontrado{total !== 1 ? 's' : ''}
          </p>
        </div>

        {/* Toggle lista/mapa */}
        <div className="inline-flex overflow-hidden rounded-full border border-gray-200 bg-white shadow-sm">
          <Link
            href={linkComView('lista')}
            className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold transition ${
              !isMapa ? 'bg-brand-500 text-white' : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <List className="h-3.5 w-3.5" /> Lista
          </Link>
          <Link
            href={linkComView('mapa')}
            className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold transition ${
              isMapa ? 'bg-brand-500 text-white' : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Map className="h-3.5 w-3.5" /> Mapa
          </Link>
        </div>
      </div>

      {/* Layout 2 colunas (filtros + resultados) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
        {/* Sidebar de filtros */}
        <aside className="space-y-4">
          <BuscaPorRaio />
          <FiltrosAvancados />

          <div className="rounded-2xl border border-gray-200 bg-white p-5">
            <h3 className="text-sm font-bold text-gray-900">Categorias</h3>
            <div className="mt-3 flex flex-col gap-1">
              <Link
                href="/buscar"
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  !filtros.categoria
                    ? 'bg-accent-500 text-white'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                🔍 Todos
              </Link>
              {(categorias ?? []).map((c) => (
                <Link
                  key={c.slug}
                  href={`/buscar?categoria=${c.slug}`}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    filtros.categoria === c.slug
                      ? 'bg-accent-500 text-white'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {c.emoji} {c.nome}
                </Link>
              ))}
            </div>
          </div>
        </aside>

        {/* Conteúdo principal */}
        <div>
          {isMapa ? (
            pins.length > 0 ? (
              <div className="overflow-hidden rounded-2xl border border-gray-200 shadow-sm">
                <SectionErrorBoundary section="o mapa">
                  <MapaPrestadores
                    pins={pins}
                    centro={userPos}
                    raio={userPos ? filtros.raio : undefined}
                    height="600px"
                  />
                </SectionErrorBoundary>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-white p-12 text-center">
                <Map className="mx-auto h-10 w-10 text-gray-300" />
                <p className="mt-3 text-gray-500">
                  Nenhum profissional com localização para mostrar no mapa.
                </p>
              </div>
            )
          ) : prestadores.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {prestadores.map((p) => (
                <PrestadorCard key={p.id} prestador={p} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-white p-12 text-center">
              <p className="text-2xl">🔍</p>
              <p className="mt-3 text-gray-500">Nenhum profissional encontrado.</p>
              <Link href="/buscar" className="btn-outline mt-4 inline-flex">
                Limpar filtros
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
