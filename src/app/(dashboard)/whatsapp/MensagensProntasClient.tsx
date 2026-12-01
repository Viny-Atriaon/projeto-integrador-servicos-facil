'use client';

/**
 * Biblioteca de mensagens prontas (F15, ADR-007). Cria, edita e apaga; mostra a mensagem preenchida com
 * um exemplo; copia; testa no WhatsApp; importa os modelos prontos.
 */
import { useState } from 'react';
import { Check, Copy, Loader2, MessageCircle, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';
import {
  EXEMPLO,
  linkWhatsApp,
  MODELOS_PADRAO,
  preencher,
  ROTULO_SITUACAO,
  SITUACOES,
  VARIAVEIS,
  type Situacao,
  type Variavel,
} from '@/lib/whatsapp/mensagens';

export interface MensagemSalva {
  id: string;
  titulo: string;
  situacao: string;
  texto: string;
}

const VAZIA = { titulo: '', situacao: 'outro' as Situacao, texto: '' };

export function MensagensProntasClient({ iniciais, prestador, linkSite }: { iniciais: MensagemSalva[]; prestador: string; linkSite: string }) {
  const [mensagens, setMensagens] = useState<MensagemSalva[]>(iniciais);
  const [edicao, setEdicao] = useState<{ id: string | null; titulo: string; situacao: Situacao; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);

  const exemplo = { ...EXEMPLO, ...(prestador ? { prestador } : {}), ...(linkSite ? { link_site: linkSite } : {}) };

  async function chamar(url: string, init: RequestInit) {
    const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json' } });
    const corpo = res.status === 204 ? {} : await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(mensagemDeErro(corpo, 'Não foi possível salvar.'));
    return corpo as { mensagem?: MensagemSalva };
  }

  async function salvar() {
    if (!edicao) return;
    setOcupado(true);
    setErro(null);
    try {
      const corpo = JSON.stringify({ titulo: edicao.titulo, situacao: edicao.situacao, texto: edicao.texto });
      if (edicao.id) {
        const r = await chamar(`/api/mensagens-prontas/${edicao.id}`, { method: 'PATCH', body: corpo });
        setMensagens((ms) => ms.map((m) => (m.id === edicao.id ? r.mensagem! : m)));
      } else {
        const r = await chamar('/api/mensagens-prontas', { method: 'POST', body: corpo });
        setMensagens((ms) => [...ms, r.mensagem!]);
      }
      setEdicao(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.');
    } finally {
      setOcupado(false);
    }
  }

  async function apagar(id: string) {
    if (!window.confirm('Apagar esta mensagem pronta?')) return;
    setErro(null);
    try {
      await chamar(`/api/mensagens-prontas/${id}`, { method: 'DELETE' });
      setMensagens((ms) => ms.filter((m) => m.id !== id));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível apagar.');
    }
  }

  async function importarModelos() {
    setOcupado(true);
    setErro(null);
    try {
      const novas: MensagemSalva[] = [];
      for (const m of MODELOS_PADRAO) {
        if (mensagens.some((x) => x.titulo === m.titulo)) continue;
        const r = await chamar('/api/mensagens-prontas', { method: 'POST', body: JSON.stringify(m) });
        if (r.mensagem) novas.push(r.mensagem);
      }
      setMensagens((ms) => [...ms, ...novas]);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível importar.');
    } finally {
      setOcupado(false);
    }
  }

  async function copiar(id: string, texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(id);
      setTimeout(() => setCopiado(null), 1500);
    } catch {
      /* sem permissão de área de transferência: a pessoa copia da prévia */
    }
  }

  function inserirVariavel(v: Variavel) {
    setEdicao((e) => (e ? { ...e, texto: `${e.texto}{${v}}` } : e));
  }

  return (
    <div className="mt-6 space-y-6">
      {erro && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{erro}</p>}

      <section className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-gray-900">Suas mensagens prontas</h2>
            <p className="mt-0.5 text-xs text-gray-500">Use variáveis como {'{primeiro_nome}'} e {'{servico}'}: elas são trocadas na hora de enviar.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={importarModelos} disabled={ocupado} className="btn-outline inline-flex items-center gap-1.5 text-sm">
              <Sparkles className="h-4 w-4" /> Usar modelos prontos
            </button>
            <button type="button" onClick={() => setEdicao({ id: null, ...VAZIA })} className="btn-primary inline-flex items-center gap-1.5 text-sm">
              <Plus className="h-4 w-4" /> Nova mensagem
            </button>
          </div>
        </div>

        {edicao && (
          <div className="mt-5 rounded-lg border border-brand-200 bg-brand-50/40 p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_200px]">
              <label className="block">
                <span className="text-xs font-bold uppercase text-gray-600">Nome da mensagem</span>
                <input className="input mt-1" maxLength={60} value={edicao.titulo} onChange={(e) => setEdicao({ ...edicao, titulo: e.target.value })} placeholder="Ex.: Confirmar visita" />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase text-gray-600">Situação</span>
                <select className="input mt-1" value={edicao.situacao} onChange={(e) => setEdicao({ ...edicao, situacao: e.target.value as Situacao })}>
                  {SITUACOES.map((s) => (
                    <option key={s} value={s}>{ROTULO_SITUACAO[s]}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="mt-3 block">
              <span className="text-xs font-bold uppercase text-gray-600">Texto</span>
              <textarea className="input mt-1" rows={4} maxLength={1000} value={edicao.texto} onChange={(e) => setEdicao({ ...edicao, texto: e.target.value })} />
            </label>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(Object.keys(VARIAVEIS) as Variavel[]).map((v) => (
                <button key={v} type="button" onClick={() => inserirVariavel(v)} className="rounded-full border border-gray-200 bg-white px-2.5 py-1 text-xs text-gray-700 hover:border-brand-300" title={VARIAVEIS[v]}>
                  {`{${v}}`}
                </button>
              ))}
            </div>
            {edicao.texto.trim() && (
              <div className="mt-3 rounded-lg bg-[#e7ffdb] p-3 text-sm text-gray-800">
                <p className="mb-1 text-[10px] font-bold uppercase text-green-700">Prévia com exemplo</p>
                <p className="whitespace-pre-line">{preencher(edicao.texto, exemplo)}</p>
              </div>
            )}
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={salvar} disabled={ocupado} className="btn-primary inline-flex items-center gap-1.5 text-sm">
                {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Salvar
              </button>
              <button type="button" onClick={() => setEdicao(null)} className="btn-outline text-sm">Cancelar</button>
            </div>
          </div>
        )}

        {mensagens.length === 0 && !edicao ? (
          <p className="mt-6 rounded-lg border border-dashed border-gray-200 p-6 text-center text-sm text-gray-500">
            Nenhuma mensagem ainda. Toque em <strong>Usar modelos prontos</strong> para começar com 6 mensagens que já funcionam.
          </p>
        ) : (
          <ul className="mt-5 space-y-3">
            {mensagens.map((m) => {
              const pronta = preencher(m.texto, exemplo);
              return (
                <li key={m.id} className="rounded-lg border border-gray-100 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-gray-900">{m.titulo}</p>
                      <span className="text-[11px] font-bold uppercase text-gray-400">{ROTULO_SITUACAO[m.situacao as Situacao] ?? m.situacao}</span>
                    </div>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => copiar(m.id, pronta)} className="rounded p-1.5 text-gray-500 hover:bg-gray-100" aria-label={`Copiar ${m.titulo}`}>
                        {copiado === m.id ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                      </button>
                      <a href={linkWhatsApp(null, pronta)} target="_blank" rel="noopener noreferrer" className="rounded p-1.5 text-gray-500 hover:bg-green-50 hover:text-green-600" aria-label={`Testar ${m.titulo} no WhatsApp`}>
                        <MessageCircle className="h-4 w-4" />
                      </a>
                      <button type="button" onClick={() => setEdicao({ id: m.id, titulo: m.titulo, situacao: (m.situacao as Situacao) ?? 'outro', texto: m.texto })} className="rounded p-1.5 text-gray-500 hover:bg-gray-100" aria-label={`Editar ${m.titulo}`}>
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => apagar(m.id)} className="rounded p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600" aria-label={`Apagar ${m.titulo}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm text-gray-600">{m.texto}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
