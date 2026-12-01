import { MercadoPagoGateway } from './providers/mercadopago';
import { PagarmeGateway } from './providers/pagarme';
import { PagBankGateway } from './providers/pagbank';
import { StripeGateway } from './providers/stripe';
import { PayPalGateway } from './providers/paypal';
import type { PaymentGateway, PaymentProvider } from './types';

export * from './types';

/**
 * Retorna o adapter correspondente ao provider escolhido.
 */
export function getPaymentGateway(provider: PaymentProvider): PaymentGateway {
  switch (provider) {
    case 'mercadopago':
      return new MercadoPagoGateway();
    case 'pagarme':
      return new PagarmeGateway();
    case 'pagbank':
      return new PagBankGateway();
    case 'stripe':
      return new StripeGateway();
    case 'paypal':
      return new PayPalGateway();
    default:
      throw new Error(`Provider desconhecido: ${provider}`);
  }
}

/**
 * Lista todos os gateways ativos (com credenciais válidas + fallback mock em dev).
 * Em desenvolvimento, retorna todos com modo mock.
 */
export function getAvailableProviders(): Array<{
  provider: PaymentProvider;
  displayName: string;
  methods: readonly string[];
  configured: boolean;
}> {
  return ([
    { gw: new MercadoPagoGateway(), envKey: 'MP_ACCESS_TOKEN' },
    { gw: new PagarmeGateway(), envKey: 'PAGARME_SECRET_KEY' },
    { gw: new PagBankGateway(), envKey: 'PAGBANK_TOKEN' },
    { gw: new StripeGateway(), envKey: 'STRIPE_SECRET_KEY' },
    { gw: new PayPalGateway(), envKey: 'PAYPAL_CLIENT_ID' },
  ]).map(({ gw, envKey }) => ({
    provider: gw.provider,
    displayName: gw.displayName,
    methods: gw.methodsSupported,
    configured: !!process.env[envKey],
  }));
}
