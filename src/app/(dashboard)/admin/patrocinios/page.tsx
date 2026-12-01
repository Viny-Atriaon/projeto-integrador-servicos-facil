import { createClient } from '@/lib/supabase/server';
import { exigirAdminAcao, exigirAdminPagina } from '@/lib/auth/acesso';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { Check, Pause, X, Sparkles } from 'lucide-react';
import type { PrestadorJoinResumo } from '@/types/domain';

export const dynamic = 'force-dynamic';

async function aprovarPatrocinio(id: string) {
  'use server';
  await exigirAdminAcao('admin');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.from('patrocinios').update({
    status: 'ativo',
    aprovado_por: user?.id,
    aprovado_em: new Date().toISOString(),
  }).eq('id', id);
  revalidatePath('/admin/patrocinios');
}

async function pausarPatrocinio(id: string) {
  'use server';
  await exigirAdminAcao('admin');
  const supabase = await createClient();
  await supabase.from('patrocinios').update({ status: 'pausado' }).eq('id', id);
  revalidatePath('/admin/patrocinios');
}

async function cancelarPatrocinio(id: string) {
  'use server';
  await exigirAdminAcao('admin');
  const supabase = await createClient();
  await supabase.from('patrocinios').update({ status: 'cancelado' }).eq('id', id);
  revalidatePath('/admin/patrocinios');
}

const TIPOS_LABEL: Record<string, string> = {
  destaque_premium: '⭐ Destaque Premium',
  banner_hero: '🎯 Banner Hero',
  banner_categoria: '📂 Banner Categoria',
  banner_sidebar: '📐 Banner Lateral',
  pin_cidade: '📍 Pin Cidade',
  boost_7d: '🚀 Boost 7 dias',
};

export default async function AdminPatrocinios() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  await exigirAdminPagina('admin', '/admin/patrocinios');

  const { data: patrocinios } = await supabase
    .from('patrocinios')
    .select('id, tipo, status, valor_pago, data_inicio, data_fim, banner_titulo, impressoes, cliques, prestadores(nome_exibicao, slug)')
    .order('created_at', { ascending: false });

  return (
    <>
      <h1 className="flex items-center gap-2 text-2xl font-bold text-brand-500">
        <Sparkles className="h-6 w-6 text-fuchsia-500" /> Patrocínios
      </h1>
      <p className="mt-1 text-sm text-gray-600">Gerencie contratos de banners e destaques pagos.</p>

      <div className="mt-6 space-y-3">
        {(patrocinios ?? []).length === 0 ? (
          <p className="rounded-xl bg-white p-8 text-center text-gray-500 shadow-sm">
            Nenhum patrocínio cadastrado ainda.
          </p>
        ) : (
          (patrocinios ?? []).map((p) => {
            const pres = p.prestadores as PrestadorJoinResumo | null;
            const ctr = p.impressoes > 0 ? ((p.cliques / p.impressoes) * 100).toFixed(2) : '0';
            return (
              <div key={p.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-gray-900">{p.banner_titulo ?? pres?.nome_exibicao}</h3>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        p.status === 'ativo' ? 'bg-green-100 text-green-700' :
                        p.status === 'pendente_pagamento' ? 'bg-yellow-100 text-yellow-700' :
                        p.status === 'pausado' ? 'bg-blue-100 text-blue-700' :
                        'bg-gray-100 text-gray-700'
                      }`}>{p.status}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {TIPOS_LABEL[p.tipo] ?? p.tipo} · {pres?.nome_exibicao}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {new Date(p.data_inicio).toLocaleDateString('pt-BR')} → {new Date(p.data_fim).toLocaleDateString('pt-BR')} · R$ {Number(p.valor_pago).toFixed(2)}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-brand-500">
                      {p.impressoes} impressões · {p.cliques} cliques · CTR {ctr}%
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {p.status === 'pendente_pagamento' && (
                      <form action={aprovarPatrocinio.bind(null, p.id)}>
                        <button className="flex items-center gap-1 rounded-lg bg-green-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-600">
                          <Check className="h-3.5 w-3.5" /> Ativar
                        </button>
                      </form>
                    )}
                    {p.status === 'ativo' && (
                      <form action={pausarPatrocinio.bind(null, p.id)}>
                        <button className="flex items-center gap-1 rounded-lg bg-blue-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-600">
                          <Pause className="h-3.5 w-3.5" /> Pausar
                        </button>
                      </form>
                    )}
                    {p.status === 'pausado' && (
                      <form action={aprovarPatrocinio.bind(null, p.id)}>
                        <button className="flex items-center gap-1 rounded-lg bg-green-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-600">
                          <Check className="h-3.5 w-3.5" /> Retomar
                        </button>
                      </form>
                    )}
                    {['ativo', 'pausado', 'pendente_pagamento'].includes(p.status) && (
                      <form action={cancelarPatrocinio.bind(null, p.id)}>
                        <button className="flex items-center gap-1 rounded-lg bg-red-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-600">
                          <X className="h-3.5 w-3.5" /> Cancelar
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
