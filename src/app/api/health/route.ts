import { NextResponse } from 'next/server';

/**
 * Health público mínimo: só diz que o processo responde. Versão e hora do servidor
 * ajudam quem está mapeando o alvo e não ajudam o monitor. Health com dependências (banco, Redis)
 * entra na F3 numa rota interna.
 */
export function GET() {
  return NextResponse.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
}
