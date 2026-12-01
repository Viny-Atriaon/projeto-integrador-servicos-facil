import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import { MapPin, Clock, AlertCircle, DollarSign } from 'lucide-react';
import { CotarForm } from './CotarForm';
import type { CategoriaJoin, CotacaoComPrestador } from '@/types/domain';

export const dynamic = 'force-dynamic';

export default async function JobPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: job } = await supabase
    .from('jobs')
    .select(`
      *,
      categorias(nome, emoji, slug),
      cliente:profiles!jobs_cliente_id_fkey(nome)
    `)
    .eq('id', params.id)
    .single();

  if (!job) return notFound();

  const cat = job.categorias as CategoriaJoin | null;
  const sou_cliente = user?.id === job.cliente_id;

  // Cotações: cliente vê todas; prestador vê só a dele
  let cotacoes: CotacaoComPrestador[] = [];
  if (sou_cliente) {
    const { data } = await supabase
      .from('cotacoes')
      .select(`
        *,
        prestadores(id, slug, nome_exibicao, logo_url, verificacao_status)
      `)
      .eq('job_id', params.id)
      .order('valor', { ascending: true });
    cotacoes = (data ?? []) as unknown as CotacaoComPrestador[];
  }

  // Prestador do user, se houver
  let prestadorUser = null;
  if (user && !sou_cliente) {
    const { data } = await supabase
      .from('prestadores')
      .select('id, nome_exibicao')
      .eq('user_id', user.id)
      .eq('categoria_id', job.categoria_id)
      .is('deleted_at', null)
      .maybeSingle();
    prestadorUser = data;
  }

  return (
    <div className="container max-w-4xl py-8">
      <article className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-full bg-gray-100 px-2 py-0.5 font-semibold text-gray-700">
            {cat?.emoji} {cat?.nome}
          </span>
          {job.urgencia === 'urgente' && (
            <span className="flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 font-bold uppercase text-red-700">
              <AlertCircle className="h-3 w-3" /> Urgente
            </span>
          )}
        </div>

        <h1 className="mt-3 text-2xl font-bold text-gray-900 sm:text-3xl">{job.titulo}</h1>

        <div className="mt-3 flex flex-wrap gap-3 text-xs text-gray-600">
          <span className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" /> {job.cidade}/{job.estado}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" /> Prazo {job.prazo_dias} dias
          </span>
          {job.orcamento_min && job.orcamento_max && (
            <span className="flex items-center gap-1 font-semibold text-green-700">
              <DollarSign className="h-3.5 w-3.5" /> R$ {job.orcamento_min} - R$ {job.orcamento_max}
            </span>
          )}
        </div>

        <div className="mt-6 whitespace-pre-line border-t border-gray-100 pt-5 text-base leading-relaxed text-gray-700">
          {job.descricao}
        </div>

        <p className="mt-4 text-xs text-gray-400">
          Publicado em {new Date(job.created_at).toLocaleDateString('pt-BR')} · {job.cotacoes_count} cotações recebidas
        </p>
      </article>

      {/* Form de cotação para prestadores */}
      {!sou_cliente && prestadorUser && (
        <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-gray-900">Enviar minha cotação</h2>
          <CotarForm jobId={job.id} prestadorId={prestadorUser.id} />
        </div>
      )}

      {/* Lista de cotações (só cliente vê) */}
      {sou_cliente && (
        <div className="mt-6">
          <h2 className="mb-4 text-lg font-bold text-gray-900">
            Cotações recebidas ({cotacoes.length})
          </h2>
          {cotacoes.length === 0 ? (
            <p className="rounded-xl bg-white p-8 text-center text-gray-500 shadow-sm">
              Aguardando cotações...
            </p>
          ) : (
            <div className="space-y-3">
              {cotacoes.map((c) => {
                const p = c.prestadores;
                if (!p) return null;
                return (
                  <div key={c.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                    <div className="flex items-start gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500 text-base font-bold text-white">
                        {p.nome_exibicao.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-gray-900">{p.nome_exibicao}</p>
                          {p.verificacao_status === 'aprovada' && (
                            <span className="text-blue-500">✓</span>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-gray-700">{c.mensagem}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-extrabold text-green-700">R$ {c.valor}</p>
                        <p className="text-xs text-gray-500">em {c.prazo_dias} dias</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
