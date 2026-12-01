'use client';

/**
 * Agenda e ordens de serviço (F18): serviços agrupados por dia, status com os próximos passos
 * permitidos, nova OS, lembrete ao cliente pelo WhatsApp (mensagem pronta de "Agendamento").
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Clock, Loader2, MapPin } from 'lucide-react';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';
import { agruparPorDia, COR_STATUS_OS, dataHoraLembrete, ROTULO_STATUS_OS, TRANSICOES, type StatusOS } from '@/lib/gestao/ordens';
import { primeiroNome } from '@/lib/whatsapp/mensagens';
import { BotaoWhatsApp } from '@/components/whatsapp/BotaoWhatsApp';

interface Ordem {
  id: string;
  orcamento_id: string | null;
  cliente_nome: string;
  cliente_telefone: string | null;
  titulo: string;
  descricao: string | null;
  endereco: string | null;
  status: StatusOS;
  inicio_em: string | null;
  fim_em: string | null;
  valor: number;
  lembrete_enviado_em: string | null;
}
interface Cliente {
  id: string;
  nome: string;
  telefone: string | null;
  endereco: string | null;
}

type Filtro = 'abertas' | 'todas' | 'concluidas';
function rotuloAcao(de: StatusOS, para: StatusOS) {
  if (para === 'concluida') return 'Concluir';
  if (para === 'cancelada') return 'Cancelar';
  if (para === 'em_andamento') return de === 'concluida' ? 'Reabrir' : 'Iniciar';
  return de === 'cancelada' ? 'Reabrir' : 'Voltar para agendada';
}
const VAZIO = { cliente_id: '', cliente_nome: '', cliente_telefone: '', titulo: '', endereco: '', data: '', hora: '', duracao: '60', valor: '' };

const brl = (v: number) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const hora = (iso: string | null) => (iso ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : null);

/** data (AAAA-MM-DD) + hora (HH:MM) digitadas em Brasília → ISO com fuso -03:00 */
function paraIso(data: string, h: string) {
  if (!data) return null;
  return `${data}T${h || '08:00'}:00-03:00`;
}

