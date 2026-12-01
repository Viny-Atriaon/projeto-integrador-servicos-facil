import crypto from 'crypto';
import type {
  PaymentGateway,
  CreatePaymentInput,
  CreatePaymentResult,
  WebhookEvent,
  PaymentStatus,
} from '../types';

/**
 * Adapter Mercado Pago
 * Docs: https://www.mercadopago.com.br/developers/pt/reference
 *
 * Variáveis necessárias:
 *  - MP_ACCESS_TOKEN  (produção ou teste)
 *  - MP_WEBHOOK_SECRET (opcional, mas recomendado)
 */

const MP_API = 'https://api.mercadopago.com';

const STATUS_MAP: Record<string, PaymentStatus> = {
  pending: 'pendente',
  in_process: 'processando',
  approved: 'pago',
  authorized: 'processando',
  rejected: 'falhou',
  cancelled: 'cancelado',
  refunded: 'estornado',
  charged_back: 'estornado',
};

export class MercadoPagoGateway implements PaymentGateway {
  readonly provider = 'mercadopago' as const;
  readonly displayName = 'Mercado Pago';
  readonly methodsSupported = ['pix', 'cartao_credito', 'boleto'] as const;

  private get token() {
    return process.env.MP_ACCESS_TOKEN ?? '';
  }

  private get hasCreds() {
    return this.token.length > 0;
  }

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    // Modo MOCK em desenvolvimento (sem credenciais)
    if (!this.hasCreds) {
      return this.mockPayment(input);
    }

    // Preference API (Checkout Pro) — método mais simples
    const body = {
      external_reference: input.transactionId,
      items: [
        {
          title: input.descricao,
          quantity: 1,
          unit_price: input.valor,
          currency_id: 'BRL',
        },
      ],
      payer: {
        name: input.cliente.nome,
        email: input.cliente.email,
      },
      back_urls: {
        success: input.successUrl,
        pending: input.successUrl,
        failure: input.cancelUrl,
      },
      auto_return: 'approved',
      notification_url: input.webhookUrl,
      statement_descriptor: 'ServicosFacil',
    };

    const res = await fetch(`${MP_API}/checkout/preferences`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.token}`,
        'X-Idempotency-Key': input.transactionId,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`MP create error: ${err}`);
    }

    const data = await res.json();

    return {
      externalId: data.id,
      paymentUrl: data.init_point,
      status: 'pendente',
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
    };
  }

  async parseWebhook(headers: Record<string, string>, rawBody: string): Promise<WebhookEvent | null> {
    const secret = process.env.MP_WEBHOOK_SECRET;

    // Em produção (com credenciais), exige secret configurado
    if (this.hasCreds && !secret) {
      console.error('[MP] MP_WEBHOOK_SECRET não configurado — rejeitando webhook por segurança');
      return null;
    }

    // Valida HMAC quando secret disponível
    if (secret) {
      const sigHeader = headers['x-signature'];
      if (!sigHeader) {
        console.warn('[MP] webhook sem header x-signature');
        return null;
      }
      const [tsPart, v1Part] = sigHeader.split(',');
      const ts = tsPart?.split('=')[1];
      const v1 = v1Part?.split('=')[1];
      const requestId = headers['x-request-id'] ?? '';
      const body = JSON.parse(rawBody);
      const dataId = body?.data?.id ?? '';
      const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
      const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
      if (expected !== v1) {
        console.warn('[MP] webhook signature inválida');
        return null;
      }
    }

    const body = JSON.parse(rawBody);
    if (body.type !== 'payment') return null;

    // Busca detalhes do pagamento
    const paymentId = body.data?.id;
    if (!paymentId || !this.hasCreds) return null;

    const res = await fetch(`${MP_API}/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${this.token}` },
    });
    if (!res.ok) return null;
    const payment = await res.json();

    return {
      externalEventId: `mp_${body.id ?? paymentId}`,
      externalPaymentId: String(paymentId),
      status: STATUS_MAP[payment.status] ?? 'pendente',
      rawPayload: payment,
    };
  }

  async cancelPayment(externalId: string): Promise<boolean> {
    if (!this.hasCreds) return true;
    const res = await fetch(`${MP_API}/v1/payments/${externalId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.token}` },
      body: JSON.stringify({ status: 'cancelled' }),
    });
    return res.ok;
  }

  /** Modo mock para dev sem credenciais — gera URL local que aprova após 3s */
  private mockPayment(input: CreatePaymentInput): CreatePaymentResult {
    return {
      externalId: `mock_mp_${input.transactionId}`,
      paymentUrl: `${input.successUrl}&mock=true`,
      status: 'pendente',
      expiresAt: new Date(Date.now() + 3600 * 1000),
    };
  }
}
