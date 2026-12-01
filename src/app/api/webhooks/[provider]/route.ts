import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPaymentGateway, type PaymentProvider } from '@/lib/payments';
import { logger } from '@/lib/logger';
import type { Json, TablesUpdate } from '@/types/database';

const VALID_PROVIDERS = ['mercadopago', 'pagarme', 'pagbank', 'stripe', 'paypal'] as const;

/**
 * Webhook universal — recebe eventos de todos os gateways.
 * URL: /api/webhooks/mercadopago, /api/webhooks/pagarme, etc.
 */
function isValidProvider(p: string): p is PaymentProvider {
  return (VALID_PROVIDERS as readonly string[]).includes(p);
}

export async function POST(req: NextRequest, props: { params: Promise<{ provider: string }> }) {
  const params = await props.params;
  const provider = params.provider;
  if (!isValidProvider(provider)) {
    return NextResponse.json({ error: 'Provider inválido' }, { status: 404 });
  }

  const rawBody = await req.text();
  const headers: Record<string, string> = {};
  req.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });

  const gateway = getPaymentGateway(provider);
  let event;
  try {
    event = await gateway.parseWebhook(headers, rawBody);
  } catch (err) {
    logger.error(`[webhook ${provider}] parse error`, { message: err instanceof Error ? err.message : String(err) });
    return NextResponse.json({ error: 'parse error' }, { status: 400 });
  }

  if (!event) {
    // Pode ser evento que ignoramos ou signature inválida
    return NextResponse.json({ ok: true });
  }

  const admin = createAdminClient();

  // Idempotência via tabela webhook_events
  const { data: existing } = await admin
    .from('webhook_events')
    .select('id, processado')
    .eq('provider', provider)
    .eq('external_event_id', event.externalEventId)
    .maybeSingle();

  if (existing?.processado) {
    return NextResponse.json({ ok: true, duplicated: true });
  }

  await admin.from('webhook_events').upsert(
    {
      provider,
      external_event_id: event.externalEventId,
      evento_tipo: event.status,
      payload: event.rawPayload as Json,
      signature_valid: true,
      processado: false,
    },
    { onConflict: 'provider,external_event_id' }
  );

  // Atualiza a transação correspondente
  const updates: TablesUpdate<'transacoes'> = {
    status: event.status,
    webhook_payload: event.rawPayload as Json,
    webhook_recebido_em: new Date().toISOString(),
  };
  if (event.status === 'pago') updates.pago_em = new Date().toISOString();
  if (event.status === 'cancelado') updates.cancelado_em = new Date().toISOString();

  const { error: updErr } = await admin
    .from('transacoes')
    .update(updates)
    .eq('provider', provider)
    .eq('external_id', event.externalPaymentId);

  if (updErr) {
    logger.error(`[webhook ${provider}] update error`, { code: updErr.code, message: updErr.message });
    return NextResponse.json({ error: 'update error' }, { status: 500 });
  }

  // Marca webhook como processado
  await admin
    .from('webhook_events')
    .update({ processado: true, processado_em: new Date().toISOString() })
    .eq('provider', provider)
    .eq('external_event_id', event.externalEventId);

  return NextResponse.json({ ok: true });
}
