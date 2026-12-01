'use client';

/**
 * "Enviar pelo WhatsApp" com mensagem pronta (F15, ADR-007). Abre a lista das mensagens do prestador
 * (ou os modelos padrão, se ele ainda não criou nenhuma), preenche com os dados do cliente e abre o
 * WhatsApp com o texto pronto. A situação indicada aparece primeiro.
 */
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, MessageCircle } from 'lucide-react';
import { linkWhatsApp, preencher, ROTULO_SITUACAO, type Situacao, type ValoresVariaveis } from '@/lib/whatsapp/mensagens';
import { carregarMensagens as carregar, type ItemMensagem as Item } from './mensagens-cliente';

export function BotaoWhatsApp({
  telefone,
  valores,
  situacao,
  rotulo = 'WhatsApp',
  className = '',
  onEnviar,
}: {
  telefone?: string | null;
  valores: ValoresVariaveis;
  situacao?: Situacao;
  rotulo?: string;
  className?: string;
  /** chamado quando a pessoa escolhe uma mensagem (ex.: marcar "lembrete enviado") */
  onEnviar?: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [itens, setItens] = useState<Item[] | null>(null);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    carregar().then(setItens);
    const fora = (e: MouseEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', esc);
    };
  }, [aberto]);

  const ordenados = [...(itens ?? [])].sort((a, b) => Number(b.situacao === situacao) - Number(a.situacao === situacao));

  return (
    <div ref={caixa} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={aberto}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#25d366] px-3 py-2 text-sm font-bold text-white hover:bg-[#1ebe5d]"
      >
        <MessageCircle className="h-4 w-4" /> {rotulo} <ChevronDown className="h-3.5 w-3.5" />
      </button>
      {aberto && (
        <div role="menu" className="absolute right-0 z-30 mt-1 w-72 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">
          <p className="border-b border-gray-100 px-3 py-2 text-[11px] font-bold uppercase text-gray-500">Escolha a mensagem</p>
          <div className="max-h-72 overflow-y-auto">
            {itens === null ? (
              <p className="px-3 py-3 text-sm text-gray-500">Carregando…</p>
            ) : (
              ordenados.map((m, i) => (
                <a
                  key={`${m.titulo}-${i}`}
                  role="menuitem"
                  href={linkWhatsApp(telefone, preencher(m.texto, valores))}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    setAberto(false);
                    onEnviar?.();
                  }}
                  className="block px-3 py-2 hover:bg-green-50"
                >
                  <span className="block text-sm font-semibold text-gray-900">{m.titulo}</span>
                  <span className="block text-[11px] text-gray-500">{ROTULO_SITUACAO[m.situacao as Situacao] ?? m.situacao}</span>
                </a>
              ))
            )}
            <a role="menuitem" href={linkWhatsApp(telefone, '')} target="_blank" rel="noopener noreferrer" onClick={() => setAberto(false)} className="block border-t border-gray-100 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50">
              Mensagem em branco
            </a>
          </div>
          <Link href="/whatsapp" className="block border-t border-gray-100 px-3 py-2 text-xs font-semibold text-brand-500 hover:bg-gray-50">
            Editar minhas mensagens →
          </Link>
        </div>
      )}
    </div>
  );
}
