import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { MessageSquare } from 'lucide-react';
import type { ConversaListItem } from '@/types/domain';

export const dynamic = 'force-dynamic';

export default async function ChatListaPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: conversas } = await supabase
    .from('conversas')
    .select(`
      id, ultima_mensagem, ultima_mensagem_em, cliente_unread, prestador_unread,
      cliente_id, prestador_id,
      cliente:profiles!conversas_cliente_id_fkey(nome, avatar_url),
      prestadores(nome_exibicao, logo_url, user_id)
    `)
    .order('ultima_mensagem_em', { ascending: false })
    .limit(50);

  return (
    <>
      <h1 className="flex items-center gap-2 text-2xl font-bold text-brand-500">
        <MessageSquare className="h-6 w-6" /> Conversas
      </h1>

      <div className="mt-6 space-y-2">
        {(conversas ?? []).length === 0 ? (
          <p className="rounded-xl bg-white p-12 text-center text-gray-500 shadow-sm">
            Nenhuma conversa ainda.
          </p>
        ) : (
          ((conversas ?? []) as unknown as ConversaListItem[]).map((c) => {
            const sou_cliente = c.cliente_id === user.id;
            const unread = sou_cliente ? c.cliente_unread : c.prestador_unread;
            const nome = sou_cliente ? c.prestadores?.nome_exibicao : c.cliente?.nome;
            return (
              <Link
                key={c.id}
                href={`/chat/${c.id}`}
                className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 transition hover:border-accent-400 hover:bg-accent-50"
              >
                <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-brand-500 text-base font-bold text-white">
                  {nome?.slice(0, 2).toUpperCase() ?? '??'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="truncate font-bold text-gray-900">{nome}</p>
                    <time className="text-[10px] text-gray-400">
                      {new Date(c.ultima_mensagem_em).toLocaleDateString('pt-BR')}
                    </time>
                  </div>
                  <p className="mt-0.5 truncate text-sm text-gray-600">{c.ultima_mensagem ?? '...'}</p>
                </div>
                {unread > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent-500 px-1.5 text-[10px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </Link>
            );
          })
        )}
      </div>
    </>
  );
}
