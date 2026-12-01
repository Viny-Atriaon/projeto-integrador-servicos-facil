import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import type { Diferencial, ServicoRico, Depoimento, VideoMicrosite } from '@/lib/validations/microsite';
import { lerTema } from '@/lib/microsite/tema';
import { MicrositeView } from '@/components/microsite/MicrositeView';

export const dynamic = 'force-dynamic';

// Rotas estáticas do (public) têm precedência; ainda assim blindamos.
const RESERVADOS = new Set([
  'buscar', 'jobs', 'cadastro', 'login', 'recuperar-senha', 'termos',
  'privacidade', 'lgpd', 'contato', 'sobre', 'checkout', 'prestador',
  'dashboard', 'admin', 'api', 'anuncios', 'perfil', 'patrocinar',
  'favoritos', 'leads', 'chat', 'analytics',
]);

async function getMicrosite(slug: string) {
  if (RESERVADOS.has(slug)) return null;
  const supabase = await createClient();
  // Microsites são a página pessoal do profissional — ficam acessíveis
  // independente do status do anúncio no marketplace (pendente/ativo/etc).
  // O que determina se o site está online é apenas microsite.ativo = true.
  const { data: prestador } = await supabase
    .from('prestadores')
    .select('id, nome_exibicao, slug, cidade, estado, categorias(nome, emoji)')
    .eq('slug', slug)
    .is('deleted_at', null)
    .maybeSingle();
  if (!prestador) return null;

  const { data: microsite } = await supabase
    .from('microsites')
    .select('*')
    .eq('prestador_id', prestador.id)
    .eq('ativo', true)
    .maybeSingle();
  if (!microsite) return null;

  return { prestador, microsite };
}

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params;
  const dados = await getMicrosite(params.slug);
  if (!dados) return { title: 'Site não encontrado' };
  const { prestador, microsite } = dados;
  return {
    title: `${microsite.headline ?? prestador.nome_exibicao}`,
    description: microsite.subtitulo ?? microsite.sobre?.slice(0, 160) ?? '',
    openGraph: {
      title: prestador.nome_exibicao,
      description: microsite.subtitulo ?? '',
      images: microsite.banner_url ? [microsite.banner_url] : undefined,
    },
  };
}

export default async function MicrositePage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const dados = await getMicrosite(params.slug);
  if (!dados) return notFound();

  const { prestador, microsite: m } = dados;

  // Home do ServiçosFácil (assinatura do rodapé). Absoluto para
  // funcionar mesmo quando o microsite está em domínio personalizado.
  const homeServicosFacil =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.NODE_ENV === 'development' ? 'http://localhost:3000' : 'https://servicosfacil.com.br');

  return (
    <MicrositeView
      homeServicosFacil={homeServicosFacil}
      tema={lerTema((m as { tema?: unknown }).tema)}
      prestador={{
        nome_exibicao: prestador.nome_exibicao,
        cidade: prestador.cidade,
        estado: prestador.estado,
        categoria: prestador.categorias as { nome: string; emoji: string | null } | null,
      }}
      m={{
        ...m,
        latitude: m.latitude == null ? null : Number(m.latitude),
        longitude: m.longitude == null ? null : Number(m.longitude),
        diferenciais: (m.diferenciais ?? []) as Diferencial[],
        servicos_ricos: (m.servicos_ricos ?? []) as ServicoRico[],
        depoimentos: (m.depoimentos ?? []) as Depoimento[],
        videos: (m.videos ?? []) as VideoMicrosite[],
      }}
    />
  );
}
