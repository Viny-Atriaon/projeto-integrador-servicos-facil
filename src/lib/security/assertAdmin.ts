import type { NextResponse } from 'next/server';
import { exigirAdminApi } from '@/lib/auth/acesso';

export interface AdminContext {
  userId: string;
}

/**
 * Guarda server-side das rotas de moderação (admin ou super admin, sempre com MFA — ADR-009).
 *
 *   const guard = await assertAdmin();
 *   if ('response' in guard) return guard.response;
 */
export async function assertAdmin(): Promise<{ ctx: AdminContext } | { response: NextResponse }> {
  const r = await exigirAdminApi('admin');
  if ('resposta' in r) return { response: r.resposta };
  return { ctx: { userId: r.userId } };
}
