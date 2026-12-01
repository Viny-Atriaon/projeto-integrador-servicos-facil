'use client';

import { useEffect } from 'react';

/** Marca a proposta como visualizada na primeira abertura (silencioso). */
export function PropostaActions({ token }: { token: string }) {
  useEffect(() => {
    fetch(`/api/proposta/${encodeURIComponent(token)}/vista`, { method: 'POST' }).catch(() => {});
  }, [token]);

  return null;
}
