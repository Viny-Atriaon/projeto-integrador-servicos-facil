'use client';

/**
 * Painel "Seções e efeitos" do editor (F14, ADR-010): ordem e visibilidade das seções do site e nível de
 * animação. Botões em vez de arrastar-e-soltar: funciona no celular, no teclado e no leitor de tela.
 */
import { ArrowDown, ArrowUp, Eye, EyeOff } from 'lucide-react';
import { EFEITOS, normalizarSecoes, ROTULO_EFEITO, ROTULO_SECAO, type Tema } from '@/lib/microsite/tema';

export function PainelSecoes({ tema, onTema }: { tema: Tema; onTema: (t: Tema) => void }) {
  const secoes = normalizarSecoes(tema.secoes);

  function mover(i: number, delta: -1 | 1) {
    const j = i + delta;
    if (j < 0 || j >= secoes.length) return;
    const nova = [...secoes];
    [nova[i], nova[j]] = [nova[j]!, nova[i]!];
    onTema({ ...tema, secoes: nova });
  }

  function alternar(i: number) {
    onTema({ ...tema, secoes: secoes.map((s, k) => (k === i ? { ...s, visivel: !s.visivel } : s)) });
  }

  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      <h2 className="text-sm font-bold text-gray-900">Seções e efeitos</h2>
      <p className="mt-1 text-xs text-gray-500">
        Mude a ordem e esconda o que não quiser mostrar. Seção sem conteúdo já não aparece no site.
      </p>

      <ol className="mt-4 divide-y divide-gray-100 rounded-lg border border-gray-200">
        <li className="flex items-center gap-2 px-3 py-2 text-sm text-gray-400">Capa (sempre no topo)</li>
        {secoes.map((s, i) => (
          <li key={s.id} className="flex items-center gap-2 px-3 py-2">
            <span className={`flex-1 text-sm font-semibold ${s.visivel ? 'text-gray-800' : 'text-gray-400 line-through'}`}>{ROTULO_SECAO[s.id]}</span>
            <button type="button" onClick={() => mover(i, -1)} disabled={i === 0} className="rounded p-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30" aria-label={`Subir ${ROTULO_SECAO[s.id]}`}>
              <ArrowUp className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => mover(i, 1)} disabled={i === secoes.length - 1} className="rounded p-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30" aria-label={`Descer ${ROTULO_SECAO[s.id]}`}>
              <ArrowDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => alternar(i)}
              className="rounded p-1.5 text-gray-500 hover:bg-gray-100"
              aria-label={s.visivel ? `Esconder ${ROTULO_SECAO[s.id]}` : `Mostrar ${ROTULO_SECAO[s.id]}`}
              aria-pressed={!s.visivel}
            >
              {s.visivel ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
          </li>
        ))}
        <li className="flex items-center gap-2 px-3 py-2 text-sm text-gray-400">Rodapé (sempre no fim)</li>
      </ol>

      <div className="mt-5">
        <span className="text-xs font-bold uppercase text-gray-600">Efeitos</span>
        <div role="radiogroup" aria-label="Efeitos" className="mt-1 flex flex-wrap gap-2">
          {EFEITOS.map((e) => (
            <button
              key={e}
              type="button"
              role="radio"
              aria-checked={tema.efeitos === e}
              onClick={() => onTema({ ...tema, efeitos: e })}
              className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition ${tema.efeitos === e ? 'border-brand-500 bg-brand-500 text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-brand-300'}`}
            >
              {ROTULO_EFEITO[e]}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-gray-500">
          Quem ativou &quot;reduzir movimento&quot; no celular ou computador vê o site sem animações, em qualquer opção.
        </p>
      </div>
    </section>
  );
}
