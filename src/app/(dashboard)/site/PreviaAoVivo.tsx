'use client';

/**
 * Pré-visualização ao vivo do microsite no editor (F14, ADR-010). Renderiza o MESMO componente do site
 * público com o que está no formulário (antes de salvar), reduzido à metade para caber ao lado do editor.
 * Em tela estreita vira um botão "Ver prévia" que abre em tela cheia.
 */
import { useEffect, useRef, useState } from 'react';
import { Eye, X } from 'lucide-react';
import { MicrositeView, type DadosMicrosite, type PrestadorMicrosite } from '@/components/microsite/MicrositeView';
import type { Tema } from '@/lib/microsite/tema';

const ESCALA = 0.5;

function Reduzido({ children }: { children: React.ReactNode }) {
  const dentro = useRef<HTMLDivElement>(null);
  const [altura, setAltura] = useState(0);
  useEffect(() => {
    const el = dentro.current;
    if (!el) return;
    // o transform não encolhe o espaço ocupado: mede a altura real e reserva só a metade
    const obs = new ResizeObserver(() => setAltura(el.offsetHeight * ESCALA));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div style={{ height: altura }} className="relative overflow-hidden">
      <div ref={dentro} style={{ width: `${100 / ESCALA}%`, transform: `scale(${ESCALA})`, transformOrigin: 'top left' }} className="absolute left-0 top-0">
        {children}
      </div>
    </div>
  );
}

export function PreviaAoVivo({ prestador, m, tema }: { prestador: PrestadorMicrosite; m: DadosMicrosite; tema: Tema }) {
  const [aberta, setAberta] = useState(false);
  const site = <MicrositeView preview prestador={prestador} m={m} tema={tema} homeServicosFacil="#" />;

  return (
    <>
      {/* tela larga: coluna fixa ao lado do editor */}
      <aside className="sticky top-4 hidden max-h-[calc(100vh-2rem)] overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-sm xl:block" aria-label="Pré-visualização do site">
        <p className="sticky top-0 z-10 border-b border-gray-100 bg-white/95 px-4 py-2 text-xs font-bold uppercase text-gray-500 backdrop-blur">
          Pré-visualização ao vivo · antes de salvar
        </p>
        <Reduzido>{site}</Reduzido>
      </aside>

      {/* tela estreita: botão + tela cheia */}
      <button
        type="button"
        onClick={() => setAberta(true)}
        className="fixed bottom-20 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-3 text-sm font-bold text-white shadow-xl xl:hidden"
      >
        <Eye className="h-4 w-4" /> Ver prévia
      </button>
      {aberta && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-white xl:hidden" role="dialog" aria-modal="true" aria-label="Pré-visualização do site">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white px-4 py-2">
            <span className="text-xs font-bold uppercase text-gray-500">Prévia · antes de salvar</span>
            <button type="button" onClick={() => setAberta(false)} className="rounded p-2 text-gray-600 hover:bg-gray-100" aria-label="Fechar prévia">
              <X className="h-5 w-5" />
            </button>
          </div>
          {site}
        </div>
      )}
    </>
  );
}