export function AgendaClient({ clientes, prestador, linkSite = '' }: { clientes: Cliente[]; prestador: string; linkSite?: string }) {
  const [ordens, setOrdens] = useState<Ordem[] | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('abertas');
  const [nova, setNova] = useState<typeof VAZIO | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const r = await fetch('/api/ordens');
    const j = await r.json().catch(() => ({}));
    if (r.ok) setOrdens(j.ordens ?? []);
    else setErro(mensagemDeErro(j, 'Não foi possível carregar a agenda.'));
  }, []);
  useEffect(() => {
    carregar();
  }, [carregar]);

  const visiveis = useMemo(() => {
    const lista = ordens ?? [];
    if (filtro === 'abertas') return lista.filter((o) => o.status === 'agendada' || o.status === 'em_andamento');
    if (filtro === 'concluidas') return lista.filter((o) => o.status === 'concluida');
    return lista;
  }, [ordens, filtro]);
  const dias = useMemo(() => agruparPorDia(visiveis), [visiveis]);

  async function mudar(o: Ordem, corpo: Record<string, unknown>) {
    setOcupado(o.id);
    setErro(null);
    try {
      const r = await fetch(`/api/ordens/${o.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(mensagemDeErro(j, 'Não foi possível atualizar.'));
      setOrdens((os) => os?.map((x) => (x.id === o.id ? { ...x, ...j.ordem } : x)) ?? os);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível atualizar.');
    } finally {
      setOcupado(null);
    }
  }

  async function criar() {
    if (!nova) return;
    setOcupado('nova');
    setErro(null);
    const inicio = paraIso(nova.data, nova.hora);
    const fim = inicio ? new Date(new Date(inicio).getTime() + Number(nova.duracao || 60) * 60_000).toISOString() : null;
    try {
      const r = await fetch('/api/ordens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cliente_id: nova.cliente_id || null,
          cliente_nome: nova.cliente_nome,
          cliente_telefone: nova.cliente_telefone,
          titulo: nova.titulo,
          endereco: nova.endereco,
          inicio_em: inicio,
          fim_em: fim,
          valor: nova.valor ? Number(nova.valor.replace(',', '.')) : 0,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(mensagemDeErro(j, 'Não foi possível criar.'));
      setNova(null);
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível criar.');
    } finally {
      setOcupado(null);
    }
  }

  return (
    <div className="mt-5 space-y-5">
      {erro && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{erro}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Filtro" className="flex gap-1 rounded-lg bg-white p-1 shadow-sm">
          {(['abertas', 'todas', 'concluidas'] as Filtro[]).map((f) => (
            <button key={f} role="tab" aria-selected={filtro === f} type="button" onClick={() => setFiltro(f)} className={`rounded-md px-3 py-1.5 text-sm font-semibold ${filtro === f ? 'bg-brand-500 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
              {f === 'abertas' ? 'A fazer' : f === 'todas' ? 'Todos' : 'Concluídos'}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setNova({ ...VAZIO })} className="btn-primary inline-flex items-center gap-1.5 text-sm">
          <CalendarPlus className="h-4 w-4" /> Novo serviço
        </button>
      </div>

      {nova && (
        <section className="rounded-xl bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-gray-900">Novo serviço</h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-bold uppercase text-gray-600">Cliente</span>
              <select
                className="input mt-1"
                value={nova.cliente_id}
                onChange={(e) => {
                  const c = clientes.find((x) => x.id === e.target.value);
                  setNova({ ...nova, cliente_id: e.target.value, cliente_nome: c?.nome ?? nova.cliente_nome, cliente_telefone: c?.telefone ?? nova.cliente_telefone, endereco: c?.endereco ?? nova.endereco });
                }}
              >
                <option value="">Cliente avulso (digitar)</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>{c.nome}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase text-gray-600">Nome do cliente</span>
              <input className="input mt-1" maxLength={120} value={nova.cliente_nome} onChange={(e) => setNova({ ...nova, cliente_nome: e.target.value })} />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase text-gray-600">Telefone / WhatsApp</span>
              <input className="input mt-1" inputMode="tel" maxLength={20} value={nova.cliente_telefone} onChange={(e) => setNova({ ...nova, cliente_telefone: e.target.value })} placeholder="(67) 99999-9999" />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase text-gray-600">Serviço</span>
              <input className="input mt-1" maxLength={160} value={nova.titulo} onChange={(e) => setNova({ ...nova, titulo: e.target.value })} placeholder="Ex.: Instalação de chuveiro" />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-bold uppercase text-gray-600">Endereço</span>
              <input className="input mt-1" maxLength={300} value={nova.endereco} onChange={(e) => setNova({ ...nova, endereco: e.target.value })} />
            </label>
            <div className="grid grid-cols-3 gap-2 sm:col-span-2">
              <label className="block">
                <span className="text-xs font-bold uppercase text-gray-600">Dia</span>
                <input className="input mt-1" type="date" value={nova.data} onChange={(e) => setNova({ ...nova, data: e.target.value })} />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase text-gray-600">Hora</span>
                <input className="input mt-1" type="time" value={nova.hora} onChange={(e) => setNova({ ...nova, hora: e.target.value })} />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase text-gray-600">Duração</span>
                <select className="input mt-1" value={nova.duracao} onChange={(e) => setNova({ ...nova, duracao: e.target.value })}>
                  {[30, 60, 90, 120, 180, 240, 480].map((m) => (
                    <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h`}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-bold uppercase text-gray-600">Valor (R$)</span>
              <input className="input mt-1" inputMode="decimal" value={nova.valor} onChange={(e) => setNova({ ...nova, valor: e.target.value.replace(/[^\d,.]/g, '') })} placeholder="0,00" />
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={criar} disabled={ocupado === 'nova' || nova.cliente_nome.trim().length < 2 || nova.titulo.trim().length < 2} className="btn-primary inline-flex items-center gap-1.5 text-sm">
              {ocupado === 'nova' && <Loader2 className="h-4 w-4 animate-spin" />} Salvar
            </button>
            <button type="button" onClick={() => setNova(null)} className="btn-outline text-sm">Cancelar</button>
          </div>
        </section>
      )}

      {ordens === null ? (
        <p className="text-sm text-gray-500">Carregando…</p>
      ) : dias.length === 0 ? (
        <p className="rounded-xl bg-white p-8 text-center text-sm text-gray-500 shadow-sm">
          Nada por aqui. Marque um serviço novo ou feche um orçamento e toque em &quot;Gerar serviço&quot;.
        </p>
      ) : (
        dias.map((d) => (
          <section key={d.dia}>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500">{d.rotulo}</h2>
            <ul className="space-y-2">
              {d.itens.map((o) => {
                const lembrete = dataHoraLembrete(o.inicio_em);
                return (
                  <li key={o.id} className="rounded-xl bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {o.inicio_em && (
                            <span className="inline-flex items-center gap-1 text-sm font-bold text-gray-900">
                              <Clock className="h-3.5 w-3.5" /> {hora(o.inicio_em)}
                              {o.fim_em ? `–${hora(o.fim_em)}` : ''}
                            </span>
                          )}
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${COR_STATUS_OS[o.status]}`}>{ROTULO_STATUS_OS[o.status]}</span>
                          {o.lembrete_enviado_em && <span className="text-[10px] font-semibold text-green-700">lembrete enviado</span>}
                        </div>
                        <p className="mt-1 font-semibold text-gray-900">{o.titulo}</p>
                        <p className="text-sm text-gray-600">
                          {o.cliente_nome}
                          {o.valor > 0 && ` · ${brl(o.valor)}`}
                        </p>
                        {o.endereco && (
                          <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.endereco)}`} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-xs text-brand-500 hover:underline">
                            <MapPin className="h-3 w-3" /> {o.endereco}
                          </a>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(o.status === 'agendada' || o.status === 'em_andamento') && (
                          <BotaoWhatsApp
                            rotulo="Avisar"
                            situacao="agendamento"
                            telefone={o.cliente_telefone}
                            valores={{ cliente: o.cliente_nome, primeiro_nome: primeiroNome(o.cliente_nome), servico: o.titulo, prestador: prestador || undefined, valor: o.valor > 0 ? brl(o.valor) : undefined, ...lembrete }}
                            onEnviar={() => mudar(o, { lembrete_enviado: true })}
                          />
                        )}
                        {o.status === 'concluida' && (
                          <BotaoWhatsApp
                            rotulo="Pedir avaliação"
                            situacao="pos_venda"
                            telefone={o.cliente_telefone}
                            valores={{ cliente: o.cliente_nome, primeiro_nome: primeiroNome(o.cliente_nome), servico: o.titulo, prestador: prestador || undefined, link_site: linkSite || undefined }}
                          />
                        )}
                        {TRANSICOES[o.status].map((s) => (
                          <button
                            key={s}
                            type="button"
                            disabled={ocupado === o.id}
                            onClick={() => (s !== 'cancelada' || window.confirm('Cancelar este serviço?')) && mudar(o, { status: s })}
                            className={`rounded-lg px-3 py-2 text-sm font-semibold ${s === 'concluida' ? 'bg-green-600 text-white hover:bg-green-700' : s === 'cancelada' ? 'text-red-600 hover:bg-red-50' : 'border border-gray-200 text-gray-700 hover:bg-gray-50'}`}
                          >
                            {rotuloAcao(o.status, s)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
