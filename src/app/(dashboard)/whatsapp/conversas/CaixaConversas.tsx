'use client';

/**
 * Caixa de conversas do WhatsApp conectado (F16). Lista à esquerda, conversa à direita; atualiza a cada
 * 10 s enquanto a aba está visível (sem tempo real ainda). Resposta com mensagem pronta ou texto livre.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';
import { preencher, primeiroNome } from '@/lib/whatsapp/mensagens';
import { carregarMensagens, type ItemMensagem } from '@/components/whatsapp/mensagens-cliente';

interface Conversa {
  id: string;
  contato_wa: string;
  contato_nome: string | null;
  ultima_mensagem: string | null;
  ultima_mensagem_em: string | null;
  nao_lidas: number;
}
interface Mensagem {
  id: string;
  direcao: 'entrada' | 'saida';
  texto: string | null;
  status: string | null;
  criada_em: string;
}

const INTERVALO = 10_000;

function formatarNumero(wa: string) {
  const d = wa.startsWith('55') ? wa.slice(2) : wa;
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `+${wa}`;
}

export function CaixaConversas() {
  const [conversas, setConversas] = useState<Conversa[] | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [prontas, setProntas] = useState<ItemMensagem[]>([]);
  const fim = useRef<HTMLDivElement>(null);

  const carregarLista = useCallback(async () => {
    const r = await fetch('/api/whatsapp/conversas');
    if (r.ok) setConversas((await r.json()).conversas ?? []);
  }, []);

  const carregarConversa = useCallback(async (id: string) => {
    const r = await fetch(`/api/whatsapp/conversas/${id}`);
    if (r.ok) setMensagens((await r.json()).mensagens ?? []);
  }, []);

  useEffect(() => {
    carregarLista();
    carregarMensagens().then(setProntas);
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      carregarLista();
      if (aberta) carregarConversa(aberta);
    }, INTERVALO);
    return () => clearInterval(t);
  }, [aberta, carregarLista, carregarConversa]);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: 'end' });
  }, [mensagens.length]);

  async function abrir(id: string) {
    setAberta(id);
    setErro(null);
    setMensagens([]);
    await carregarConversa(id);
    setConversas((cs) => cs?.map((c) => (c.id === id ? { ...c, nao_lidas: 0 } : c)) ?? cs);
  }

  async function enviar() {
    if (!aberta || !texto.trim()) return;
    setEnviando(true);
    setErro(null);
    try {
      const r = await fetch('/api/whatsapp/enviar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversa_id: aberta, texto }) });
      if (!r.ok) throw new Error(mensagemDeErro(await r.json().catch(() => ({})), 'Não foi possível enviar.'));
      setTexto('');
      await carregarConversa(aberta);
      carregarLista();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível enviar.');
    } finally {
      setEnviando(false);
    }
  }

  const atual = conversas?.find((c) => c.id === aberta) ?? null;

  return (
    <div className="mt-5 grid min-h-[60vh] grid-cols-1 overflow-hidden rounded-xl bg-white shadow-sm md:grid-cols-[300px_1fr]">
      <aside className={`border-r border-gray-100 ${aberta ? 'hidden md:block' : ''}`}>
        {conversas === null ? (
          <p className="p-4 text-sm text-gray-500">Carregando…</p>
        ) : conversas.length === 0 ? (
          <p className="p-4 text-sm text-gray-500">Nenhuma conversa ainda. Quando um cliente mandar mensagem para o seu número conectado, ela aparece aqui.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {conversas.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => abrir(c.id)} className={`flex w-full items-start gap-2 px-4 py-3 text-left hover:bg-gray-50 ${aberta === c.id ? 'bg-green-50' : ''}`}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-gray-900">{c.contato_nome || formatarNumero(c.contato_wa)}</span>
                    <span className="block truncate text-xs text-gray-500">{c.ultima_mensagem ?? ''}</span>
                  </span>
                  {c.nao_lidas > 0 && <span className="rounded-full bg-[#25d366] px-2 py-0.5 text-[10px] font-bold text-white">{c.nao_lidas}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <section className={`flex flex-col ${aberta ? '' : 'hidden md:flex'}`}>
        {!atual ? (
          <p className="m-auto p-6 text-sm text-gray-500">Escolha uma conversa.</p>
        ) : (
          <>
            <header className="flex items-center gap-2 border-b border-gray-100 px-4 py-3">
              <button type="button" onClick={() => setAberta(null)} className="text-sm text-brand-500 md:hidden">← Voltar</button>
              <span className="font-semibold text-gray-900">{atual.contato_nome || formatarNumero(atual.contato_wa)}</span>
              <span className="text-xs text-gray-500">{formatarNumero(atual.contato_wa)}</span>
            </header>
            <div className="flex-1 space-y-2 overflow-y-auto bg-[#efeae2] p-4" style={{ maxHeight: '55vh' }}>
              {mensagens.map((m) => (
                <div key={m.id} className={`max-w-[80%] whitespace-pre-line rounded-lg px-3 py-2 text-sm shadow-sm ${m.direcao === 'saida' ? 'ml-auto bg-[#d9fdd3]' : 'bg-white'}`}>
                  {m.texto}
                  <span className="mt-0.5 block text-right text-[10px] text-gray-500">
                    {new Date(m.criada_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                    {m.direcao === 'saida' && m.status ? ` · ${m.status}` : ''}
                  </span>
                </div>
              ))}
              <div ref={fim} />
            </div>
            {erro && <p className="bg-red-50 px-4 py-2 text-sm text-red-700">{erro}</p>}
            <footer className="border-t border-gray-100 p-3">
              {prontas.length > 0 && (
                <select
                  className="input mb-2 text-sm"
                  value=""
                  onChange={(e) => {
                    const m = prontas[Number(e.target.value)];
                    if (m) setTexto(preencher(m.texto, { cliente: atual.contato_nome ?? undefined, primeiro_nome: primeiroNome(atual.contato_nome) }));
                  }}
                  aria-label="Usar mensagem pronta"
                >
                  <option value="">Usar mensagem pronta…</option>
                  {prontas.map((m, i) => (
                    <option key={`${m.titulo}-${i}`} value={i}>{m.titulo}</option>
                  ))}
                </select>
              )}
              <div className="flex gap-2">
                <textarea className="input flex-1" rows={2} maxLength={4096} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escreva a resposta" />
                <button type="button" onClick={enviar} disabled={enviando || !texto.trim()} className="inline-flex items-center gap-1.5 rounded-lg bg-[#25d366] px-4 text-sm font-bold text-white hover:bg-[#1ebe5d] disabled:opacity-50" aria-label="Enviar">
                  {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </div>
            </footer>
          </>
        )}
      </section>
    </div>
  );
}
