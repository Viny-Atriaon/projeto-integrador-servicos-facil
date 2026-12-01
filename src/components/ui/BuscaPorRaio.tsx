'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useGeolocation } from '@/hooks/useGeolocation';
import { useRouter, useSearchParams } from 'next/navigation';
import { MapPin, Loader2, AlertCircle, MapPinned } from 'lucide-react';

export function BuscaPorRaio() {
  const router = useRouter();
  const params = useSearchParams();
  const { position, error, loading, permission, request } = useGeolocation();
  const [raio, setRaio] = useState(25);
  // Evita push duplicado se position mudar mais de uma vez
  const navegou = useRef(false);

  const aplicarBusca = useCallback(
    (pos: { lat: number; lng: number }) => {
      const q = new URLSearchParams(params.toString());
      q.set('lat', pos.lat.toFixed(6));
      q.set('lng', pos.lng.toFixed(6));
      q.set('raio', String(raio));
      router.push(`/buscar?${q.toString()}`);
    },
    [params, raio, router]
  );

  const usarGPS = useCallback(() => {
    navegou.current = false;
    request();
  }, [request]);

  // Redirect SÓ via effect — nunca durante o render (evita race condition)
  useEffect(() => {
    if (position && !params.get('lat') && !navegou.current) {
      navegou.current = true;
      aplicarBusca(position);
    }
  }, [position, params, aplicarBusca]);

  return (
    <div className="rounded-2xl border border-accent-200 bg-accent-50/40 p-5">
      <div className="flex items-center gap-2">
        <MapPinned className="h-5 w-5 text-accent-500" />
        <h3 className="text-sm font-bold text-gray-900">Buscar perto de você</h3>
      </div>
      <p className="mt-1 text-xs text-gray-600">
        Use seu GPS para encontrar profissionais próximos.
      </p>

      <div className="mt-3 flex items-center gap-2 text-xs">
        <label className="font-semibold text-gray-700">Raio:</label>
        <select
          value={raio}
          onChange={(e) => setRaio(Number(e.target.value))}
          className="rounded-lg border border-gray-200 bg-white px-2 py-1 font-medium"
        >
          <option value="5">5 km</option>
          <option value="10">10 km</option>
          <option value="25">25 km</option>
          <option value="50">50 km</option>
          <option value="100">100 km</option>
        </select>
      </div>

      <button
        onClick={usarGPS}
        disabled={loading || permission === 'denied'}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-accent-600 disabled:opacity-50"
      >
        {loading ? (
          <><Loader2 className="h-4 w-4 animate-spin" /> Detectando...</>
        ) : (
          <><MapPin className="h-4 w-4" /> Usar minha localização</>
        )}
      </button>

      {error && (
        <p className="mt-2 flex items-start gap-1 text-xs text-red-600">
          <AlertCircle className="mt-0.5 h-3 w-3 flex-shrink-0" /> {error}
        </p>
      )}

      {permission === 'denied' && (
        <p className="mt-2 text-[11px] text-gray-500">
          Habilite a localização nas configurações do navegador para usar este recurso.
        </p>
      )}

      <p className="mt-2 text-[10px] leading-tight text-gray-500">
        🔒 Sua localização é usada apenas para esta busca. Não armazenamos.
      </p>
    </div>
  );
}
