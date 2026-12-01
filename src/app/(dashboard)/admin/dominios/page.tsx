import { createClient } from '@/lib/supabase/server';
import { exigirAdminPagina } from '@/lib/auth/acesso';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { CheckCircle2, XCircle, Globe } from 'lucide-react';
import type { PrestadorJoinResumo } from '@/types/domain';

export const dynamic = 'force-dynamic';

async function assertAdmin() {
  await exigirAdminPagina('admin', '/admin/dominios');
  return createClient();
}

async function verificar(id: string, valor: boolean) {
  'use server';
  const supabase = await assertAdmin();
  await supabase.from('microsites').update({ dominio_verificado: valor }).eq('id', id);
  revalidatePath('/admin/dominios');
}

export default async function AdminDominios() {
  const supabase = await assertAdmin();

  const { data: microsites } = await supabase
    .from('microsites')
    .select('id, dominio_personalizado, dominio_verificado, ativo, prestadores(nome_exibicao, slug)')
    .not('dominio_personalizado', 'is', null)
    .order('dominio_verificado', { ascending: true });

  const lista = microsites ?? [];

  return (
    <>
      <h1 className="flex items-center gap-2 text-2xl font-bold text-brand-500">
        <Globe className="h-6 w-6" /> Domínios personalizados
      </h1>
      <p className="mt-1 text-sm text-gray-600">
        Confira o apontamento DNS (CNAME) antes de verificar. Domínios verificados
        passam a servir o microsite do prestador.
      </p>

      <div className="mt-6 space-y-3">
        {lista.length === 0 ? (
          <p className="rounded-xl bg-white p-8 text-center text-gray-500 shadow-sm">
            Nenhum domínio personalizado cadastrado.
          </p>
        ) : (
          lista.map((m) => {
            const pres = m.prestadores as PrestadorJoinResumo | null;
            return (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-gray-900">
                      {m.dominio_personalizado}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        m.dominio_verificado
                          ? 'bg-green-100 text-green-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {m.dominio_verificado ? 'Verificado' : 'Pendente'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    {pres?.nome_exibicao} · servicosfacil.com.br/{pres?.slug}
                  </p>
                </div>
                <div className="flex gap-2">
                  {m.dominio_verificado ? (
                    <form action={verificar.bind(null, m.id, false)}>
                      <button className="flex items-center gap-1 rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-bold text-gray-700 hover:bg-gray-200">
                        <XCircle className="h-3.5 w-3.5" /> Revogar
                      </button>
                    </form>
                  ) : (
                    <form action={verificar.bind(null, m.id, true)}>
                      <button className="flex items-center gap-1 rounded-lg bg-green-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-600">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Verificar
                      </button>
                    </form>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </>
  );
}
