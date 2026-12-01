'use client';

import { useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Send, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

interface Msg {
  id: string;
  texto: string;
  remetente_id: string;
  created_at: string;
}

export function ChatBox({
  conversaId,
  userId,
  mensagensIniciais,
  outroNome,
}: {
  conversaId: string;
  userId: string;
  mensagensIniciais: Msg[];
  outroNome: string;
}) {
  const [msgs, setMsgs] = useState<Msg[]>(mensagensIniciais);
  const [texto, setTexto] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs.length]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`conv:${conversaId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'mensagens', filter: `conversa_id=eq.${conversaId}` },
        (payload) => {
          setMsgs((curr) => [...curr, payload.new as Msg]);
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [conversaId]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim()) return;
    setSending(true);
    const supabase = createClient();
    await supabase.from('mensagens').insert({
      conversa_id: conversaId,
      remetente_id: userId,
      texto: texto.trim(),
    });
    setTexto('');
    setSending(false);
  }

  return (
    <div className="flex h-[calc(100vh-180px)] flex-col rounded-2xl bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b border-gray-100 p-4">
        <Link href="/chat" className="rounded-full p-1.5 hover:bg-gray-100">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-500 text-sm font-bold text-white">
          {outroNome.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <p className="font-bold text-gray-900">{outroNome}</p>
          <p className="text-[10px] text-gray-500">Mensagens privadas</p>
        </div>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {msgs.length === 0 ? (
          <p className="text-center text-xs text-gray-400">Nenhuma mensagem ainda. Diga oi!</p>
        ) : (
          msgs.map((m) => {
            const mine = m.remetente_id === userId;
            return (
              <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-2xl px-3 py-2 ${
                  mine ? 'bg-accent-500 text-white' : 'bg-gray-100 text-gray-900'
                }`}>
                  <p className="whitespace-pre-line text-sm">{m.texto}</p>
                  <time className={`mt-0.5 block text-[10px] ${mine ? 'text-white/80' : 'text-gray-500'}`}>
                    {new Date(m.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </time>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={enviar} className="flex gap-2 border-t border-gray-100 p-3">
        <input
          type="text"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={2000}
          placeholder="Digite sua mensagem..."
          className="input flex-1"
        />
        <button
          type="submit"
          disabled={sending || !texto.trim()}
          className="flex items-center gap-1 rounded-lg bg-accent-500 px-4 py-2 text-sm font-bold text-white hover:bg-accent-600 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
