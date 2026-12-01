import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { PrestadorCard } from '@/components/ui/PrestadorCard';
import { Heart } from 'lucide-react';
import type { PrestadorCardData } from '@/types/domain';

export const dynamic = 'force-dynamic';

export default async function FavoritosPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: favs } = await supabase
    .from('favoritos')
    .select(`
      prestador_id,
      prestadores!inner (
        id, slug, nome_exibicao, descricao, cidade, estado, logo_url, destaque,
        verificacao_status,
        categorias (nome, emoji)
      )
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  type FavRow = {
    prestadores: {
      id: string;
      slug: string;
      nome_exibicao: string;
      descricao: string;
      cidade: string;
      estado: string;
      logo_url: string | null;
      destaque: boolean;
      verificacao_status: string | null;
      categorias: { nome: string; emoji: string | null } | null;
    } | null;
  };

  const prestadores: PrestadorCardData[] = ((favs ?? []) as unknown as FavRow[])
    .filter((f): f is FavRow & { prestadores: NonNullable<FavRow['prestadores']> } => !!f.prestadores)
    .map((f) => ({
      id: f.prestadores.id,
      slug: f.prestadores.slug,
      nome_exibicao: f.prestadores.nome_exibicao,
      descricao: f.prestadores.descricao,
      categoria_nome: f.prestadores.categorias?.nome ?? '',
      categoria_emoji: f.prestadores.categorias?.emoji ?? null,
      cidade: f.prestadores.cidade,
      estado: f.prestadores.estado,
      logo_url: f.prestadores.logo_url,
      destaque: f.prestadores.destaque,
      verificado: f.prestadores.verificacao_status === 'aprovada',
    }));

  return (
    <>
      <h1 className="flex items-center gap-2 text-2xl font-bold text-brand-500">
        <Heart className="h-6 w-6 fill-red-500 text-red-500" /> Meus Favoritos
      </h1>
      <p className="mt-1 text-sm text-gray-600">Profissionais que você salvou.</p>

      {prestadores.length === 0 ? (
        <div className="mt-8 rounded-xl bg-white p-12 text-center shadow-sm">
          <Heart className="mx-auto h-10 w-10 text-gray-300" />
          <p className="mt-3 text-gray-500">Você ainda não favoritou ninguém.</p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {prestadores.map((p) => (<PrestadorCard key={p.id} prestador={p} />))}
        </div>
      )}
    </>
  );
}
