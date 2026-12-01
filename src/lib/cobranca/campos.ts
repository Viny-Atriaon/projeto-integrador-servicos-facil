/**
 * Campos de conexão de cada gateway (super admin › Pagamentos). Fonte única para a tela e para a
 * validação do servidor. O segredo do webhook é obrigatório: sem ele o webhook não é aceito
 *.
 */
import type { IdGateway } from './tipos';

export interface CampoGateway {
  key: string;
  label: string;
  placeholder: string;
  /** lista fechada = vira seletor na tela */
  opcoes?: string[];
  opcional?: boolean;
}

const MODO: CampoGateway = { key: 'modo', label: 'Modo', placeholder: 'sandbox', opcoes: ['sandbox', 'producao'] };

export const CAMPOS_GATEWAY: Record<IdGateway, { nome: string; ajuda: string; campos: CampoGateway[] }> = {
  asaas: {
    nome: 'Asaas',
    ajuda:
      'Asaas › Integrações › Chave de API. Em Webhooks, cadastre a URL abaixo, marque os eventos de cobrança e de assinatura e invente um token de autenticação (cole o mesmo aqui).',
    campos: [
      MODO,
      { key: 'api_key', label: 'Chave da API', placeholder: '$aact_...' },
      { key: 'webhook_token', label: 'Token do webhook (você define)', placeholder: 'um texto longo e aleatório' },
    ],
  },
  stripe: {
    nome: 'Stripe',
    ajuda:
      'Stripe › Developers › API keys (sk_test_ no modo sandbox, sk_live_ em produção). Em Webhooks, crie um endpoint com a URL abaixo e os eventos invoice.paid, invoice.payment_failed, customer.subscription.deleted e checkout.session.expired; copie o "Signing secret". Só cartão (cobrança em reais).',
    campos: [
      MODO,
      { key: 'secret_key', label: 'Secret key', placeholder: 'sk_test_... ou sk_live_...' },
      { key: 'webhook_secret', label: 'Signing secret do webhook', placeholder: 'whsec_...' },
    ],
  },
  mercadopago: {
    nome: 'Mercado Pago',
    ajuda:
      'Mercado Pago Developers › Suas integrações › sua aplicação › Credenciais (no sandbox, as de teste). Em Webhooks › Configurar notificações, cole a URL abaixo, marque "Planos e assinaturas" (assinaturas e pagamentos recorrentes) e copie a "Assinatura secreta". Só cartão.',
    campos: [
      MODO,
      { key: 'access_token', label: 'Access token', placeholder: 'APP_USR-... ou TEST-...' },
      { key: 'webhook_secret', label: 'Assinatura secreta do webhook', placeholder: '...' },
    ],
  },
  paypal: {
    nome: 'PayPal',
    ajuda:
      'developer.paypal.com › Apps & Credentials (aba Sandbox ou Live, conforme o modo) › seu app: copie Client ID e Secret. No mesmo app, em Webhooks, adicione a URL abaixo com os eventos PAYMENT.SALE.COMPLETED e BILLING.SUBSCRIPTION.* e copie o Webhook ID.',
    campos: [
      MODO,
      { key: 'client_id', label: 'Client ID', placeholder: 'A...' },
      { key: 'client_secret', label: 'Client secret', placeholder: 'E...' },
      { key: 'webhook_id', label: 'Webhook ID', placeholder: '...' },
    ],
  },
  pagarme: {
    nome: 'Pagar.me',
    ajuda:
      'Pagar.me (dash v5) › Configurações › Chaves: copie a chave secreta (sk_test_ no sandbox). Em Webhooks, cadastre a URL abaixo com os eventos de fatura (invoice.*) e de assinatura (subscription.*). Se o painel oferecer autenticação básica, invente usuário e senha e cole aqui. Só boleto: o aviso é sempre conferido de volta na API do Pagar.me antes de mudar qualquer assinatura.',
    campos: [
      MODO,
      { key: 'secret_key', label: 'Chave secreta', placeholder: 'sk_test_... ou sk_...' },
      { key: 'webhook_usuario', label: 'Usuário do webhook (se usar autenticação básica)', placeholder: '...', opcional: true },
      { key: 'webhook_senha', label: 'Senha do webhook (se usar autenticação básica)', placeholder: '...', opcional: true },
    ],
  },
};

export function urlWebhook(base: string, id: IdGateway) {
  return `${base.replace(/\/+$/, '')}/api/webhooks/assinatura/${id}`;
}
