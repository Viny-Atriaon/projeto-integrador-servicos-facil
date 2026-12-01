'use client';

/**
 * Financeiro (F19): indicadores do mês, lançamentos (receitas e despesas), dar baixa, cancelar (nunca
 * apagar), cobrar pelo WhatsApp e exportar CSV.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, ChevronLeft, ChevronRight, Download, Loader2, Plus } from 'lucide-react';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';
import { CATEGORIAS_DESPESA, FORMAS, paraCsv, ROTULO_FORMA, type resumir } from '@/lib/gestao/financeiro';
import { primeiroNome } from '@/lib/whatsapp/mensagens';
import { BotaoWhatsApp } from '@/components/whatsapp/BotaoWhatsApp';

interface Lancamento {
  id: string;
  tipo: 'receita' | 'despesa';
  status: 'pendente' | 'pago' | 'cancelado';
  descricao: string;
  categoria: string | null;
  valor: number;
  vencimento: string;
  pago_em: string | null;
  forma: string | null;
  cliente_nome: string | null;
}
type Resumo = ReturnType<typeof resumir>;
type Filtro = 'tudo' | 'receitas' | 'despesas' | 'pendentes';

const brl = (v: number) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBr = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '—');
function mesAtual() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()).slice(0, 7);
}
function somarMes(mes: string, delta: number) {
  const [a, m] = mes.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(a, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
const NOME_MES = (mes: string) => new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${mes}-15T12:00:00Z`));

function Indicador({ rotulo, valor, destaque, dica }: { rotulo: string; valor: string; destaque?: 'verde' | 'vermelho' | 'ambar'; dica?: string }) {
  const cor = destaque === 'verde' ? 'text-green-700' : destaque === 'vermelho' ? 'text-red-600' : destaque === 'ambar' ? 'text-amber-700' : 'text-gray-900';
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm" title={dica}>
      <p className="text-[11px] font-bold uppercase text-gray-500">{rotulo}</p>
      <p className={`mt-1 text-xl font-extrabold tabular-nums ${cor}`}>{valor}</p>
    </div>
  );
}

export function FinanceiroClient({ prestador }: { prestador: string }) {
  const [mes, setMes] = useState(mesAtual);
  const [dados, setDados] = useState<{ lancamentos: Lancamento[]; resumo: Resumo; periodo: { hoje: string } } | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('tudo');
  const [novo, setNovo] = useState<null | { tipo: 'receita' | 'despesa'; descricao: string; categoria: string; valor: string; vencimento: string; pago: boolean; forma: string; cliente_nome: string }>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setErro(null);
    const r = await fetch(`/api/financeiro?mes=${mes}`);
    const j = await r.json().catch(() => ({}));
    if (r.ok) setDados(j);
    else setErro(mensagemDeErro(j, 'Não foi possível carregar.'));
  }, [mes]);
  useEffect(() => {
    setDados(null);
    carregar();
  }, [carregar]);

  const lista = useMemo(() => {
    const ls = (dados?.lancamentos ?? []).filter((l) => l.status !== 'cancelado' || filtro === 'tudo');
    if (filtro === 'receitas') return ls.filter((l) => l.tipo === 'receita');
    if (filtro === 'despesas') return ls.filter((l) => l.tipo === 'despesa');
    if (filtro === 'pendentes') return ls.filter((l) => l.status === 'pendente');
    return ls;
  }, [dados, filtro]);

  async function acao(l: Lancamento, corpo: Record<string, unknown>) {
    setOcupado(l.id);
    setErro(null);
    try {
      const r = await fetch(`/api/financeiro/${l.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      if (!r.ok) throw new Error(mensagemDeErro(await r.json().catch(() => ({})), 'Não foi possível atualizar.'));
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível atualizar.');
    } finally {
      setOcupado(null);
    }
  }

  async function criar() {
    if (!novo) return;
    setOcupado('novo');
    setErro(null);
    try {
      const r = await fetch('/api/financeiro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: novo.tipo,
          descricao: novo.descricao,
          categoria: novo.categoria,
          // "1.234,56" (pt-BR) ou "12.5": vírgula presente = ponto é milhar
          valor: Number(novo.valor.includes(',') ? novo.valor.replace(/\./g, '').replace(',', '.') : novo.valor),
          vencimento: novo.vencimento,
          pago: novo.pago,
          forma: novo.pago && novo.forma ? novo.forma : null,
          cliente_nome: novo.cliente_nome,
        }),
      });
      if (!r.ok) throw new Error(mensagemDeErro(await r.json().catch(() => ({})), 'Não foi possível lançar.'));
      setNovo(null);
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível lançar.');
    } finally {
      setOcupado(null);
    }
  }

  function exportar() {
    const csv = paraCsv(
      (dados?.lancamentos ?? []).map((l) => ({
        tipo: l.tipo === 'receita' ? 'Receita' : 'Despesa',
        situacao: l.status === 'pago' ? 'Pago' : l.status === 'pendente' ? 'Pendente' : 'Cancelado',
        descricao: l.descricao,
        categoria: l.categoria,
        cliente: l.cliente_nome,
        vencimento: l.vencimento,
        pago_em: l.pago_em,
        forma: l.forma ? ROTULO_FORMA[l.forma as keyof typeof ROTULO_FORMA] : '',
        valor: Number(l.valor),
      })),
      [
        { chave: 'tipo', titulo: 'Tipo' },
        { chave: 'situacao', titulo: 'Situação' },
        { chave: 'descricao', titulo: 'Descrição' },
        { chave: 'categoria', titulo: 'Categoria' },
        { chave: 'cliente', titulo: 'Cliente' },
        { chave: 'vencimento', titulo: 'Vencimento' },
        { chave: 'pago_em', titulo: 'Pago em' },
        { chave: 'forma', titulo: 'Forma' },
        { chave: 'valor', titulo: 'Valor' },
      ],
    );
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `financeiro-${mes}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const r = dados?.resumo;
  const hoje = dados?.periodo.hoje ?? '';

  return (
    <div className="mt-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-lg bg-white p-1 shadow-sm">
          <button type="button" onClick={() => setMes((m) => somarMes(m, -1))} className="rounded p-1.5 hover:bg-gray-100" aria-label="Mês anterior"><ChevronLeft className="h-4 w-4" /></button>
          <span className="min-w-[150px] text-center text-sm font-bold capitalize text-gray-900">{NOME_MES(mes)}</span>
          <button type="button" onClick={() => setMes((m) => somarMes(m, 1))} className="rounded p-1.5 hover:bg-gray-100" aria-label="Próximo mês"><ChevronRight className="h-4 w-4" /></button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportar} disabled={!dados} className="btn-outline inline-flex items-center gap-1.5 text-sm"><Download className="h-4 w-4" /> Exportar (Excel)</button>
          <button type="button" onClick={() => setNovo({ tipo: 'despesa', descricao: '', categoria: '', valor: '', vencimento: hoje || new Date().toISOString().slice(0, 10), pago: true, forma: 'pix', cliente_nome: '' })} className="btn-outline inline-flex items-center gap-1.5 text-sm">
            <ArrowDownCircle className="h-4 w-4 text-red-500" /> Despesa
          </button>
          <button type="button" onClick={() => setNovo({ tipo: 'receita', descricao: '', categoria: 'Serviços', valor: '', vencimento: hoje || new Date().toISOString().slice(0, 10), pago: false, forma: 'pix', cliente_nome: '' })} className="btn-primary inline-flex items-center gap-1.5 text-sm">
            <Plus className="h-4 w-4" /> Receita
          </button>
        </div>
      </div>

      {erro && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{erro}</p>}

      {r && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Indicador rotulo="Recebido no mês" valor={brl(r.recebido)} destaque="verde" />
          <Indicador rotulo="Despesas no mês" valor={brl(r.despesas)} destaque="vermelho" />
          <Indicador rotulo="Sobrou no mês" valor={brl(r.saldo)} destaque={r.saldo >= 0 ? 'verde' : 'vermelho'} />
          <Indicador rotulo="A receber" valor={brl(r.aReceber)} dica="Tudo que está pendente de receber, de qualquer mês" />
          <Indicador rotulo="Vencido" valor={brl(r.vencido)} destaque={r.vencido > 0 ? 'ambar' : undefined} dica="A receber com vencimento antes de hoje" />
          <Indicador rotulo="Ticket médio" valor={brl(r.ticketMedio)} dica="Média do que entrou por recebimento no mês" />
          <Indicador rotulo="Orçamentos fechados" valor={`${r.conversao}% de ${r.orcamentosEnviados}`} dica="Orçamentos do mês (sem rascunho) que foram fechados" />
          <Indicador rotulo="Serviços concluídos" valor={String(r.servicosConcluidos)} />
        </div>
      )}

      {novo && (
        <section className="rounded-xl bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
            {novo.tipo === 'receita' ? <ArrowUpCircle className="h-4 w-4 text-green-600" /> : <ArrowDownCircle className="h-4 w-4 text-red-500" />}
            {novo.tipo === 'receita' ? 'Nova receita' : 'Nova despesa'}
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block sm:col-span-2">
              <span className="text-xs font-bold uppercase text-gray-600">Descrição</span>
              <input className="input mt-1" maxLength={160} value={novo.descricao} onChange={(e) => setNovo({ ...novo, descricao: e.target.value })} placeholder={novo.tipo === 'receita' ? 'Ex.: Instalação na casa da Maria' : 'Ex.: Material da obra'} />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase text-gray-600">Valor (R$)</span>
              <input className="input mt-1" inputMode="decimal" value={novo.valor} onChange={(e) => setNovo({ ...novo, valor: e.target.value.replace(/[^\d,.]/g, '') })} placeholder="0,00" />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase text-gray-600">Categoria</span>
              <input className="input mt-1" list="categorias-fin" maxLength={40} value={novo.categoria} onChange={(e) => setNovo({ ...novo, categoria: e.target.value })} />
              <datalist id="categorias-fin">
                {(novo.tipo === 'despesa' ? CATEGORIAS_DESPESA : ['Serviços', 'Produtos', 'Outros']).map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
            {novo.tipo === 'receita' && (
              <label className="block">
                <span className="text-xs font-bold uppercase text-gray-600">Cliente</span>
                <input className="input mt-1" maxLength={120} value={novo.cliente_nome} onChange={(e) => setNovo({ ...novo, cliente_nome: e.target.value })} />
              </label>
            )}
            <label className="block">
              <span className="text-xs font-bold uppercase text-gray-600">Vencimento</span>
              <input className="input mt-1" type="date" value={novo.vencimento} onChange={(e) => setNovo({ ...novo, vencimento: e.target.value })} />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={novo.pago} onChange={(e) => setNovo({ ...novo, pago: e.target.checked })} />
              {novo.tipo === 'receita' ? 'Já recebi' : 'Já paguei'}
            </label>
            {novo.pago && (
              <select className="input w-auto text-sm" value={novo.forma} onChange={(e) => setNovo({ ...novo, forma: e.target.value })} aria-label="Forma de pagamento">
                {FORMAS.map((f) => (
                  <option key={f} value={f}>{ROTULO_FORMA[f]}</option>
                ))}
              </select>
            )}
          </div>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={criar} disabled={ocupado === 'novo' || novo.descricao.trim().length < 2 || !novo.valor} className="btn-primary inline-flex items-center gap-1.5 text-sm">
              {ocupado === 'novo' && <Loader2 className="h-4 w-4 animate-spin" />} Salvar
            </button>
            <button type="button" onClick={() => setNovo(null)} className="btn-outline text-sm">Cancelar</button>
          </div>
        </section>
      )}

      <section className="rounded-xl bg-white shadow-sm">
        <div role="tablist" aria-label="Filtro" className="flex flex-wrap gap-1 border-b border-gray-100 p-2">
          {(['tudo', 'receitas', 'despesas', 'pendentes'] as Filtro[]).map((f) => (
            <button key={f} role="tab" aria-selected={filtro === f} type="button" onClick={() => setFiltro(f)} className={`rounded-md px-3 py-1.5 text-sm font-semibold ${filtro === f ? 'bg-brand-500 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
              {f === 'tudo' ? 'Tudo' : f === 'receitas' ? 'Receitas' : f === 'despesas' ? 'Despesas' : 'Pendentes'}
            </button>
          ))}
        </div>
        {!dados ? (
          <p className="p-6 text-sm text-gray-500">Carregando…</p>
        ) : lista.length === 0 ? (
          <p className="p-6 text-center text-sm text-gray-500">Nada neste mês. Serviço concluído na Agenda já entra aqui como &quot;a receber&quot;.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {lista.map((l) => {
              const vencido = l.status === 'pendente' && l.vencimento < hoje;
              return (
                <li key={l.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${l.status === 'cancelado' ? 'opacity-50' : ''}`}>
                  {l.tipo === 'receita' ? <ArrowUpCircle className="h-5 w-5 shrink-0 text-green-600" /> : <ArrowDownCircle className="h-5 w-5 shrink-0 text-red-500" />}
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm font-semibold text-gray-900 ${l.status === 'cancelado' ? 'line-through' : ''}`}>{l.descricao}</p>
                    <p className="text-xs text-gray-500">
                      {[l.cliente_nome, l.categoria].filter(Boolean).join(' · ')}
                      {l.status === 'pago' ? ` · pago ${dataBr(l.pago_em)}${l.forma ? ` (${ROTULO_FORMA[l.forma as keyof typeof ROTULO_FORMA] ?? l.forma})` : ''}` : l.status === 'pendente' ? ` · vence ${dataBr(l.vencimento)}` : ' · cancelado'}
                      {vencido && <span className="ml-1 font-bold text-amber-700">· vencido</span>}
                    </p>
                  </div>
                  <span className={`text-sm font-bold tabular-nums ${l.tipo === 'receita' ? 'text-green-700' : 'text-red-600'}`}>
                    {l.tipo === 'despesa' ? '−' : ''}
                    {brl(l.valor)}
                  </span>
                  {l.status !== 'cancelado' && (
                    <div className="flex flex-wrap gap-1.5">
                      {l.status === 'pendente' && l.tipo === 'receita' && (
                        <BotaoWhatsApp
                          rotulo="Cobrar"
                          situacao="cobranca"
                          telefone={null}
                          valores={{ cliente: l.cliente_nome ?? undefined, primeiro_nome: primeiroNome(l.cliente_nome), servico: l.descricao, valor: brl(l.valor), prestador: prestador || undefined }}
                        />
                      )}
                      {l.status === 'pendente' ? (
                        <button type="button" disabled={ocupado === l.id} onClick={() => acao(l, { acao: 'pagar', forma: 'pix' })} className="rounded-lg bg-green-600 px-3 py-2 text-xs font-bold text-white hover:bg-green-700">
                          {l.tipo === 'receita' ? 'Recebi' : 'Paguei'}
                        </button>
                      ) : (
                        <button type="button" disabled={ocupado === l.id} onClick={() => acao(l, { acao: 'reabrir' })} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                          Desfazer baixa
                        </button>
                      )}
                      <button type="button" disabled={ocupado === l.id} onClick={() => window.confirm('Cancelar este lançamento? Ele fica no histórico como cancelado.') && acao(l, { acao: 'cancelar' })} className="rounded-lg px-3 py-2 text-xs text-red-600 hover:bg-red-50">
                        Cancelar
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
