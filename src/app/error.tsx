'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { avisarErroNoNavegador } from '@/lib/observabilidade/avisar-navegador';

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // a mensagem da tela promete que a equipe foi notificada: isto é o que cumpre a promessa
    avisarErroNoNavegador(error, 'app');
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-4 text-center">
      <p className="text-6xl">⚠️</p>
      <h1 className="mt-4 text-3xl font-bold text-brand-500">Algo deu errado</h1>
      <p className="mt-2 text-gray-600">Nossa equipe foi notificada. Tente novamente em instantes.</p>
      <div className="mt-6 flex gap-3">
        <button onClick={reset} className="btn-accent">Tentar novamente</button>
        <Link href="/" className="btn-outline">Início</Link>
      </div>
    </div>
  );
}
