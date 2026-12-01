'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { COOKIE_REGIAO } from '@/lib/geo/types';

const FLAG = 'sf_geo_tried'; // evita repetir a detecção a cada navegação

/**
 * Detecta a região do visitante por IP na 1ª visita (sem pop-up).
 * Só age se NÃO houver região definida (cookie ausente) e se a
 * detecção ainda não foi tentada neste navegador.
 * Não renderiza nada.
 */
export function AutoDetectRegiao() {
  const router = useRouter();

  useEffect(() => {
    const temCookie = document.cookie
      .split('; ')
      .some((c) => c.startsWith(`${COOKIE_REGIAO}=`));
    if (temCookie) return; // região já definida (manual/gps/ip) — respeita
    if (sessionStorage.getItem(FLAG)) return; // já tentou nesta sessão

    sessionStorage.setItem(FLAG, '1');

    fetch('/api/regiao/detectar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok) router.refresh(); // SSR recarrega já com a região certa
      })
      .catch(() => {
        /* silencioso — mantém o padrão */
      });
  }, [router]);

  return null;
}
