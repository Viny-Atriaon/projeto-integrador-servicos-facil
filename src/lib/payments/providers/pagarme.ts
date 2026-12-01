import crypto from 'crypto';
import type {
  PaymentGateway,
  CreatePaymentInput,
  CreatePaymentResult,
  WebhookEvent,
  PaymentStatus,
} from '../types';

/**
 * Adapter Pagar.me v5
 * Docs: https://docs.pagar.me/reference
 *
 * Variáveis necessárias:
 *  - PAGARME_SECRET_KEY (sk_test_xxx ou sk_live_xxx)
 *  - PAGARME_WEBHOOK_SECRET
 */

const PAGARME_API = 'https://api.pagar.me/core/v5';

const STATUS_MAP: Record<string, PaymentStatus> = {
  pending: 'pendente',
  processing: 'processando',
  paid: 'pago',
  authorized_pending_capture: 'processando',
  not_authorized: 'falhou',
  canceled: 'cancelado',
  refunded: 'estornado',
  voided: 'cancelado',
  failed: 'falhou',
  generated: 'pendente',
};

export class PagarmeGateway implements PaymentGateway {
  readonly provider = 'pagarme' as const;
  readonly displayName = 'Pagar.me';
  readonly methodsSupported = ['pix', 'cartao_credito', 'boleto'] as const;

  private get key() {
    return process.env.PAGARME_SECRET_KEY ?? '';
  }
  private get hasCreds() {
    return this.key.length > 0;
  }

  private get authHeader() {
    return 'Basic ' + Buffer.from(`${this.key}:`).toString('base64');
  }

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    if (!this.hasCreds) return this.mockPayment(input);

    const valorCentavos = Math.round(input.valor * 100);

    const paymentBlock: Record<string, unknown> = (() => {
      if (input.metodo === 'pix') {
        return {
          payment_method: 'pix',
          pix: { expires_in: 86400 },
        };
      } else if (input.metodo === 'boleto') {
        return {
          payment_method: 'boleto',
          boleto: {
            instructions: 'Pagar até a data de vencimento',
            due_at: new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString(),
          },
        };
      }
      // Cartão: usa link de pagamento (checkout hosted)
      return {
        payment_method: 'checkout',
        checkout: {
          expires_in: 1440,
          billing_address_editable: false,
          customer_editable: false,
          accepted_payment_methods: ['credit_card'],
          success_url: input.successUrl,
        },
      };
    })();

    const body = {
      code: input.transactionId,
      customer: {
        name: input.cliente.nome,
        email: input.cliente.email,
        type: 'individual',
        document: input.cliente.cpf ?? '00000000000',
        phones: input.cliente.telefone
          ? {
              mobile_phone: {
                country_code: '55',
                area_code: input.cliente.telefone.slice(0, 2),
                number: input.cliente.telefone.slice(2),
              },
            }
          : undefined,
      },
      items: [
        {
          amount: valorCentavos,
          description: input.descricao,
          quantity: 1,
          code: input.referenciaId ?? input.transactionId,
        },
      ],
      payments: [{ amount: valorCentavos, ...paymentBlock }],
      metadata: { transaction_id: input.transactionId },
    };

    const res = await fetch(`${PAGARME_API}/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: this.authHeader,
        'Idempotency-Key': input.transactionId,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Pagar.me create error: ${err}`);
    }

    const data = await res.json();
    const charge = data.charges?.[0];
    const transaction = charge?.last_transaction;

    return {
      externalId: data.id,
      paymentUrl: transaction?.url ?? transaction?.payment_url,
      pixCode: transaction?.qr_code,
      pixQrCodeBase64: transaction?.qr_code_url,
      boletoUrl: transaction?.pdf,
      status: STATUS_MAP[charge?.status] ?? 'pendente',
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
    };
  }

  async parseWebhook(headers: Record<string, string>, rawBody: string): Promise<WebhookEvent | null> {
    // Valida assinatura
    const secret = process.env.PAGARME_WEBHOOK_SECRET;
    if (secret) {
      const sig = headers['x-hub-signature'];
      if (sig) {
        const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
        if (sig !== expected) {
          console.warn('[Pagarme] webhook signature invalid');
          return null;
        }
      }
    }

    const event = JSON.parse(rawBody);
    if (!event.type?.startsWith('charge.') && !event.type?.startsWith('order.')) return null;

    const charge = event.data;
    return {
      externalEventId: `pagarme_${event.id}`,
      externalPaymentId: charge.order_id ?? charge.id,
      status: STATUS_MAP[charge.status] ?? 'pendente',
      rawPayload: event,
    };
  }

  async cancelPayment(externalId: string): Promise<boolean> {
    if (!this.hasCreds) return true;
    const res = await fetch(`${PAGARME_API}/orders/${externalId}/closed?status=canceled`, {
      method: 'PATCH',
      headers: { Authorization: this.authHeader },
    });
    return res.ok;
  }

  private mockPayment(input: CreatePaymentInput): CreatePaymentResult {
    return {
      externalId: `mock_pagarme_${input.transactionId}`,
      paymentUrl: `${input.successUrl}&mock=true`,
      pixCode: '00020126580014BR.GOV.BCB.PIX...mock',
      status: 'pendente',
      expiresAt: new Date(Date.now() + 3600 * 1000),
    };
  }
}
