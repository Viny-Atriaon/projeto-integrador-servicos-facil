'use client';

import { useEffect, useRef, useState } from 'react';

type Variante = 'up' | 'zoom' | 'fade';

const CLASSE: Record<Variante, string> = {
  up: 'reveal',
  zoom: 'reveal reveal-zoom',
  fade: 'reveal reveal-fade',
};

/**
 * Revela o conteúdo com animação quando ele entra na tela (scroll).
 * Usa IntersectionObserver — leve, sem dependências. Respeita
 * prefers-reduced-motion (tratado no CSS).
 *
 * @param delay  atraso em ms (para efeito escalonado entre cards)
 */
export function Revelar({
  children,
  variante = 'up',
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  variante?: Variante;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || visivel) return;

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisivel(true);
          obs.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visivel]);

  return (
    <div
      ref={ref}
      className={`${CLASSE[variante]} ${visivel ? 'is-visible' : ''} ${className}`}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}
