import { createClient } from '@/lib/supabase/server';
import { HeroSearch } from '@/components/ui/HeroSearch';
import { PrestadorCard } from '@/components/ui/PrestadorCard';
import { StatsBar } from '@/components/ui/StatsBar';
import { BannerHero } from '@/components/ui/BannerHero';
import { getRegiaoAtiva, resolverRegiaoId } from '@/lib/geo/server';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Sparkles, ShieldCheck, Clock, MapPin, Star } from 'lucide-react';

// Conteúdo depende da região do visitante (cookie) → sem cache estático
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const supabase = await createClient();
  const regiao = await getRegiaoAtiva();
  const regiaoId = await resolverRegiaoId(regiao.slug);

  const [{ data: categorias }, { data: prestadores }, { count: totalPrestadores }, { data: cidadesData }] =
    await Promise.all([
      supabase.from('categorias').select('slug, nome, emoji').eq('ativo', true).order('ordem'),
      supabase.rpc('listar_prestadores_geo', {
        p_regiao_id: regiaoId ?? undefined,
        p_uf: regiao.uf,
        p_municipio: regiao.municipio,
        p_limit: 12,
        p_offset: 0,
      }),
      supabase
        .from('prestadores')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'ativo')
        .is('deleted_at', null),
      supabase
        .from('prestadores')
        .select('cidade')
        .eq('status', 'ativo')
        .is('deleted_at', null),
    ]);

  const cidadesUnicas = new Set((cidadesData ?? []).map((c) => c.cidade)).size;
  const nivelFallback = prestadores?.[0]?.nivel_fallback ?? 'brasil';

  return (
    <>
      <HeroSearch categorias={categorias ?? []} />

      <StatsBar
        total={totalPrestadores ?? 0}
        categorias={(categorias ?? []).length}
        cidades={cidadesUnicas}
      />

      {/* Banner patrocinado segmentado pela região ativa */}
      <BannerHero regiaoId={regiaoId} />

      {/* Categorias */}
      <section className="border-b border-gray-100 bg-white">
        <div className="container py-10">
          <div className="mb-5 flex items-end justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Categorias populares</h2>
              <p className="mt-0.5 text-sm text-gray-500">Encontre profissionais por especialidade</p>
            </div>
            <Link
              href="/buscar"
              className="hidden items-center gap-1 text-sm font-semibold text-brand-500 transition hover:text-brand-600 sm:inline-flex"
            >
              Ver todas <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {(categorias ?? []).map((c) => (
              <Link
                key={c.slug}
                href={`/buscar?categoria=${c.slug}`}
                className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-gray-100 bg-gray-50 p-4 text-center shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:bg-white hover:shadow-card-md"
              >
                <span className="text-3xl transition-transform duration-200 group-hover:scale-110">{c.emoji}</span>
                <span className="text-xs font-bold text-gray-700 group-hover:text-brand-600">
                  {c.nome}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Grid de prestadores */}
      <section className="container py-14">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 sm:text-3xl">
              Profissionais em <span className="text-accent-500">{regiao.nomeExibicao}</span>
            </h2>
            <p className="mt-1 flex items-center gap-1 text-sm text-gray-500">
              <MapPin className="h-3.5 w-3.5" />
              {nivelFallback === 'regiao'
                ? `Mostrando profissionais de ${regiao.nomeExibicao}`
                : nivelFallback === 'municipio'
                ? `Ampliamos para ${regiao.municipio} — poucos na sua região`
                : nivelFallback === 'uf'
                ? `Ampliamos para todo o ${regiao.uf} — ainda poucos na sua cidade`
                : 'Mostrando profissionais de todo o Brasil'}
            </p>
          </div>
          <Link
            href="/buscar"
            className="text-sm font-semibold text-accent-500 hover:text-accent-600"
          >
            Ver todos →
          </Link>
        </div>

        {prestadores && prestadores.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {prestadores.map((p) => (
              <PrestadorCard key={p.id} prestador={p} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-white p-12 text-center">
            <p className="text-5xl">🔍</p>
            <p className="mt-4 text-gray-500">Ainda não há prestadores cadastrados.</p>
            <Link href="/cadastro" className="btn-accent mt-4 inline-flex">
              Seja o primeiro a anunciar
            </Link>
          </div>
        )}
      </section>

      {/* Como funciona */}
      <section className="border-y border-gray-200 bg-gray-50">
        <div className="container py-14">
          <h2 className="text-center text-2xl font-bold text-gray-900 sm:text-3xl">
            Como funciona
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-center text-sm text-gray-500">
            Encontre e contrate em 3 passos simples
          </p>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
            {[
              { num: '1', icon: Sparkles, title: 'Busque', text: 'Filtre por categoria e cidade para encontrar profissionais perto de você.' },
              { num: '2', icon: ShieldCheck, title: 'Avalie', text: 'Veja perfis completos, serviços oferecidos e avaliações.' },
              { num: '3', icon: Clock, title: 'Contrate', text: 'Fale direto pelo WhatsApp e combine o serviço.' },
            ].map((s) => (
              <div
                key={s.num}
                className="relative rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
              >
                <span className="absolute -top-3 left-6 inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent-500 text-sm font-bold text-white">
                  {s.num}
                </span>
                <s.icon className="mt-2 h-8 w-8 text-accent-500" />
                <h3 className="mt-3 text-lg font-bold text-gray-900">{s.title}</h3>
                <p className="mt-1 text-sm text-gray-600">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA final */}
      <section className="bg-gradient-to-br from-brand-500 via-brand-600 to-brand-700 py-14 text-white">
        <div className="container max-w-2xl text-center">
          <span className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider ring-1 ring-white/20">
            <Sparkles className="h-3.5 w-3.5 text-accent-400" /> Para profissionais
          </span>
          <h2 className="text-2xl font-extrabold sm:text-3xl">
            Seja encontrado por quem precisa de você
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-white/80">
            Anuncie gratuitamente e receba clientes na sua região sem pagar nada.
          </p>
          <ul className="mx-auto mt-5 flex max-w-md flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-white/90">
            {['Cadastro grátis', 'Sem mensalidade', 'Cancela quando quiser'].map((b) => (
              <li key={b} className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-accent-400" /> {b}
              </li>
            ))}
          </ul>
          <Link
            href="/cadastro"
            className="btn-accent mt-7 px-8 py-3.5 text-base"
          >
            Cadastrar meu serviço grátis <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </>
  );
}
