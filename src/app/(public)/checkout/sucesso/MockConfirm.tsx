'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';

type Estado = 'confirmando' | 'ok' | 'erro';

export function MockConfirm({ transactionId }: { transactionId: string }) {
  const [estado, setEstado] = useState<Estado>('confirmando');
  const jaRodou = useRef(false);

  useEffect(() => {
    if (jaRodou.current) return;
    jaRodou.current = true;

    const ctrl = new AbortController();
    fetch('/api/checkout/mock-confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transactionId }),
      signal: ctrl.signal,
    })
      .then((r) => (r.ok ? setEstado('ok') : setEstado('erro')))
      .catch((e) => {
        if (e?.name !== 'AbortError') setEstado('erro');
      });

    return () => ctrl.abort();
  }, [transactionId]);

  if (estado === 'confirmando') {
    return (
      <p className="mt-3 flex items-center justify-center gap-2 text-sm text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Confirmando pagamento...
      </p>
    );
  }
  if (estado === 'erro') {
    return (
      <p className="mt-3 flex items-center justify-center gap-2 text-sm text-amber-600">
        <AlertTriangle className="h-4 w-4" /> Não foi possível confirmar automaticamente.
        A equipe valida manualmente.
      </p>
    );
  }
  return (
    <p className="mt-3 flex items-center justify-center gap-2 text-sm text-green-600">
      <CheckCircle2 className="h-4 w-4" /> ✨ Modo demonstração — patrocínio ativado!
    </p>
  );
}
