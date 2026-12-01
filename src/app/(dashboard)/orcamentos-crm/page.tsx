import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { OrcamentoCRMClient } from './OrcamentoCRMClient';

export const metadata = { title: 'Orçamentos & CRM' };

export default async function OrcamentosCRMPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [
    { data: profile },
    { data: orcamentos },
    { data: clientes },
    { data: servicos },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('nome, email, telefone, cidade, estado, logo_proposta_url, empresa_nome, empresa_cnpj, empresa_endereco')
      .eq('id', user.id)
      .single(),
    supabase
      .from('orcamentos')
      .select('id, numero, status, cliente_nome, desconto_percent, created_at, share_token, cliente_telefone, orcamento_itens(preco_unitario, quantidade)')
      .eq('prestador_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('clientes_crm')
      .select('*')
      .eq('prestador_id', user.id)
      .order('nome'),
    supabase
      .from('servicos_catalogo')
      .select('*')
      .eq('prestador_id', user.id)
      .order('nome'),
  ]);

  // Calcula totais dos orçamentos
  const orcsComTotal = (orcamentos ?? []).map((o) => {
    const sub = (o.orcamento_itens ?? []).reduce(
      (s: number, it: { preco_unitario: number; quantidade: number }) =>
        s + it.preco_unitario * it.quantidade,
      0
    );
    return { ...o, total: sub * (1 - (o.desconto_percent ?? 0) / 100), orcamento_itens: undefined };
  });

  return (
    <OrcamentoCRMClient
      prestador={{ id: user.id, ...profile } as Parameters<typeof OrcamentoCRMClient>[0]['prestador']}
      orcamentosIniciais={orcsComTotal}
      clientesIniciais={clientes ?? []}
      servicosIniciais={servicos ?? []}
    />
  );
}
