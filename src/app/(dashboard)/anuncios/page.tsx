import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import Link from 'next/link';
import type { CategoriaJoin } from '@/types/domain';
import NextImage from 'next/image';
import { Eye, Pencil, Pause, Play, Trash2, PlusCircle, MapPin } from 'lucide-react';

export const dynamic = 'force-dynamic';

async function pausar(id: string) {
  'use server';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.from('prestadores').update({ status: 'pausado' }).eq('id', id).eq('user_id', user!.id);
  revalidatePath('/anuncios');
}

async function ativar(id: string) {
  'use server';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.from('prestadores').update({ status: 'ativo' }).eq('id', id).eq('user_id', user!.id);
  revalidatePath('/anuncios');
}

async function deletar(id: string) {
  'use server';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  await supabase
    .from('prestadores')
    .update({ deleted_at: new Date().toISOString(), status: 'pausado' })
    .eq('id', id)
    .eq('user_id', user!.id);
  revalidatePath('/anuncios');
}

export default async function MeusAnunciosPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: anuncios } = await supabase
    .from('prestadores')
    .select('id, slug, nome_exibicao, descricao, status, visualizacoes, cliques_contato, logo_url, created_at, categorias(nome, emoji)')
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-brand-500">Meus Anúncios</h1>
        <Link href="/anuncios/novo" className="btn-accent text-sm">
          <PlusCircle className="mr-1.5 h-4 w-4 inline" /> Novo
        </Link>
      </div>

      <div className="mt-6 space-y-4">
        {(anuncios ?? []).length === 0 ? (
          <div className="rounded-xl bg-white p-12 text-center shadow-sm">
            <p className="text-gray-500">Você ainda não tem anúncios.</p>
            <Link href="/anuncios/novo" className="btn-accent mt-4 inline-flex">Criar primeiro</Link>
          </div>
        ) : (
          (anuncios ?? []).map((a) => {
            const cat = a.categorias as CategoriaJoin | null;
            const statusClass = ({
              rascunho: 'bg-gray-100 text-gray-700',
              pendente: 'bg-yellow-100 text-yellow-700',
              ativo: 'bg-green-100 text-green-700',
              pausado: 'bg-blue-100 text-blue-700',
              bloqueado: 'bg-red-100 text-red-700',
            } as Record<string, string>)[a.status] ?? 'bg-gray-100 text-gray-700';
            return (
              <div key={a.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  {a.logo_url ? (
                    <NextImage src={a.logo_url} alt="" width={64} height={64} className="h-16 w-16 rounded-lg object-cover" />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-gray-100 text-2xl">
                      {cat?.emoji ?? '📋'}
                    </div>
                  )}

                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-gray-900">{a.nome_exibicao}</h3>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${statusClass}`}>
                        {a.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {cat?.emoji} {cat?.nome} · {a.visualizacoes} views · {a.cliques_contato} contatos
                    </p>
                    <p className="mt-1.5 line-clamp-1 text-xs text-gray-600">{a.descricao}</p>
                  </div>

                  <div className="flex flex-wrap gap-2 sm:flex-col">
                    <Link
                      href={`/prestador/${a.slug}`}
                      target="_blank"
                      className="flex items-center justify-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
                    >
                      <Eye className="h-3.5 w-3.5" /> Ver
                    </Link>
                    <Link
                      href={`/anuncios/${a.id}/editar`}
                      className="flex items-center justify-center gap-1 rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-600"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Editar
                    </Link>
                    {a.status === 'ativo' ? (
                      <form action={pausar.bind(null, a.id)}>
                        <button className="flex w-full items-center justify-center gap-1 rounded-lg border border-blue-300 px-3 py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-50">
                          <Pause className="h-3.5 w-3.5" /> Pausar
                        </button>
                      </form>
                    ) : a.status === 'pausado' ? (
                      <form action={ativar.bind(null, a.id)}>
                        <button className="flex w-full items-center justify-center gap-1 rounded-lg border border-green-300 px-3 py-1.5 text-xs font-bold text-green-600 hover:bg-green-50">
                          <Play className="h-3.5 w-3.5" /> Ativar
                        </button>
                      </form>
                    ) : null}
                    <form action={deletar.bind(null, a.id)}>
                      <button className="flex w-full items-center justify-center gap-1 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50">
                        <Trash2 className="h-3.5 w-3.5" /> Excluir
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </>
  );
}
