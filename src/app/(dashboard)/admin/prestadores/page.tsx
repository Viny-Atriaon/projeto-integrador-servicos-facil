import { createClient } from '@/lib/supabase/server';
import { exigirAdminAcao, exigirAdminPagina } from '@/lib/auth/acesso';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { Check, X, Eye } from 'lucide-react';
import type { CategoriaJoin } from '@/types/domain';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

async function aprovar(id: string) {
  'use server';
  await exigirAdminAcao('admin');
  const supabase = await createClient();
  await supabase.from('prestadores').update({ status: 'ativo' }).eq('id', id);
  revalidatePath('/admin/prestadores');
}

async function rejeitar(id: string) {
  'use server';
  await exigirAdminAcao('admin');
  const supabase = await createClient();
  await supabase.from('prestadores').update({ status: 'bloqueado' }).eq('id', id);
  revalidatePath('/admin/prestadores');
}

export default async function AdminPrestadores() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  await exigirAdminPagina('admin', '/admin/prestadores');

  const { data: prestadores } = await supabase
    .from('prestadores')
    .select('id, slug, nome_exibicao, descricao, cidade, estado, created_at, status, categorias(nome, emoji)')
    .in('status', ['pendente', 'bloqueado'])
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  return (
    <>
      <h1 className="text-2xl font-bold text-brand-500">Moderação de anúncios</h1>
      <p className="mt-1 text-sm text-gray-600">Aprove ou rejeite anúncios pendentes.</p>

      <div className="mt-6 space-y-3">
        {(prestadores ?? []).length === 0 ? (
          <p className="rounded-xl bg-white p-8 text-center text-gray-500 shadow-sm">
            ✅ Sem anúncios pendentes!
          </p>
        ) : (
          (prestadores ?? []).map((p) => {
            const cat = p.categorias as CategoriaJoin | null;
            return (
              <div key={p.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-gray-900">{p.nome_exibicao}</h3>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        p.status === 'pendente' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'
                      }`}>{p.status}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {cat?.emoji} {cat?.nome} · {p.cidade}/{p.estado} · {new Date(p.created_at).toLocaleDateString('pt-BR')}
                    </p>
                    <p className="mt-2 line-clamp-2 text-sm text-gray-600">{p.descricao}</p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <Link
                      href={`/prestador/${p.slug}`}
                      target="_blank"
                      className="flex items-center justify-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
                    >
                      <Eye className="h-3.5 w-3.5" /> Ver
                    </Link>
                    {p.status === 'pendente' && (
                      <>
                        <form action={aprovar.bind(null, p.id)}>
                          <button className="flex w-full items-center justify-center gap-1 rounded-lg bg-green-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-600">
                            <Check className="h-3.5 w-3.5" /> Aprovar
                          </button>
                        </form>
                        <form action={rejeitar.bind(null, p.id)}>
                          <button className="flex w-full items-center justify-center gap-1 rounded-lg bg-red-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-600">
                            <X className="h-3.5 w-3.5" /> Bloquear
                          </button>
                        </form>
                      </>
                    )}
                    {p.status === 'bloqueado' && (
                      <form action={aprovar.bind(null, p.id)}>
                        <button className="flex w-full items-center justify-center gap-1 rounded-lg bg-blue-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-600">
                          Restaurar
                        </button>
                      </form>
                    )}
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
