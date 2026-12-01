import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import { Clock, AlertCircle, MapPin, MessageSquare, DollarSign } from 'lucide-react';
import type { CategoriaJoin } from '@/types/domain';

export const dynamic = 'force-dynamic';

export default async function JobsPage() {
  const supabase = await createClient();
  const { data: jobs } = await supabase
    .from('jobs')
    .select('id, titulo, descricao, orcamento_min, orcamento_max, cidade, estado, urgencia, cotacoes_count, created_at, categorias(nome, emoji)')
    .eq('status', 'aberto')
    .order('created_at', { ascending: false })
    .limit(50);

  return (
    <div className="container py-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-500">Pedidos abertos</h1>
          <p className="mt-1 text-sm text-gray-600">
            Clientes buscando profissionais — envie sua cotação!
          </p>
        </div>
        <Link href="/jobs/novo" className="btn-accent text-sm">
          📝 Postar um pedido
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {(jobs ?? []).length === 0 ? (
          <p className="col-span-2 rounded-xl bg-white p-12 text-center text-gray-500 shadow-sm">
            Nenhum pedido aberto no momento.
          </p>
        ) : (
          (jobs ?? []).map((j) => {
            const cat = j.categorias as CategoriaJoin | null;
            const urg = j.urgencia === 'urgente' ? { badgeClass: 'bg-red-100 text-red-700', icon: AlertCircle, label: 'Urgente' }
                      : j.urgencia === 'esta_semana' ? { badgeClass: 'bg-amber-100 text-amber-700', icon: Clock, label: 'Esta semana' }
                      : { badgeClass: 'bg-green-100 text-green-700', icon: Clock, label: 'Flexível' };
            return (
              <Link
                key={j.id}
                href={`/jobs/${j.id}`}
                className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-gray-900">{j.titulo}</h3>
                  <span className={`flex flex-shrink-0 items-center gap-1 rounded-full ${urg.badgeClass} px-2 py-0.5 text-[10px] font-bold uppercase`}>
                    <urg.icon className="h-3 w-3" /> {urg.label}
                  </span>
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  {cat?.emoji} {cat?.nome}
                </p>
                <p className="mt-2 line-clamp-3 text-sm text-gray-700">{j.descricao}</p>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-gray-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {j.cidade}/{j.estado}
                  </span>
                  {j.orcamento_min && j.orcamento_max && (
                    <span className="flex items-center gap-1 font-semibold text-green-700">
                      <DollarSign className="h-3 w-3" /> R$ {j.orcamento_min} - R$ {j.orcamento_max}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <MessageSquare className="h-3 w-3" /> {j.cotacoes_count} cotações
                  </span>
                </div>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
