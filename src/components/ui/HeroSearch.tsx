'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Search, Zap } from 'lucide-react';

interface Categoria {
  slug: string;
  nome: string;
  emoji: string | null;
}

export function HeroSearch({ categorias }: { categorias: Categoria[] }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (cat) params.set('categoria', cat);
    router.push(`/buscar?${params.toString()}`);
  }

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-brand-500 via-brand-600 to-brand-900 px-4 py-10 text-center text-white sm:py-14">
      {/* Padrão decorativo */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-10"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 30%, white 1.5px, transparent 1.5px), radial-gradient(circle at 75% 65%, white 1.5px, transparent 1.5px)',
          backgroundSize: '56px 56px, 84px 84px',
        }}
      />

      <div className="container relative max-w-3xl">
        {/* Pill badge */}
        <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-white/90 ring-1 ring-white/20 backdrop-blur-sm">
          <Zap className="h-3 w-3 fill-accent-400 text-accent-400" /> Cadastro 100% gratuito
        </span>

        <h1 className="text-2xl font-extrabold leading-snug tracking-tight sm:text-3xl">
          Encontre o profissional{' '}
          <span className="text-accent-400">certo</span>{' '}
          sem complicação
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm text-white/75">
          Encanador, eletricista, pintor, diarista e muito mais — profissionais da sua região.
        </p>

        {/* Barra de busca */}
        <form
          onSubmit={submit}
          className="mt-6 flex flex-col gap-2 overflow-hidden rounded-2xl bg-white shadow-card-lg ring-1 ring-white/20 sm:flex-row sm:rounded-full"
        >
          <div className="flex flex-1 items-center gap-2 px-4">
            <Search className="h-5 w-5 flex-shrink-0 text-gray-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ex: encanador, eletricista, pintor..."
              className="flex-1 bg-transparent py-3.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
              maxLength={100}
            />
          </div>

          <div className="h-px bg-gray-100 sm:h-auto sm:w-px" />

          <select
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            className="bg-transparent px-4 py-3.5 text-sm font-medium text-gray-600 focus:outline-none sm:min-w-[160px]"
          >
            <option value="">Todas categorias</option>
            {categorias.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.emoji} {c.nome}
              </option>
            ))}
          </select>

          <div className="p-1.5">
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-accent-500 px-7 py-3 text-sm font-bold text-white shadow-green transition hover:bg-accent-600 active:scale-[.97] sm:w-auto"
            >
              <Search className="h-4 w-4" /> Buscar
            </button>
          </div>
        </form>

        {/* Tags rápidas */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-sm">
          <span className="text-white/60 text-xs">Populares:</span>
          {['Encanador', 'Eletricista', 'Diarista', 'Pintor', 'Pedreiro'].map((tag) => (
            <button
              key={tag}
              onClick={() => {
                setQ(tag);
                router.push(`/buscar?q=${encodeURIComponent(tag)}`);
              }}
              className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-medium text-white/90 transition hover:border-white/60 hover:bg-white/20"
            >
              {tag}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
