import type {
  PaymentGateway,
  CreatePaymentInput,
  CreatePaymentResult,
  WebhookEvent,
  PaymentStatus,
} from '../types';

/**
 * Adapter PayPal — Orders API v2
 * Docs: https://developer.paypal.com/docs/api/orders/v2/
 *
 * Variáveis necessárias:
 *  - PAYPAL_CLIENT_ID
 *  - PAYPAL_CLIENT_SECRET
 *  - PAYPAL_WEBHOOK_ID   (para verificação de assinatura)
 *  - PAYPAL_MODE         (sandbox | live — padrão: sandbox)
 */

const EVENT_STATUS_MAP: Record<string, PaymentStatus> = {
  'PAYMENT.CAPTURE.COMPLETED': 'pago',
  'PAYMENT.CAPTURE.DENIED': 'falhou',
  'PAYMENT.CAPTURE.REFUNDED': 'estornado',
  'CHECKOUT.ORDER.APPROVED': 'processando',
  'PAYMENT.CAPTURE.PENDING': 'processando',
};

export class PayPalGateway implements PaymentGateway {
  readonly provider = 'paypal' as const;
  readonly displayName = 'PayPal';
  readonly methodsSupported = ['cartao_credito'] as const;

  private get clientId() { return process.env.PAYPAL_CLIENT_ID ?? ''; }
  private get clientSecret() { return process.env.PAYPAL_CLIENT_SECRET ?? ''; }
  private get webhookId() { return process.env.PAYPAL_WEBHOOK_ID ?? ''; }
  private get baseUrl() {
    const mode = process.env.PAYPAL_MODE ?? 'sandbox';
    return mode === 'live'
      ? 'https://api-m.paypal.com'
      : 'https://api-m.sandbox.paypal.com';
  }
  private get hasCreds() { return this.clientId.length > 0 && this.clientSecret.length > 0; }

  private async getAccessToken(): Promise<string> {
    const credentials = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');
    const res = await fetch(`${this.baseUrl}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });
    if (!res.ok) throw new Error(`PayPal auth error: ${await res.text()}`);
    const data = await res.json() as { access_token: string };
    return data.access_token;
  }

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    if (!this.hasCreds) return this.mockPayment(input);

    const token = await this.getAccessToken();

    const order = {
      intent: 'CAPTURE',
      purchase_units: [
        {
          reference_id: input.transactionId,
          description: input.descricao.slice(0, 127),
          amount: {
            currency_code: 'BRL',
            value: input.valor.toFixed(2),
          },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            locale: 'pt-BR',
            return_url: input.successUrl,
            cancel_url: input.cancelUrl,
            brand_name: 'ServiçosFácil',
          },
        },
      },
    };

    const res = await fetch(`${this.baseUrl}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'PayPal-Request-Id': input.transactionId,
      },
      body: JSON.stringify(order),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`PayPal create order error: ${err}`);
    }

    const data = await res.json() as {
      id: string;
      links: Array<{ rel: string; href: string }>;
    };

    const approveLink = data.links.find(l => l.rel === 'payer-action')?.href
      ?? data.links.find(l => l.rel === 'approve')?.href;

    return {
      externalId: data.id,
      paymentUrl: approveLink,
      status: 'pendente',
      expiresAt: new Date(Date.now() + 3 * 3600 * 1000),
    };
  }

  async parseWebhook(headers: Record<string, string>, rawBody: string): Promise<WebhookEvent | null> {
    if (!this.hasCreds) return null;

    // Verifica assinatura chamando a API do PayPal
    if (this.webhookId) {
      const token = await this.getAccessToken().catch(() => null);
      if (token) {
        const verifyBody = {
          auth_algo: headers['paypal-auth-algo'],
          cert_url: headers['paypal-cert-url'],
          transmission_id: headers['paypal-transmission-id'],
          transmission_sig: headers['paypal-transmission-sig'],
          transmission_time: headers['paypal-transmission-time'],
          webhook_id: this.webhookId,
          webhook_event: JSON.parse(rawBody),
        };
        const res = await fetch(`${this.baseUrl}/v1/notifications/verify-webhook-signature`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(verifyBody),
        });
        if (res.ok) {
          const v = await res.json() as { verification_status: string };
          if (v.verification_status !== 'SUCCESS') {
            console.warn('[PayPal] webhook verification failed:', v.verification_status);
            return null;
          }
        }
      }
    }

    const event = JSON.parse(rawBody) as {
      id: string;
      event_type: string;
      resource: {
        id: string;
        supplementary_data?: { related_ids?: { order_id?: string } };
      };
    };

    const status = EVENT_STATUS_MAP[event.event_type];
    if (!status) return null;

    // O `resource.id` para CAPTURE events é o capture ID;
    // o order ID está em supplementary_data ou no resource pai.
    const orderId =
      event.resource.supplementary_data?.related_ids?.order_id ?? event.resource.id;

    return {
      externalEventId: event.id,
      externalPaymentId: orderId,
      status,
      rawPayload: event,
    };
  }

  async cancelPayment(externalId: string): Promise<boolean> {
    // Pedidos PayPal não aprovados expiram sozinhos em 3h;
    // capturados não podem ser cancelados (só estornados).
    if (!this.hasCreds) return true;
    try {
      const token = await this.getAccessToken();
      const res = await fetch(`${this.baseUrl}/v2/checkout/orders/${externalId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return false;
      const order = await res.json() as { status: string };
      return ['CREATED', 'SAVED', 'APPROVED', 'PAYER_ACTION_REQUIRED'].includes(order.status);
    } catch {
      return false;
    }
  }

  private mockPayment(input: CreatePaymentInput): CreatePaymentResult {
    return {
      externalId: `mock_pp_${input.transactionId}`,
      paymentUrl: `${input.successUrl}&mock=paypal`,
      status: 'pendente',
      expiresAt: new Date(Date.now() + 3600 * 1000),
    };
  }
}
