import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import { Eye, MessageSquare, FilePlus } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function DashboardHome() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: anuncios } = await supabase
    .from('prestadores')
    .select('id, slug, nome_exibicao, status, visualizacoes, cliques_contato, created_at')
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  const totalViews = (anuncios ?? []).reduce((s, a) => s + a.visualizacoes, 0);
  const totalClicks = (anuncios ?? []).reduce((s, a) => s + a.cliques_contato, 0);

  return (
    <>
      <h1 className="text-2xl font-bold text-brand-500">Olá! 👋</h1>
      <p className="mt-1 text-sm text-gray-600">Veja o desempenho dos seus anúncios.</p>

      {/* Cards de estatísticas */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase text-gray-500">Anúncios</p>
          <p className="mt-1 text-3xl font-extrabold text-brand-500">{anuncios?.length ?? 0}</p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="flex items-center gap-1 text-xs font-bold uppercase text-gray-500"><Eye className="h-3 w-3" /> Visualizações</p>
          <p className="mt-1 text-3xl font-extrabold text-accent-500">{totalViews}</p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="flex items-center gap-1 text-xs font-bold uppercase text-gray-500"><MessageSquare className="h-3 w-3" /> Contatos</p>
          <p className="mt-1 text-3xl font-extrabold text-accent-500">{totalClicks}</p>
        </div>
      </div>

      {/* Lista de anúncios */}
      <div className="mt-8 rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-100 p-5">
          <h2 className="font-bold text-brand-500">Meus anúncios</h2>
          <Link href="/anuncios/novo" className="btn-accent text-sm"><FilePlus className="mr-1 h-4 w-4" /> Novo</Link>
        </div>
        {anuncios && anuncios.length > 0 ? (
          <div className="divide-y divide-gray-100">
            {anuncios.map((a) => (
              <div key={a.id} className="flex items-center justify-between p-5">
                <div>
                  <Link href={`/prestador/${a.slug}`} className="font-semibold text-brand-500 hover:underline">
                    {a.nome_exibicao}
                  </Link>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {a.visualizacoes} visualizações · {a.cliques_contato} contatos
                  </p>
                </div>
                <span className={`rounded-full px-2 py-1 text-xs font-bold ${statusClasses(a.status)}`}>
                  {statusLabel(a.status)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center text-gray-500">
            <p>Você ainda não tem anúncios.</p>
            <Link href="/anuncios/novo" className="btn-accent mt-4 inline-flex">Criar primeiro anúncio</Link>
          </div>
        )}
      </div>
    </>
  );
}

function statusLabel(s: string) {
  return { rascunho: 'Rascunho', pendente: 'Em análise', ativo: 'Ativo', pausado: 'Pausado', bloqueado: 'Bloqueado' }[s] ?? s;
}
function statusClasses(s: string) {
  return {
    rascunho: 'bg-gray-100 text-gray-700',
    pendente: 'bg-yellow-100 text-yellow-700',
    ativo: 'bg-green-100 text-green-700',
    pausado: 'bg-blue-100 text-blue-700',
    bloqueado: 'bg-red-100 text-red-700',
  }[s] ?? 'bg-gray-100 text-gray-700';
}
