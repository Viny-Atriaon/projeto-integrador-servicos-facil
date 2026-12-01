import crypto from 'crypto';
import type {
  PaymentGateway,
  CreatePaymentInput,
  CreatePaymentResult,
  WebhookEvent,
  PaymentStatus,
} from '../types';

/**
 * Adapter PagBank (API v4 - antigo PagSeguro)
 * Docs: https://dev.pagbank.uol.com.br/reference/checkout-pagbank
 *
 * Variáveis necessárias:
 *  - PAGBANK_TOKEN (Bearer token API v4)
 *  - PAGBANK_WEBHOOK_TOKEN (token de auth no webhook)
 */

const PAGBANK_API = 'https://sandbox.api.pagseguro.com'; // ou https://api.pagseguro.com em prod
const PAGBANK_API_PROD = 'https://api.pagseguro.com';

const STATUS_MAP: Record<string, PaymentStatus> = {
  AUTHORIZED: 'processando',
  PAID: 'pago',
  DECLINED: 'falhou',
  CANCELED: 'cancelado',
  IN_ANALYSIS: 'processando',
  WAITING: 'pendente',
};

export class PagBankGateway implements PaymentGateway {
  readonly provider = 'pagbank' as const;
  readonly displayName = 'PagBank';
  readonly methodsSupported = ['pix', 'cartao_credito', 'boleto'] as const;

  private get token() {
    return process.env.PAGBANK_TOKEN ?? '';
  }
  private get hasCreds() {
    return this.token.length > 0;
  }
  private get apiBase() {
    return process.env.PAGBANK_PRODUCTION === 'true' ? PAGBANK_API_PROD : PAGBANK_API;
  }

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    if (!this.hasCreds) return this.mockPayment(input);

    const valorCentavos = Math.round(input.valor * 100);

    const charge: Record<string, unknown> | null = (() => {
      if (input.metodo === 'pix') {
        return {
          reference_id: input.transactionId,
          amount: { value: valorCentavos, currency: 'BRL' },
          payment_method: {
            type: 'PIX',
            expiration_date: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
          },
        };
      } else if (input.metodo === 'boleto') {
        return {
          reference_id: input.transactionId,
          amount: { value: valorCentavos, currency: 'BRL' },
          payment_method: {
            type: 'BOLETO',
            boleto: {
              due_date: new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString().slice(0, 10),
              instruction_lines: { line_1: 'Pagamento processado para ServicosFacil' },
              holder: { name: input.cliente.nome, tax_id: input.cliente.cpf ?? '00000000000' },
            },
          },
        };
      }
      return null;
    })();

    // PIX/Boleto: cobrança direta
    if (charge) {
      const res = await fetch(`${this.apiBase}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.token}`,
          'x-idempotency-key': input.transactionId,
        },
        body: JSON.stringify({
          reference_id: input.transactionId,
          customer: { name: input.cliente.nome, email: input.cliente.email, tax_id: input.cliente.cpf ?? '00000000000' },
          items: [{ name: input.descricao, quantity: 1, unit_amount: valorCentavos }],
          charges: [charge],
          notification_urls: [input.webhookUrl],
        }),
      });

      if (!res.ok) {
        const err = await res.text();
        throw new Error(`PagBank create error: ${err}`);
      }

      const data = await res.json();
      const c = data.charges?.[0];
      const pixLink = c?.links?.find((l: { media?: string; href?: string }) => l.media === 'image/png');

      return {
        externalId: data.id,
        pixCode: c?.payment_method?.pix?.text,
        pixQrCodeBase64: pixLink?.href,
        boletoUrl: c?.payment_method?.boleto?.barcode,
        status: STATUS_MAP[c?.status] ?? 'pendente',
        expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
      };
    }

    // Cartão: checkout link
    const res = await fetch(`${this.apiBase}/checkouts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.token}`,
      },
      body: JSON.stringify({
        reference_id: input.transactionId,
        customer: { name: input.cliente.nome, email: input.cliente.email },
        items: [{ name: input.descricao, quantity: 1, unit_amount: valorCentavos }],
        redirect_url: input.successUrl,
        notification_urls: [input.webhookUrl],
        payment_methods: [{ type: 'CREDIT_CARD' }, { type: 'PIX' }],
      }),
    });

    if (!res.ok) throw new Error('PagBank checkout error');
    const data = await res.json();
    const payLink = data.links?.find((l: { rel?: string; href?: string }) => l.rel === 'PAY');

    return {
      externalId: data.id,
      paymentUrl: payLink?.href,
      status: 'pendente',
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
    };
  }

  async parseWebhook(headers: Record<string, string>, rawBody: string): Promise<WebhookEvent | null> {
    // PagBank usa autenticação via token customizado
    const expectedToken = process.env.PAGBANK_WEBHOOK_TOKEN;
    if (expectedToken && headers['x-authenticity-token'] !== expectedToken) {
      console.warn('[PagBank] webhook auth invalid');
      return null;
    }

    const event = JSON.parse(rawBody);
    const charge = event.charges?.[0] ?? event;
    if (!charge?.id) return null;

    return {
      externalEventId: `pagbank_${charge.id}_${charge.status}`,
      externalPaymentId: event.id ?? charge.id,
      status: STATUS_MAP[charge.status] ?? 'pendente',
      rawPayload: event,
    };
  }

  async cancelPayment(externalId: string): Promise<boolean> {
    if (!this.hasCreds) return true;
    const res = await fetch(`${this.apiBase}/orders/${externalId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.token}` },
    });
    return res.ok;
  }

  private mockPayment(input: CreatePaymentInput): CreatePaymentResult {
    return {
      externalId: `mock_pagbank_${input.transactionId}`,
      paymentUrl: `${input.successUrl}&mock=true`,
      pixCode: '00020126580014BR.GOV.BCB.PIX...pagbank-mock',
      status: 'pendente',
      expiresAt: new Date(Date.now() + 3600 * 1000),
    };
  }
}
