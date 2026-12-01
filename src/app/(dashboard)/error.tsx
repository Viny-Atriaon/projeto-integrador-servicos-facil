'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[dashboard error]', error);
  }, [error]);

  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-10 text-center">
      <AlertTriangle className="mx-auto h-12 w-12 text-red-400" />
      <h2 className="mt-4 text-xl font-bold text-red-700">Erro ao carregar o painel</h2>
      <p className="mt-2 text-sm text-red-600">Tente novamente ou volte ao painel principal.</p>
      <div className="mt-5 flex justify-center gap-3">
        <button onClick={reset} className="btn-accent">Tentar novamente</button>
        <Link href="/dashboard" className="btn-outline">Painel</Link>
      </div>
    </div>
  );
}
