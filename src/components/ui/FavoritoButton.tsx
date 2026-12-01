'use client';

import { Heart } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function FavoritoButton({
  prestadorId,
  initialFavorito = false,
  isLogged = false,
}: {
  prestadorId: string;
  initialFavorito?: boolean;
  isLogged?: boolean;
}) {
  const router = useRouter();
  const [fav, setFav] = useState(initialFavorito);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Cancela request pendente ao desmontar (ex: navegar rápido entre perfis)
  useEffect(() => () => { abortRef.current?.abort(); }, []);

  async function toggle() {
    if (!isLogged) {
      router.push('/login?next=' + encodeURIComponent(window.location.pathname));
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setLoading(true);
    setErro(false);
    try {
      const res = await fetch('/api/favoritos', {
        method: fav ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prestador_id: prestadorId }),
        signal: ctrl.signal,
      });
      if (res.ok) setFav(!fav);
      else setErro(true);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setErro(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={toggle}
      disabled={loading}
      title={erro ? 'Erro ao favoritar. Tente novamente.' : undefined}
      className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-sm font-semibold transition ${
        erro
          ? 'border-orange-400 bg-orange-50 text-orange-600'
          : fav
          ? 'border-red-500 bg-red-50 text-red-600'
          : 'border-gray-200 bg-white text-gray-600 hover:border-red-500 hover:text-red-600'
      }`}
      aria-label={fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
    >
      <Heart className={`h-4 w-4 ${fav ? 'fill-current' : ''}`} />
      {fav ? 'Favorito' : 'Favoritar'}
    </button>
  );
}
