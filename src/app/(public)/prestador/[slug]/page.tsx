import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  AlertTriangle,
  Eye,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { SeloVerificado } from '@/components/ui/SeloVerificado';
import { RatingStars } from '@/components/ui/RatingStars';
import { PerfilActions } from './PerfilActions';
import { AvaliacoesList } from '@/components/ui/AvaliacoesList';
import { BannerSidebar } from '@/components/ui/BannerSidebar';
import { getCategoryGradientRich, getInitials, formatPhone } from '@/lib/constants/categorias';
import type { CategoriaJoin, PrestadorRating } from '@/types/domain';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const supabase = await createClient();
  const { data } = await supabase
    .from('prestadores')
    .select('nome_exibicao, descricao, cidade, estado')
    .eq('slug', params.slug)
    .eq('status', 'ativo')
    .is('deleted_at', null)
    .single();

  // notFound aqui, e não só na página: o loading.tsx da área pública faz a página começar o streaming
  // com 200, e robô de busca recebe 404 de verdade só se a decisão sair antes, nos metadados.
  if (!data) notFound();

  return {
    title: `${data.nome_exibicao} — ${data.cidade}/${data.estado}`,
    description: data.descricao.slice(0, 160),
    openGraph: {
      title: data.nome_exibicao,
      description: data.descricao.slice(0, 200),
      type: 'profile',
    },
  };
}

