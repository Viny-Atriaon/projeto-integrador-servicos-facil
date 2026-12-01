import { createClient } from '@/lib/supabase/server';
import { exigirAdminAcao, exigirAdminPagina } from '@/lib/auth/acesso';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { Check, X } from 'lucide-react';
import type { PrestadorJoinResumo } from '@/types/domain';
import { RatingStars } from '@/components/ui/RatingStars';

export const dynamic = 'force-dynamic';

async function aprovar(id: string) {
  'use server';
  await exigirAdminAcao('admin');
  const supabase = await createClient();
  await supabase.from('avaliacoes').update({ aprovado: true }).eq('id', id);
  revalidatePath('/admin/avaliacoes');
}

async function rejeitar(id: string) {
  'use server';
  await exigirAdminAcao('admin');
  const supabase = await createClient();
  await supabase.from('avaliacoes').delete().eq('id', id);
  revalidatePath('/admin/avaliacoes');
}

export default async function AdminAvaliacoes() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  await exigirAdminPagina('admin', '/admin/avaliacoes');

  const { data: avaliacoes } = await supabase
    .from('avaliacoes')
    .select('id, nome_avaliador, nota, titulo, comentario, servico_realizado, recomenda, created_at, prestadores(nome_exibicao, slug)')
    .eq('aprovado', false)
    .order('created_at', { ascending: false });

  return (
    <>
      <h1 className="text-2xl font-bold text-brand-500">Moderação de avaliações</h1>
      <p className="mt-1 text-sm text-gray-600">Aprovar ou descartar avaliações pendentes.</p>

      <div className="mt-6 space-y-3">
        {(avaliacoes ?? []).length === 0 ? (
          <p className="rounded-xl bg-white p-8 text-center text-gray-500 shadow-sm">✅ Tudo em dia!</p>
        ) : (
          (avaliacoes ?? []).map((a) => {
            const pres = a.prestadores as PrestadorJoinResumo | null;
            return (
              <div key={a.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <p className="text-xs text-gray-500">
                      Para: <strong className="text-gray-700">{pres?.nome_exibicao}</strong>
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="font-bold text-gray-900">{a.nome_avaliador}</span>
                      <RatingStars rating={a.nota} size="sm" showNumber={false} />
                    </div>
                    {a.titulo && <h4 className="mt-1 font-semibold">{a.titulo}</h4>}
                    {a.comentario && <p className="mt-1 text-sm text-gray-700">{a.comentario}</p>}
                  </div>
                  <div className="flex flex-col gap-2">
                    <form action={aprovar.bind(null, a.id)}>
                      <button className="flex items-center gap-1 rounded-lg bg-green-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-600">
                        <Check className="h-3.5 w-3.5" /> Aprovar
                      </button>
                    </form>
                    <form action={rejeitar.bind(null, a.id)}>
                      <button className="flex items-center gap-1 rounded-lg bg-red-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-600">
                        <X className="h-3.5 w-3.5" /> Descartar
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
