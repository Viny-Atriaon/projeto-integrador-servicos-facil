import type { NextResponse } from 'next/server';
import { exigirAdminApi } from '@/lib/auth/acesso';

/**
 * Guarda das rotas /api/super-admin/*. Antes comparava o e-mail da sessão com um valor fixo no código;
 * agora é o papel `super_admin` no banco + MFA verificado (ADR-009). Mantém o contrato antigo:
 * devolve null se autorizado, ou a resposta 401/403 pronta.
 */
export async function requireSuperAdmin(): Promise<NextResponse | null> {
  const r = await exigirAdminApi('super_admin');
  return 'resposta' in r ? r.resposta : null;
}
