import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { logger } from '@/lib/logger';
import { z } from 'zod';

/**
 * Confirmação de pagamento em MODO MOCK (somente desenvolvimento).
 *
 * Segurança:
 *  - Só funciona se NENHUM gateway tiver credenciais reais (= ambiente dev/mock).
 *    Em produção (com credenciais), o webhook real do gateway confirma — este
 *    endpoint fica desabilitado (retorna 403).
 *  - Exige usuário autenticado e dono da transação.
 *  - Usa service role apenas após essas verificações (update controlado).
 */

const schema = z.object({ transactionId: z.string().uuid() });

function modoMockAtivo(): boolean {
  // Nunca disponível em produção, independente das credenciais
  if (process.env.NODE_ENV === 'production') return false;
  // Se qualquer credencial de gateway estiver configurada, NÃO é modo mock
  return (
    !process.env.MP_ACCESS_TOKEN &&
    !process.env.PAGARME_SECRET_KEY &&
    !process.env.PAGBANK_TOKEN &&
    !process.env.STRIPE_SECRET_KEY
  );
}

export async function POST(req: NextRequest) {
  if (!modoMockAtivo()) {
    return NextResponse.json(
      { error: 'Indisponível: confirmação ocorre via webhook do gateway' },
      { status: 403 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
  }

  // Confirma que a transação pertence ao usuário (via client anon + RLS de SELECT)
  const { data: tx } = await supabase
    .from('transacoes')
    .select('id, status, user_id')
    .eq('id', parsed.data.transactionId)
    .single();

  if (!tx || tx.user_id !== user.id) {
    return NextResponse.json({ error: 'Transação não encontrada' }, { status: 404 });
  }
  if (tx.status === 'pago') {
    return NextResponse.json({ ok: true, alreadyPaid: true });
  }

  // Update controlado via service role (RLS de transacoes não tem policy de UPDATE
  // de propósito — só backend confirma pagamento). Trigger ativa o patrocínio.
  const admin = createAdminClient();
  const { error } = await admin
    .from('transacoes')
    .update({
      status: 'pago',
      pago_em: new Date().toISOString(),
      webhook_recebido_em: new Date().toISOString(),
    })
    .eq('id', tx.id);

  if (error) {
    logger.error('[mock-confirm] error', { code: error.code, message: error.message });
    return NextResponse.json({ error: 'Erro ao confirmar' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
