import { createClient } from '@/lib/supabase/server';
import { redirect, notFound } from 'next/navigation';
import { ChatBox } from './ChatBox';

export const dynamic = 'force-dynamic';

export default async function ChatPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: conv } = await supabase
    .from('conversas')
    .select(`
      *,
      cliente:profiles!conversas_cliente_id_fkey(nome),
      prestadores(nome_exibicao, slug)
    `)
    .eq('id', params.id)
    .single();

  if (!conv) return notFound();

  // Últimas 100 mensagens (evita payload gigante em conversas longas)
  const { data: mensagensDesc } = await supabase
    .from('mensagens')
    .select('id, texto, remetente_id, created_at')
    .eq('conversa_id', params.id)
    .order('created_at', { ascending: false })
    .limit(100);
  const mensagens = (mensagensDesc ?? []).slice().reverse();

  // Marca como lidas
  const isCliente = conv.cliente_id === user.id;
  if (isCliente && conv.cliente_unread > 0) {
    await supabase.from('conversas').update({ cliente_unread: 0 }).eq('id', params.id);
  } else if (!isCliente && conv.prestador_unread > 0) {
    await supabase.from('conversas').update({ prestador_unread: 0 }).eq('id', params.id);
  }

  const prestadorJoin = conv.prestadores as { nome_exibicao: string; slug: string } | null;
  const clienteJoin = conv.cliente as { nome: string } | null;
  const outroNome = isCliente ? prestadorJoin?.nome_exibicao : clienteJoin?.nome;

  return (
    <ChatBox
      conversaId={params.id}
      userId={user.id}
      mensagensIniciais={mensagens}
      outroNome={outroNome ?? 'Conversa'}
    />
  );
}
