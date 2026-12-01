import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { SiteBuilderForm } from './SiteBuilderForm';
import { SiteOnboarding } from './SiteOnboarding';

export const dynamic = 'force-dynamic';

export default async function MeuSitePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: anuncios } = await supabase
    .from('prestadores')
    .select('id, slug, nome_exibicao, cidade, estado, categorias(nome, emoji)')
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('created_at', { ascending: true });

  // Sem anúncio ainda → mostra onboarding integrado (não redireciona)
  if (!anuncios || anuncios.length === 0) {
    const { data: categorias } = await supabase
      .from('categorias')
      .select('id, nome, emoji')
      .eq('ativo', true)
      .order('nome');

    return (
      <>
        <h1 className="text-2xl font-bold text-brand-500">Meu Site</h1>
        <p className="mt-1 text-sm text-gray-600">
          Configure seu perfil profissional e monte seu site em minutos.
        </p>
        <SiteOnboarding categorias={categorias ?? []} />
      </>
    );
  }

  const anuncio = anuncios[0]!;
  const { data: microsite } = await supabase
    .from('microsites')
    .select('*')
    .eq('prestador_id', anuncio.id)
    .maybeSingle();

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-500">Meu Site</h1>
          <p className="mt-1 text-sm text-gray-600">
            Monte seu site profissional. Ele fica em{' '}
            <code className="rounded bg-gray-100 px-1.5 py-0.5 text-xs">
              servicosfacil.com.br/{anuncio.slug}
            </code>
          </p>
        </div>
        {microsite?.ativo && (
          <Link
            href={`/${anuncio.slug}`}
            target="_blank"
            className="btn-outline inline-flex items-center gap-1.5 text-sm"
          >
            <ExternalLink className="h-4 w-4" /> Ver meu site
          </Link>
        )}
      </div>

      <SiteBuilderForm
        prestadorId={anuncio.id}
        slug={anuncio.slug}
        inicial={microsite}
        prestador={{
          nome_exibicao: anuncio.nome_exibicao,
          cidade: anuncio.cidade,
          estado: anuncio.estado,
          categoria: anuncio.categorias as { nome: string; emoji: string | null } | null,
        }}
      />
    </>
  );
}
