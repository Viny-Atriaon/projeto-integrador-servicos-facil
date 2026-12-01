'use client';

import { Bell, MessageCircle, FileText, Star, Sparkles, AlertCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';

interface Notif {
  id: string;
  tipo: string;
  titulo: string;
  mensagem: string | null;
  link: string | null;
  lida: boolean;
  created_at: string;
}

const ICONS: Record<string, any> = {
  nova_mensagem: MessageCircle,
  novo_lead: FileText,
  nova_avaliacao: Star,
  patrocinio_ativo: Sparkles,
  patrocinio_expirando: AlertCircle,
  anuncio_aprovado: Sparkles,
  anuncio_bloqueado: AlertCircle,
};

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState<Notif[]>([]);

  useEffect(() => {
    const supabase = createClient();

    // Fetch inicial
    supabase
      .from('notificacoes')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data }) => setNotifs(data ?? []));

    // Realtime subscription
    const channel = supabase
      .channel('notifs')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notificacoes' },
        (payload) => {
          setNotifs((curr) => [payload.new as Notif, ...curr].slice(0, 20));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const unread = notifs.filter((n) => !n.lida).length;

  async function marcarTodasLidas() {
    const supabase = createClient();
    await supabase.from('notificacoes').update({ lida: true }).eq('lida', false);
    setNotifs((c) => c.map((n) => ({ ...n, lida: true })));
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative rounded-full p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
        aria-label="Notificações"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-gray-200">
            <div className="flex items-center justify-between border-b border-gray-100 p-3">
              <p className="text-sm font-bold text-gray-900">Notificações</p>
              {unread > 0 && (
                <button onClick={marcarTodasLidas} className="text-[10px] font-semibold text-accent-500 hover:text-accent-600">
                  Marcar todas como lidas
                </button>
              )}
            </div>

            <div className="max-h-96 overflow-y-auto">
              {notifs.length === 0 ? (
                <p className="p-6 text-center text-xs text-gray-400">Sem notificações</p>
              ) : (
                notifs.map((n) => {
                  const Icon = ICONS[n.tipo] ?? Bell;
                  return (
                    <Link
                      key={n.id}
                      href={n.link ?? '#'}
                      onClick={() => setOpen(false)}
                      className={`flex items-start gap-3 border-b border-gray-50 p-3 transition hover:bg-gray-50 ${
                        !n.lida ? 'bg-blue-50/40' : ''
                      }`}
                    >
                      <Icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent-500" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-gray-900">{n.titulo}</p>
                        {n.mensagem && <p className="mt-0.5 line-clamp-2 text-xs text-gray-600">{n.mensagem}</p>}
                        <time className="mt-1 block text-[10px] text-gray-400">
                          {new Date(n.created_at).toLocaleString('pt-BR')}
                        </time>
                      </div>
                      {!n.lida && (
                        <span className="mt-1 h-2 w-2 flex-shrink-0 rounded-full bg-accent-500" />
                      )}
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
