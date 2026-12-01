import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { MessageSquare, AlertCircle, Clock, Inbox } from 'lucide-react';
import { BotaoWhatsApp } from '@/components/whatsapp/BotaoWhatsApp';
import { primeiroNome } from '@/lib/whatsapp/mensagens';

export const dynamic = 'force-dynamic';

const URGENCIA_LABEL = {
  urgente: { label: 'Urgente', badgeClass: 'bg-red-100 text-red-700' },
  esta_semana: { label: 'Esta semana', badgeClass: 'bg-amber-100 text-amber-700' },
  flexivel: { label: 'Flexível', badgeClass: 'bg-green-100 text-green-700' },
} as const;

export default async function LeadsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: leads } = await supabase
    .from('leads')
    .select('id, nome, telefone, email, descricao, urgencia, orcamento_estimado, status, created_at, prestadores!inner(nome_exibicao)')
    .eq('prestadores.user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50);

  return (
    <>
      <h1 className="flex items-center gap-2 text-2xl font-bold text-brand-500">
        <Inbox className="h-6 w-6" /> Solicitações de orçamento
      </h1>
      <p className="mt-1 text-sm text-gray-600">Leads enviados pelos clientes interessados nos seus serviços.</p>

      {(leads ?? []).length === 0 ? (
        <div className="mt-8 rounded-xl bg-white p-12 text-center shadow-sm">
          <MessageSquare className="mx-auto h-10 w-10 text-gray-300" />
          <p className="mt-3 text-gray-500">Nenhuma solicitação ainda. Bora divulgar seu anúncio!</p>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {(leads ?? []).map((l) => {
            const urg = l.urgencia ? URGENCIA_LABEL[l.urgencia as keyof typeof URGENCIA_LABEL] : null;
            return (
              <div key={l.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-gray-900">{l.nome}</h3>
                      {urg && (
                        <span className={`inline-flex items-center gap-1 rounded-full ${urg.badgeClass} px-2 py-0.5 text-[10px] font-bold uppercase`}>
                          {l.urgencia === 'urgente' ? <AlertCircle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                          {urg.label}
                        </span>
                      )}
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        l.status === 'novo' ? 'bg-blue-100 text-blue-700' :
                        l.status === 'respondido' ? 'bg-green-100 text-green-700' :
                        'bg-gray-100 text-gray-700'
                      }`}>{l.status}</span>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">
                      📱 {formatPhone(l.telefone)}{l.email && ` · ✉️ ${l.email}`}
                      {l.orcamento_estimado && ` · 💰 ${l.orcamento_estimado}`}
                    </p>
                    <p className="mt-2 whitespace-pre-line text-sm text-gray-700">{l.descricao}</p>
                    <p className="mt-2 text-xs text-gray-400">
                      {new Date(l.created_at).toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <BotaoWhatsApp
                    rotulo="Responder"
                    situacao="primeiro_contato"
                    telefone={l.telefone}
                    valores={{
                      cliente: l.nome,
                      primeiro_nome: primeiroNome(l.nome),
                      servico: l.descricao.length > 60 ? `${l.descricao.slice(0, 57)}…` : l.descricao,
                      prestador: (l.prestadores as { nome_exibicao?: string } | null)?.nome_exibicao,
                      valor: l.orcamento_estimado ?? undefined,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

function formatPhone(d: string) {
  if (d.length === 11) return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`;
  return d;
}
