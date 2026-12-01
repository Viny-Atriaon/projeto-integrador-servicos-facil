'use client';

/**
 * Painel "Aparência" do editor do microsite (F13, ADR-010): paletas prontas, cor livre com conferência
 * de contraste, layout, modo, fonte e cantos — com uma amostra que usa o MESMO motor de tema do site.
 */
import { Check, Info } from 'lucide-react';
import {
  CANTOS,
  DESCRICAO_LAYOUT,
  FONTES,
  LAYOUTS,
  MODOS,
  PALETAS,
  ROTULOS,
  resolverTema,
  type Tema,
} from '@/lib/microsite/tema';
import { CLASSES_FONTES, PILHA_FONTES } from '@/components/microsite/fontes';

interface Props {
  cores: { cor_primaria: string; cor_destaque: string };
  onCores: (c: { cor_primaria: string; cor_destaque: string }) => void;
  tema: Tema;
  onTema: (t: Tema) => void;
}

const HEX = /^#[0-9a-fA-F]{6}$/;

function CampoCor({ rotulo, valor, onChange }: { rotulo: string; valor: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-xs font-bold uppercase text-gray-600">{rotulo}</span>
      <span className="mt-1 flex items-center gap-2">
        <input type="color" value={valor} onChange={(e) => onChange(e.target.value)} className="h-10 w-14 cursor-pointer rounded-lg border border-gray-200" aria-label={rotulo} />
        <input
          type="text"
          value={valor}
          onChange={(e) => {
            const v = e.target.value.trim();
            if (HEX.test(v)) onChange(v.toLowerCase());
          }}
          maxLength={7}
          className="input w-28 font-mono text-sm"
          aria-label={`${rotulo} (código)`}
        />
      </span>
    </label>
  );
}

