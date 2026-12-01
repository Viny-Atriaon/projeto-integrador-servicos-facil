/**
 * Tipos compartilhados pelos gateways de pagamento.
 * Cada adapter implementa PaymentGateway com a mesma interface.
 */

export type PaymentProvider = 'mercadopago' | 'pagarme' | 'pagbank' | 'stripe' | 'paypal';
export type PaymentMethod = 'pix' | 'boleto' | 'cartao_credito' | 'cartao_debito';
export type PaymentStatus =
  | 'pendente'
  | 'processando'
  | 'pago'
  | 'falhou'
  | 'cancelado'
  | 'estornado'
  | 'expirado';

export interface CreatePaymentInput {
  /** ID único da transação no nosso banco (idempotência) */
  transactionId: string;
  /** Valor em BRL */
  valor: number;
  /** Descrição que aparece pro cliente */
  descricao: string;
  /** Método solicitado */
  metodo: PaymentMethod;
  /** ID da entidade referenciada (patrocínio, boost) — usado por alguns gateways */
  referenciaId?: string;
  /** Dados do cliente */
  cliente: {
    id: string;
    nome: string;
    email: string;
    telefone?: string | null;
    cpf?: string | null;
  };
  /** URL absoluta de callback após pagamento */
  successUrl: string;
  cancelUrl: string;
  /** Webhook URL */
  webhookUrl: string;
}

export interface CreatePaymentResult {
  externalId: string;
  /** URL de checkout pra redirecionar o usuário (PIX QR ou Cartão form) */
  paymentUrl?: string;
  /** Para PIX inline: código copia-cola e QR base64 */
  pixCode?: string;
  pixQrCodeBase64?: string;
  /** Para Boleto: URL do PDF */
  boletoUrl?: string;
  status: PaymentStatus;
  /** Quando expira */
  expiresAt?: Date;
}

export interface WebhookEvent {
  externalEventId: string;
  externalPaymentId: string;
  status: PaymentStatus;
  rawPayload: unknown;
}

export interface PaymentGateway {
  readonly provider: PaymentProvider;
  readonly displayName: string;
  readonly methodsSupported: readonly PaymentMethod[];

  /**
   * Cria uma cobrança no gateway.
   * Em desenvolvimento: simula a transação se as credenciais não estiverem configuradas.
   */
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;

  /**
   * Recebe e processa um webhook do gateway.
   * Valida assinatura HMAC se houver.
   */
  parseWebhook(headers: Record<string, string>, rawBody: string): Promise<WebhookEvent | null>;

  /**
   * Cancela uma transação se ainda for possível.
   */
  cancelPayment(externalId: string): Promise<boolean>;
}
