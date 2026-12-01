/**
 * POST /api/proposta/:token/vista — o cliente abriu a proposta (link compartilhado, sem login).
 * Só marca `visualizado_em` na primeira vez, pela função do banco que exige o token exato
 *. Token malformado = 204 sem tocar no banco (não revela se existe).
 */
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { logger } from '@/lib/logger';
import { requestIdDe } from '@/lib/api/erros';

type Params = { params: Promise<{ token: string }> };

export async function POST(req: NextRequest, props: Params) {
  const { token } = await props.params;
  if (!/^[0-9a-f]{32}$/.test(token)) return new NextResponse(null, { status: 204 });
  const supabase = await createClient();
  const { error } = await supabase.rpc('marcar_proposta_vista', { p_token: token });
  if (error) logger.warn('marcar proposta vista falhou', { requestId: requestIdDe(req), code: error.code });
  return new NextResponse(null, { status: 204 });
}
