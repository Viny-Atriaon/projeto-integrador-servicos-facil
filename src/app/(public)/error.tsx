'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';

export default function PublicError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[public error]', error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <AlertTriangle className="h-14 w-14 text-amber-400" />
      <h1 className="mt-4 text-2xl font-bold text-brand-500">Algo deu errado</h1>
      <p className="mt-2 max-w-md text-sm text-gray-600">
        Encontramos um problema ao carregar esta página. Nossa equipe foi notificada.
      </p>
      <div className="mt-6 flex gap-3">
        <button onClick={reset} className="btn-accent">Tentar novamente</button>
        <Link href="/" className="btn-outline">Voltar ao início</Link>
      </div>
    </div>
  );
}
