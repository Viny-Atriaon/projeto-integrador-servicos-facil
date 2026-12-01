import crypto from 'crypto';
import type {
  PaymentGateway,
  CreatePaymentInput,
  CreatePaymentResult,
  WebhookEvent,
  PaymentStatus,
} from '../types';

/**
 * Adapter Stripe (Checkout Sessions)
 * Docs: https://docs.stripe.com/api/checkout/sessions
 *
 * Variáveis necessárias:
 *  - STRIPE_SECRET_KEY (sk_test_xxx ou sk_live_xxx)
 *  - STRIPE_WEBHOOK_SECRET (whsec_xxx)
 */

const STRIPE_API = 'https://api.stripe.com/v1';

const STATUS_MAP: Record<string, PaymentStatus> = {
  open: 'pendente',
  complete: 'pago',
  expired: 'expirado',
  unpaid: 'pendente',
  paid: 'pago',
  no_payment_required: 'pago',
};

export class StripeGateway implements PaymentGateway {
  readonly provider = 'stripe' as const;
  readonly displayName = 'Stripe';
  readonly methodsSupported = ['pix', 'cartao_credito'] as const;

  private get key() {
    return process.env.STRIPE_SECRET_KEY ?? '';
  }
  private get hasCreds() {
    return this.key.length > 0;
  }

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    if (!this.hasCreds) return this.mockPayment(input);

    const valorCentavos = Math.round(input.valor * 100);
    const paymentMethods = input.metodo === 'pix' ? ['pix'] : ['card'];

    const body = new URLSearchParams({
      mode: 'payment',
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      client_reference_id: input.transactionId,
      'customer_email': input.cliente.email,
      'line_items[0][price_data][currency]': 'brl',
      'line_items[0][price_data][product_data][name]': input.descricao,
      'line_items[0][price_data][unit_amount]': String(valorCentavos),
      'line_items[0][quantity]': '1',
      'metadata[transaction_id]': input.transactionId,
    });
    paymentMethods.forEach((m, i) => body.append(`payment_method_types[${i}]`, m));

    const res = await fetch(`${STRIPE_API}/checkout/sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.key}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': input.transactionId,
      },
      body,
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Stripe create error: ${err}`);
    }

    const data = await res.json();
    return {
      externalId: data.id,
      paymentUrl: data.url,
      status: STATUS_MAP[data.status] ?? 'pendente',
      expiresAt: data.expires_at ? new Date(data.expires_at * 1000) : undefined,
    };
  }

  async parseWebhook(headers: Record<string, string>, rawBody: string): Promise<WebhookEvent | null> {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;

    // Em produção (com credenciais), exige secret configurado
    if (this.hasCreds && !secret) {
      console.error('[Stripe] STRIPE_WEBHOOK_SECRET não configurado — rejeitando webhook por segurança');
      return null;
    }

    if (secret) {
      const sigHeader = headers['stripe-signature'];
      if (!sigHeader) {
        console.warn('[Stripe] webhook sem header stripe-signature');
        return null;
      }

      // Stripe assina: t=timestamp,v1=signature
      const parts = Object.fromEntries(sigHeader.split(',').map((p) => p.split('=')));
      const signedPayload = `${parts.t}.${rawBody}`;
      const expected = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');
      if (expected !== parts.v1) {
        console.warn('[Stripe] webhook signature inválida');
        return null;
      }
    }

    const event = JSON.parse(rawBody);
    if (!['checkout.session.completed', 'checkout.session.expired', 'payment_intent.succeeded', 'payment_intent.payment_failed'].includes(event.type)) {
      return null;
    }

    const session = event.data.object;
    const status: PaymentStatus =
      event.type === 'checkout.session.completed' ? 'pago'
      : event.type === 'checkout.session.expired' ? 'expirado'
      : event.type === 'payment_intent.payment_failed' ? 'falhou'
      : 'processando';

    return {
      externalEventId: event.id,
      externalPaymentId: session.id,
      status,
      rawPayload: event,
    };
  }

  async cancelPayment(externalId: string): Promise<boolean> {
    if (!this.hasCreds) return true;
    const res = await fetch(`${STRIPE_API}/checkout/sessions/${externalId}/expire`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.key}` },
    });
    return res.ok;
  }

  private mockPayment(input: CreatePaymentInput): CreatePaymentResult {
    return {
      externalId: `mock_stripe_${input.transactionId}`,
      paymentUrl: `${input.successUrl}&mock=true`,
      status: 'pendente',
      expiresAt: new Date(Date.now() + 3600 * 1000),
    };
  }
}
