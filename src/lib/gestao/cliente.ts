/**
 * Ficha do cliente (F20): junta orçamentos, serviços, lançamentos e conversas numa linha do tempo e
 * calcula o resumo do relacionamento. Função pura (a página busca pela sessão do dono — RLS).
 */
import { telefoneWhatsApp } from '@/lib/whatsapp/mensagens';

export interface ItemTempo {
  tipo: 'orcamento' | 'servico' | 'lancamento' | 'conversa';
  quando: string;
  titulo: string;
  detalhe?: string;
  valor?: number;
  href?: string;
}

interface Orc { id: string; numero: string; status: string; created_at: string; share_token?: string | null }
interface Os { id: string; titulo: string; status: string; inicio_em: string | null; concluida_em: string | null; created_at: string; valor: number | string }
interface Lanc { tipo: string; status: string; descricao: string; valor: number | string; vencimento: string; pago_em: string | null; created_at: string }
interface Conv { id: string; ultima_mensagem: string | null; ultima_mensagem_em: string | null }

const ROT_ORC: Record<string, string> = { rascunho: 'rascunho', enviado: 'enviado', em_negociacao: 'em negociação', fechado: 'fechado', cancelado: 'cancelado' };
const ROT_OS: Record<string, string> = { agendada: 'agendado', em_andamento: 'em andamento', concluida: 'concluído', cancelada: 'cancelado' };

export function linhaDoTempo(orcs: Orc[], ordens: Os[], lancs: Lanc[], conversas: Conv[]): ItemTempo[] {
  const itens: ItemTempo[] = [
    ...orcs.map((o) => ({ tipo: 'orcamento' as const, quando: o.created_at, titulo: `Orçamento ${o.numero}`, detalhe: ROT_ORC[o.status] ?? o.status, href: o.share_token ? `/proposta/${o.share_token}` : undefined })),
    ...ordens.map((o) => ({ tipo: 'servico' as const, quando: o.concluida_em ?? o.inicio_em ?? o.created_at, titulo: o.titulo, detalhe: ROT_OS[o.status] ?? o.status, valor: Number(o.valor) || undefined, href: '/agenda' })),
    ...lancs
      .filter((l) => l.status !== 'cancelado')
      .map((l) => ({
        tipo: 'lancamento' as const,
        quando: l.pago_em ?? l.vencimento ?? l.created_at,
        titulo: l.descricao,
        detalhe: l.tipo === 'receita' ? (l.status === 'pago' ? 'recebido' : 'a receber') : l.status === 'pago' ? 'despesa paga' : 'despesa a pagar',
        valor: Number(l.valor),
        href: '/financeiro',
      })),
    ...conversas.filter((c) => c.ultima_mensagem_em).map((c) => ({ tipo: 'conversa' as const, quando: c.ultima_mensagem_em!, titulo: 'Conversa no WhatsApp', detalhe: c.ultima_mensagem ?? undefined, href: '/whatsapp/conversas' })),
  ];
  return itens.sort((a, b) => b.quando.localeCompare(a.quando));
}

export function resumoCliente(ordens: Os[], lancs: Lanc[]) {
  let recebido = 0;
  let aReceber = 0;
  for (const l of lancs) {
    if (l.tipo !== 'receita' || l.status === 'cancelado') continue;
    const c = Math.round(Number(l.valor) * 100);
    if (l.status === 'pago') recebido += c;
    else aReceber += c;
  }
  const concluidos = ordens.filter((o) => o.status === 'concluida').sort((a, b) => (b.concluida_em ?? '').localeCompare(a.concluida_em ?? ''));
  const proximo = ordens
    .filter((o) => (o.status === 'agendada' || o.status === 'em_andamento') && o.inicio_em)
    .sort((a, b) => (a.inicio_em ?? '').localeCompare(b.inicio_em ?? ''))[0];
  return {
    recebido: recebido / 100,
    aReceber: aReceber / 100,
    servicosConcluidos: concluidos.length,
    ultimoServico: concluidos[0] ?? null,
    proximoServico: proximo ?? null,
  };
}

/** Número do cliente no formato das conversas (`contato_wa`), para achar as conversas dele. */
export function waDoCliente(telefone?: string | null): string | null {
  return telefoneWhatsApp(telefone);
}