function Opcoes<T extends string>({ valores, atual, rotulos, onChange, nome }: { valores: readonly T[]; atual: T; rotulos: Record<T, string>; onChange: (v: T) => void; nome: string }) {
  return (
    <div role="radiogroup" aria-label={nome} className="mt-1 flex flex-wrap gap-2">
      {valores.map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={atual === v}
          onClick={() => onChange(v)}
          className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition ${atual === v ? 'border-brand-500 bg-brand-500 text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-brand-300'}`}
        >
          {rotulos[v]}
        </button>
      ))}
    </div>
  );
}

export function PainelAparencia({ cores, onCores, tema, onTema }: Props) {
  const { vars, ajustes } = resolverTema({ primaria: cores.cor_primaria, destaque: cores.cor_destaque }, tema);
  const fonte = PILHA_FONTES[tema.fonte];
  const amostra = { ...vars, '--mx-fonte-titulo': fonte.titulo, '--mx-fonte-texto': fonte.texto } as React.CSSProperties;

  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      <h2 className="text-sm font-bold text-gray-900">Aparência do site</h2>
      <p className="mt-1 text-xs text-gray-500">Escolha uma paleta pronta ou suas cores — o site inteiro acompanha.</p>

      {/* Paletas */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PALETAS.map((p) => {
          const ativa = tema.paleta === p.id && cores.cor_primaria === p.primaria && cores.cor_destaque === p.destaque;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                onCores({ cor_primaria: p.primaria, cor_destaque: p.destaque });
                onTema({ ...tema, paleta: p.id });
              }}
              aria-pressed={ativa}
              className={`flex items-center gap-2 rounded-lg border p-2 text-left text-sm transition ${ativa ? 'border-brand-500 ring-2 ring-brand-200' : 'border-gray-200 hover:border-gray-300'}`}
            >
              <span className="flex overflow-hidden rounded-md">
                <span className="h-7 w-5" style={{ background: p.primaria }} />
                <span className="h-7 w-5" style={{ background: p.destaque }} />
              </span>
              <span className="font-semibold text-gray-800">{p.nome}</span>
              {ativa && <Check className="ml-auto h-4 w-4 text-brand-500" />}
            </button>
          );
        })}
      </div>

      {/* Cor livre */}
      <div className="mt-4 flex flex-wrap gap-6">
        <CampoCor rotulo="Cor principal" valor={cores.cor_primaria} onChange={(v) => { onCores({ ...cores, cor_primaria: v }); onTema({ ...tema, paleta: 'personalizada' }); }} />
        <CampoCor rotulo="Cor de destaque" valor={cores.cor_destaque} onChange={(v) => { onCores({ ...cores, cor_destaque: v }); onTema({ ...tema, paleta: 'personalizada' }); }} />
      </div>
      {ajustes.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
          {ajustes.map((a) => (
            <li key={a} className="flex gap-1.5">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {a}
            </li>
          ))}
        </ul>
      )}

      {/* Layout */}
      <div className="mt-6">
        <span className="text-xs font-bold uppercase text-gray-600">Layout</span>
        <div role="radiogroup" aria-label="Layout" className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {LAYOUTS.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={tema.layout === l}
              onClick={() => onTema({ ...tema, layout: l })}
              className={`rounded-lg border p-3 text-left transition ${tema.layout === l ? 'border-brand-500 ring-2 ring-brand-200' : 'border-gray-200 hover:border-gray-300'}`}
            >
              <span className="block text-sm font-bold text-gray-900">{ROTULOS.layout[l]}</span>
              <span className="mt-0.5 block text-xs text-gray-500">{DESCRICAO_LAYOUT[l]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div>
          <span className="text-xs font-bold uppercase text-gray-600">Modo</span>
          <Opcoes nome="Modo" valores={MODOS} atual={tema.modo} rotulos={ROTULOS.modo} onChange={(modo) => onTema({ ...tema, modo })} />
          {tema.layout === 'impacto' && <p className="mt-1 text-[11px] text-gray-500">O layout Impacto é sempre escuro.</p>}
        </div>
        <div>
          <span className="text-xs font-bold uppercase text-gray-600">Fonte</span>
          <Opcoes nome="Fonte" valores={FONTES} atual={tema.fonte} rotulos={ROTULOS.fonte} onChange={(f) => onTema({ ...tema, fonte: f })} />
        </div>
        <div>
          <span className="text-xs font-bold uppercase text-gray-600">Cantos</span>
          <Opcoes nome="Cantos" valores={CANTOS} atual={tema.cantos} rotulos={ROTULOS.cantos} onChange={(c) => onTema({ ...tema, cantos: c })} />
        </div>
      </div>

      {/* Amostra com o motor de tema real */}
      <div className={`mt-6 overflow-hidden rounded-xl border border-gray-200 ${CLASSES_FONTES}`} style={amostra} aria-label="Amostra das cores">
        <div className="px-5 py-6" style={{ background: 'linear-gradient(135deg, var(--mx-hero-de), var(--mx-hero-ate))', color: 'var(--mx-hero-texto)' }}>
          <p className="text-[10px] font-bold uppercase tracking-widest opacity-90">Amostra</p>
          <p className="mt-1 text-xl font-extrabold" style={{ fontFamily: 'var(--mx-fonte-titulo)' }}>Seu título aparece assim</p>
        </div>
        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2" style={{ background: 'var(--mx-superficie)', color: 'var(--mx-texto)', fontFamily: 'var(--mx-fonte-texto)' }}>
          <div className="p-4" style={{ background: 'var(--mx-fundo)', border: '1px solid var(--mx-borda)', borderTop: '3px solid var(--mx-destaque)', borderRadius: 'var(--mx-raio)' }}>
            <p className="font-bold" style={{ color: 'var(--mx-titulo)', fontFamily: 'var(--mx-fonte-titulo)' }}>Nome do serviço</p>
            <p className="mt-1 text-sm" style={{ color: 'var(--mx-texto-suave)' }}>Descrição curta do que você faz.</p>
            <p className="mt-2 text-sm font-bold" style={{ color: 'var(--mx-link)' }}>Solicitar →</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-4 py-2 text-sm font-bold" style={{ background: 'var(--mx-primaria)', color: 'var(--mx-primaria-texto)', borderRadius: 9999 }}>Botão principal</span>
            <span className="px-4 py-2 text-sm font-bold" style={{ background: 'var(--mx-destaque)', color: 'var(--mx-destaque-texto)', borderRadius: 9999 }}>Destaque</span>
          </div>
        </div>
      </div>
    </section>
  );
}