export default async function PrestadorPage(props: Props) {
  const params = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: prestador } = await supabase
    .from('prestadores')
    .select(
      `id, nome_exibicao, descricao, servicos, telefone, whatsapp, email_contato,
       cidade, estado, bairros, horario_atendimento, logo_url,
       destaque, visualizacoes, created_at, verificacao_status,
       categoria_id,
       categorias (nome, emoji, slug)`
    )
    .eq('slug', params.slug)
    .eq('status', 'ativo')
    .is('deleted_at', null)
    .single();

  if (!prestador) return notFound();

  supabase.rpc('incrementar_visualizacao', { p_prestador_id: prestador.id });

  // Dados extras em paralelo
  const [{ data: fotos }, { data: avaliacoes }, { data: rating }, { data: favorito }] = await Promise.all([
    supabase.from('prestador_fotos').select('id, url, legenda').eq('prestador_id', prestador.id).order('ordem'),
    supabase
      .from('avaliacoes')
      .select('id, nome_avaliador, nota, titulo, comentario, servico_realizado, recomenda, resposta_prestador, resposta_em, created_at')
      .eq('prestador_id', prestador.id)
      .eq('aprovado', true)
      .order('created_at', { ascending: false })
      .limit(10),
    supabase.from('v_prestador_rating').select('*').eq('prestador_id', prestador.id).single(),
    user
      ? supabase.from('favoritos').select('user_id').eq('user_id', user.id).eq('prestador_id', prestador.id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const wppNumber = prestador.whatsapp ?? prestador.telefone;
  const wppLink = `https://wa.me/55${wppNumber}?text=${encodeURIComponent(
    `Olá! Vi seu anúncio no ServiçosFácil e gostaria de um orçamento.`
  )}`;

  const cat = prestador.categorias as CategoriaJoin | null;
  const gradient = getCategoryGradientRich(cat?.nome);
  const initials = getInitials(prestador.nome_exibicao);
  const memberSince = new Date(prestador.created_at).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const verificado = prestador.verificacao_status === 'aprovada';
  const ratingData = rating as PrestadorRating | null;
  const totalAval = ratingData?.total_avaliacoes ?? 0;
  const mediaGeral = Number(ratingData?.media_geral ?? 0);

  return (
    <div className="bg-gray-50 pb-12">
      <div className={`relative bg-gradient-to-br ${gradient} pb-24 pt-6`}>
        <div className="container">
          <Link href="/buscar" className="inline-flex items-center gap-1.5 text-sm font-medium text-white/80 hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Voltar para busca
          </Link>
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-15" style={{
          backgroundImage: 'radial-gradient(circle at 15% 35%, white 1px, transparent 1px), radial-gradient(circle at 75% 50%, white 1px, transparent 1px)',
          backgroundSize: '80px 80px, 120px 120px',
        }} />
      </div>

      <div className="container relative z-10 max-w-5xl">
        {/* Card principal */}
        <div className="relative z-10 -mt-20 overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-gray-200/60">
          <div className="p-6 sm:p-8">
            <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              {prestador.logo_url ? (
                <Image src={prestador.logo_url} alt={prestador.nome_exibicao} width={112} height={112} className="h-28 w-28 rounded-2xl border-4 border-white object-cover shadow-lg ring-1 ring-gray-200" />
              ) : (
                <div className={`flex h-28 w-28 flex-shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-gradient-to-br ${gradient} text-3xl font-bold text-white shadow-lg ring-1 ring-gray-200`}>
                  {initials}
                </div>
              )}

              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-extrabold text-gray-900 sm:text-3xl">{prestador.nome_exibicao}</h1>
                  {verificado && <SeloVerificado size="md" label />}
                  {prestador.destaque && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-2.5 py-1 text-xs font-bold uppercase text-yellow-800">
                      ⭐ Destaque
                    </span>
                  )}
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-gray-600">
                  <span>{cat?.emoji}</span> {cat?.nome}
                </p>

                {totalAval > 0 && (
                  <div className="mt-2">
                    <RatingStars
                      rating={mediaGeral}
                      total={totalAval}
                      size="md"
                    />
                  </div>
                )}

                <div className="mt-2 flex flex-wrap gap-3 text-xs text-gray-500">
                  <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {prestador.cidade}/{prestador.estado}</span>
                  <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> {prestador.visualizacoes} visualizações</span>
                  <span>Membro desde {memberSince}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Grid de conteúdo */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Coluna principal */}
          <div className="space-y-6 lg:col-span-2">
            <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200/60">
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">Sobre</h2>
              <p className="mt-3 whitespace-pre-line text-base leading-relaxed text-gray-700">{prestador.descricao}</p>
            </section>

            {prestador.servicos.length > 0 && (
              <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200/60">
                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">Serviços oferecidos</h2>
                <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {prestador.servicos.map((s) => (
                    <li key={s} className="flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm font-medium text-gray-700">
                      <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-accent-500" /> {s}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Galeria de fotos */}
            {fotos && fotos.length > 0 && (
              <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200/60">
                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">Trabalhos realizados</h2>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {fotos.map((f) => (
                    <a key={f.id} href={f.url} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden rounded-lg">
                      <Image src={f.url} alt={f.legenda ?? ''} width={400} height={400} className="aspect-square w-full object-cover transition group-hover:scale-105" />
                    </a>
                  ))}
                </div>
              </section>
            )}

            {/* Avaliações */}
            <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200/60">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Avaliações ({ratingData?.total_avaliacoes ?? 0})
                </h2>
                {totalAval > 0 && (
                  <RatingStars
                    rating={mediaGeral}
                    total={totalAval}
                    size="sm"
                  />
                )}
              </div>
              <div className="mt-4">
                <AvaliacoesList avaliacoes={avaliacoes ?? []} />
              </div>
            </section>
          </div>

          {/* Coluna lateral */}
          <aside className="space-y-4">
            <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200/60">
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">Contato</h2>

              <div className="mt-4 space-y-2.5">
                <a href={`tel:+55${prestador.telefone}`} className="flex items-center gap-3 rounded-xl bg-gray-50 px-3 py-2.5 transition hover:bg-gray-100">
                  <Phone className="h-4 w-4 flex-shrink-0 text-accent-500" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Telefone</p>
                    <p className="truncate text-sm font-semibold text-gray-900">{formatPhone(prestador.telefone)}</p>
                  </div>
                </a>

                {prestador.email_contato && (
                  <a href={`mailto:${prestador.email_contato}`} className="flex items-center gap-3 rounded-xl bg-gray-50 px-3 py-2.5 transition hover:bg-gray-100">
                    <Mail className="h-4 w-4 flex-shrink-0 text-accent-500" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">E-mail</p>
                      <p className="truncate text-sm font-semibold text-gray-900">{prestador.email_contato}</p>
                    </div>
                  </a>
                )}

                {prestador.horario_atendimento && (
                  <div className="flex items-center gap-3 rounded-xl bg-gray-50 px-3 py-2.5">
                    <Clock className="h-4 w-4 flex-shrink-0 text-accent-500" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Horário</p>
                      <p className="text-sm font-semibold text-gray-900">{prestador.horario_atendimento}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-5">
                <PerfilActions
                  prestadorId={prestador.id}
                  prestadorNome={prestador.nome_exibicao}
                  wppLink={wppLink}
                  isLogged={!!user}
                  isFavorito={!!favorito}
                />
              </div>
            </div>

            {/* Banner patrocinado lateral */}
            <BannerSidebar categoriaId={prestador.categoria_id} cidade={prestador.cidade} />

            <Link href={`/denunciar?prestador=${prestador.id}`} className="flex items-center justify-center gap-1.5 text-xs text-gray-400 transition hover:text-red-500">
              <AlertTriangle className="h-3 w-3" /> Denunciar este anúncio
            </Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
