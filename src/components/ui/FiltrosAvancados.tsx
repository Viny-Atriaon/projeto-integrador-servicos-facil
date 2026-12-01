'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Filter, X } from 'lucide-react';
import { useState } from 'react';

const TAGS_DISPONIVEIS = [
  { slug: '24h', label: 'Atende 24h', emoji: '🌙' },
  { slug: 'fim-de-semana', label: 'Fim de semana', emoji: '📅' },
  { slug: 'emergencia', label: 'Emergência', emoji: '🚨' },
  { slug: 'aceita-pix', label: 'Aceita PIX', emoji: '💸' },
  { slug: 'nota-fiscal', label: 'Nota fiscal', emoji: '🧾' },
  { slug: 'agendamento-online', label: 'Agendamento online', emoji: '📆' },
  { slug: 'orcamento-gratis', label: 'Orçamento grátis', emoji: '💰' },
  { slug: 'garantia', label: 'Com garantia', emoji: '🛡️' },
];

export function FiltrosAvancados() {
  const router = useRouter();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);

  const verificadoOnly = params.get('verificado') === '1';
  const destaqueOnly = params.get('destaque') === '1';
  const tagsAtivas = (params.get('tags') ?? '').split(',').filter(Boolean);

  function update(key: string, val: string | null) {
    const q = new URLSearchParams(params);
    if (val) q.set(key, val);
    else q.delete(key);
    router.push(`/buscar?${q.toString()}`);
  }

  function toggleTag(tag: string) {
    const novas = tagsAtivas.includes(tag)
      ? tagsAtivas.filter((t) => t !== tag)
      : [...tagsAtivas, tag];
    update('tags', novas.length ? novas.join(',') : null);
  }

  const totalAtivos = (verificadoOnly ? 1 : 0) + (destaqueOnly ? 1 : 0) + tagsAtivas.length;

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between text-sm font-bold text-gray-900"
      >
        <span className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-accent-500" /> Filtros avançados
          {totalAtivos > 0 && (
            <span className="rounded-full bg-accent-500 px-1.5 text-[10px] text-white">{totalAtivos}</span>
          )}
        </span>
        <span className="text-gray-400">{open ? '−' : '+'}</span>
      </button>

      {open && (
        <div className="mt-4 space-y-4">
          <div className="space-y-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={verificadoOnly}
                onChange={() => update('verificado', verificadoOnly ? null : '1')}
                className="rounded text-accent-500"
              />
              <span>🛡️ Apenas verificados</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={destaqueOnly}
                onChange={() => update('destaque', destaqueOnly ? null : '1')}
                className="rounded text-accent-500"
              />
              <span>⭐ Apenas destaques</span>
            </label>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold uppercase text-gray-500">Características</p>
            <div className="flex flex-wrap gap-1.5">
              {TAGS_DISPONIVEIS.map((t) => (
                <button
                  key={t.slug}
                  onClick={() => toggleTag(t.slug)}
                  className={`flex items-center gap-1 rounded-full border-2 px-2.5 py-1 text-[11px] font-semibold transition ${
                    tagsAtivas.includes(t.slug)
                      ? 'border-accent-500 bg-accent-50 text-accent-700'
                      : 'border-gray-200 text-gray-600 hover:border-accent-400'
                  }`}
                >
                  <span>{t.emoji}</span> {t.label}
                </button>
              ))}
            </div>
          </div>

          {totalAtivos > 0 && (
            <button
              onClick={() => router.push('/buscar')}
              className="flex w-full items-center justify-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
            >
              <X className="h-3 w-3" /> Limpar filtros
            </button>
          )}
        </div>
      )}
    </div>
  );
}
