'use client';

import { useState } from 'react';
import { MapPin, X } from 'lucide-react';
import type { RegiaoAtiva } from '@/lib/geo/types';

const FLAG = 'sf_geo_bar_dismiss';

/**
 * Barra discreta exibida quando a região foi detectada automaticamente
 * por IP. Permite o visitante confirmar ou corrigir. Dispensável.
 */
export function BarraRegiaoDetectada({ regiao }: { regiao: RegiaoAtiva }) {
  const [oculto, setOculto] = useState(
    () => typeof window !== 'undefined' && sessionStorage.getItem(FLAG) === '1'
  );

  // Só aparece quando a origem foi detecção automática por IP
  if (regiao.origem !== 'ip' || oculto) return null;

  const fechar = () => {
    sessionStorage.setItem(FLAG, '1');
    setOculto(true);
  };

  const trocar = () => {
    window.dispatchEvent(new Event('abrir-seletor-regiao'));
    fechar();
  };

  return (
    <div className="flex items-center justify-center gap-2 bg-brand-50 px-4 py-1.5 text-center text-xs text-brand-700">
      <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-accent-500" />
      <span>
        Mostrando profissionais de <strong>{regiao.nomeExibicao}</strong>. Não é
        sua região?
      </span>
      <button
        onClick={trocar}
        className="font-bold text-accent-600 underline underline-offset-2 hover:text-accent-700"
      >
        Trocar
      </button>
      <button
        onClick={fechar}
        aria-label="Fechar"
        className="ml-1 rounded-full p-0.5 text-brand-400 hover:bg-brand-100"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
