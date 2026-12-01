import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { CalendarDays, ClipboardList, MessageCircle, Phone, Wallet, Mail, MapPin } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getDireitos } from '@/lib/entitlements/direitos';
import { temDireito } from '@/lib/entitlements/catalogo';
import { linhaDoTempo, resumoCliente, waDoCliente } from '@/lib/gestao/cliente';
import { primeiroNome } from '@/lib/whatsapp/mensagens';
import { BotaoWhatsApp } from '@/components/whatsapp/BotaoWhatsApp';

export const dynamic = 'force-dynamic';

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBr = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso.length === 10 ? `${iso}T12:00:00-03:00` : iso));
const ICONE = { orcamento: ClipboardList, servico: CalendarDays, lancamento: Wallet, conversa: MessageCircle };

/**
 * Ficha do cliente (F20): tudo do relacionamento num lugar só. Leitura pela sessão (RLS): cliente de
 * outro prestador simplesmente não existe aqui (404).
 */
export default async function FichaClientePage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/clientes/${id}`);
  if (!temDireito(await getDireitos(user.id), 'crm.ativo')) {
    return (
      <p className="rounded-xl bg-white p-6 text-sm text-gray-600 shadow-sm">
        A ficha do cliente faz parte dos pacotes com gestão. <Link href="/planos" className="font-semibold text-brand-500">Ver pacotes</Link>
      </p>
    );
  }

  const { data: cliente } = await supabase.from('clientes_crm').select('id, nome, email, telefone, endereco, cidade, estado, observacoes, created_at').eq('id', id).eq('prestador_id', user.id).maybeSingle();
  if (!cliente) notFound();

  const wa = waDoCliente(cliente.telefone);
  const [orcs, ordens, lancs, conversas, anuncio, perfil] = await Promise.all([
    supabase.from('orcamentos').select('id, numero, status, created_at, share_token').eq('prestador_id', user.id).eq('cliente_id', id).order('created_at', { ascending: false }).limit(100),
    supabase.from('ordens_servico').select('id, titulo, status, inicio_em, concluida_em, created_at, valor').eq('prestador_id', user.id).eq('cliente_id', id).order('created_at', { ascending: false }).limit(100),
    supabase.from('lancamentos').select('tipo, status, descricao, valor, vencimento, pago_em, created_at').eq('prestador_id', user.id).eq('cliente_id', id).order('created_at', { ascending: false }).limit(200),
    wa ? supabase.from('whatsapp_conversas').select('id, ultima_mensagem, ultima_mensagem_em').eq('prestador_id', user.id).eq('contato_wa', wa).limit(5) : Promise.resolve({ data: [] as { id: string; ultima_mensagem: string | null; ultima_mensagem_em: string | null }[] }),
    supabase.from('prestadores').select('slug').eq('user_id', user.id).is('deleted_at', null).order('created_at').limit(1).maybeSingle(),
    supabase.from('profiles').select('nome, empresa_nome').eq('id', user.id).maybeSingle(),
  ]);

  const tempo = linhaDoTempo(orcs.data ?? [], ordens.data ?? [], lancs.data ?? [], conversas.data ?? []);
  const r = resumoCliente(ordens.data ?? [], lancs.data ?? []);
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');
  const linkSite = anuncio.data?.slug && base ? `${base}/${anuncio.data.slug}` : undefined;
  const valores = {
    cliente: cliente.nome,
    primeiro_nome: primeiroNome(cliente.nome),
    prestador: perfil.data?.empresa_nome || perfil.data?.nome || undefined,
    servico: r.ultimoServico?.titulo,
    link_site: linkSite,
  };

  return (
    <>
      <Link href="/orcamentos-crm" className="text-sm text-brand-500 hover:underline">← Clientes</Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{cliente.nome}</h1>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
            {cliente.telefone && <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {cliente.telefone}</span>}
            {cliente.email && <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {cliente.email}</span>}
            {(cliente.endereco || cliente.cidade) && (
              <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {[cliente.endereco, cliente.cidade && `${cliente.cidade}${cliente.estado ? `/${cliente.estado}` : ''}`].filter(Boolean).join(' · ')}</span>
            )}
          </p>
          <p className="mt-1 text-xs text-gray-400">Cliente desde {dataBr(cliente.created_at)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <BotaoWhatsApp telefone={cliente.telefone} valores={valores} situacao={r.servicosConcluidos > 0 ? 'pos_venda' : 'primeiro_contato'} rotulo="WhatsApp" />
          <Link href="/agenda" className="btn-outline text-sm">Agendar serviço</Link>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-xl bg-white p-4 shadow-sm"><p className="text-[11px] font-bold uppercase text-gray-500">Já pagou</p><p className="mt-1 text-xl font-extrabold text-green-700">{brl(r.recebido)}</p></div>
        <div className="rounded-xl bg-white p-4 shadow-sm"><p className="text-[11px] font-bold uppercase text-gray-500">A receber</p><p className="mt-1 text-xl font-extrabold text-gray-900">{brl(r.aReceber)}</p></div>
        <div className="rounded-xl bg-white p-4 shadow-sm"><p className="text-[11px] font-bold uppercase text-gray-500">Serviços feitos</p><p className="mt-1 text-xl font-extrabold text-gray-900">{r.servicosConcluidos}</p></div>
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-gray-500">Próximo serviço</p>
          <p className="mt-1 text-sm font-bold text-gray-900">{r.proximoServico?.inicio_em ? `${dataBr(r.proximoServico.inicio_em)} · ${r.proximoServico.titulo}` : 'Nada marcado'}</p>
        </div>
      </div>

      {r.ultimoServico && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 p-4">
          <p className="text-sm text-green-900">
            Último serviço: <strong>{r.ultimoServico.titulo}</strong>
            {r.ultimoServico.concluida_em && ` em ${dataBr(r.ultimoServico.concluida_em)}`}. Que tal pedir uma avaliação? Ajuda a trazer clientes novos.
          </p>
          <BotaoWhatsApp telefone={cliente.telefone} valores={valores} situacao="pos_venda" rotulo="Pedir avaliação" />
        </div>
      )}

      {cliente.observacoes && <p className="mt-4 whitespace-pre-line rounded-xl bg-white p-4 text-sm text-gray-700 shadow-sm">{cliente.observacoes}</p>}

      <section className="mt-5 rounded-xl bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold text-gray-900">Histórico</h2>
        {tempo.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">Nada ainda. Orçamentos, serviços, pagamentos e conversas deste cliente aparecem aqui.</p>
        ) : (
          <ol className="mt-3 space-y-3 border-l-2 border-gray-100 pl-4">
            {tempo.map((i, n) => {
              const Icone = ICONE[i.tipo];
              const conteudo = (
                <>
                  <span className="text-xs text-gray-400">{dataBr(i.quando)}</span>
                  <span className="block text-sm font-semibold text-gray-900">{i.titulo}</span>
                  <span className="block text-xs text-gray-500">
                    {i.detalhe}
                    {i.valor ? ` · ${brl(i.valor)}` : ''}
                  </span>
                </>
              );
              return (
                <li key={n} className="relative">
                  <Icone className="absolute -left-[27px] top-1 h-4 w-4 rounded-full bg-white text-gray-400" />
                  {i.href ? <Link href={i.href} className="block hover:opacity-80">{conteudo}</Link> : conteudo}
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </>
  );
}
