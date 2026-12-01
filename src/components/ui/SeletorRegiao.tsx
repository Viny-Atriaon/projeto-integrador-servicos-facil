'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin, X, Loader2, Navigation, Search } from 'lucide-react';
import { useGeolocation } from '@/hooks/useGeolocation';

interface RegiaoItem {
  id: string;
  slug: string;
  uf: string;
  municipio: string;
  regiao: string | null;
  nome_exibicao: string;
}

export function SeletorRegiao({ nomeAtual }: { nomeAtual: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busca, setBusca] = useState('');
  const [lista, setLista] = useState<RegiaoItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const { position, request, loading: gpsLoading } = useGeolocation();
  const gpsPedido = useRef(false);

  // Busca regiões (debounced)
  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      fetch(`/api/regiao?q=${encodeURIComponent(busca)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => setLista(d.data ?? []))
        .catch((e) => {
          if (e?.name !== 'AbortError') setLista([]);
        })
        .finally(() => setLoading(false));
    }, 300);
    return () => {
      ctrl.abort();
      clearTimeout(t);
    };
  }, [busca, open]);

  const definir = useCallback(
    async (slug: string, origem: 'manual' | 'gps') => {
      setSalvando(true);
      const res = await fetch('/api/regiao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, origem }),
      });
      setSalvando(false);
      if (res.ok) {
        setOpen(false);
        router.refresh();
      }
    },
    [router]
  );

  // Abre o seletor a partir da barra de região detectada
  useEffect(() => {
    const abrir = () => setOpen(true);
    window.addEventListener('abrir-seletor-regiao', abrir);
    return () => window.removeEventListener('abrir-seletor-regiao', abrir);
  }, []);

  // GPS → resolve a região mais próxima no servidor (reverse-geocode)
  useEffect(() => {
    if (!position || !gpsPedido.current) return;
    gpsPedido.current = false;
    setSalvando(true);
    fetch('/api/regiao/detectar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: position.lat, lng: position.lng }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok) {
          setOpen(false);
          router.refresh();
        }
      })
      .finally(() => setSalvando(false));
  }, [position, router]);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-white/90 transition hover:bg-white/10"
        title="Trocar região"
      >
        <MapPin className="h-3.5 w-3.5 text-accent-400" />
        <span className="max-w-[120px] truncate">{nomeAtual}</span>
        <span className="text-white/50">▾</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center bg-black/50 p-4 pt-20">
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-4">
              <h2 className="text-base font-bold text-gray-900">Escolha sua região</h2>
              <button onClick={() => setOpen(false)} className="rounded-full p-1 hover:bg-gray-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4">
              <div className="flex items-center gap-2 rounded-lg border-2 border-gray-200 px-3 focus-within:border-accent-500">
                <Search className="h-4 w-4 text-gray-400" />
                <input
                  autoFocus
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Cidade ou região (ex: Taguatinga)"
                  className="w-full bg-transparent py-2.5 text-sm text-gray-900 focus:outline-none"
                  maxLength={60}
                />
              </div>

              <button
                onClick={() => {
                  gpsPedido.current = true;
                  request();
                }}
                disabled={gpsLoading}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-accent-300 bg-accent-50 px-3 py-2 text-xs font-bold text-accent-700 hover:bg-accent-100 disabled:opacity-50"
              >
                {gpsLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Navigation className="h-4 w-4" />
                )}
                Usar minha localização (GPS)
              </button>
              {position && salvando && (
                <p className="mt-2 text-[11px] text-gray-500">
                  📍 Localização obtida — definindo sua região...
                </p>
              )}

              <div className="mt-3 max-h-72 overflow-y-auto">
                {loading ? (
                  <p className="flex items-center justify-center gap-2 py-6 text-sm text-gray-400">
                    <Loader2 className="h-4 w-4 animate-spin" /> Buscando...
                  </p>
                ) : lista.length === 0 ? (
                  <p className="py-6 text-center text-sm text-gray-400">
                    Nenhuma região encontrada.
                  </p>
                ) : (
                  <ul className="divide-y divide-gray-50">
                    {lista.map((r) => (
                      <li key={r.id}>
                        <button
                          onClick={() => definir(r.slug, 'manual')}
                          disabled={salvando}
                          className="flex w-full items-center gap-2 px-2 py-2.5 text-left text-sm transition hover:bg-accent-50 disabled:opacity-50"
                        >
                          <MapPin className="h-4 w-4 flex-shrink-0 text-gray-400" />
                          <span className="text-gray-800">{r.nome_exibicao}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
