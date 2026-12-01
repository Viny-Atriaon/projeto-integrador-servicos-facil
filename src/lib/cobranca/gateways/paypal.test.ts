import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }));

import { paypal } from './paypal';
import type { Credenciais } from '../tipos';

const cred: Credenciais = { modo: 'sandbox', segredos: { client_id: 'cid', client_secret: 'csec', webhook_id: 'WH-1' } };

type Resposta = { status?: number; corpo: unknown };
/** fetch falso: responde por trecho de URL e guarda os pedidos */
function falso(rotas: Record<string, Resposta | ((corpo: unknown) => Resposta)>) {
  const pedidos: { url: string; corpo?: unknown; headers: Record<string, string> }[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const corpo = typeof init.body === 'string' && init.body.startsWith('{') ? JSON.parse(init.body) : init.body;
    pedidos.push({ url, corpo, headers: init.headers as Record<string, string> });
    const chave = Object.keys(rotas).find((k) => url.includes(k));
    if (!chave) return new Response('{}', { status: 404 });
    const r = rotas[chave]!;
    const { status = 200, corpo: resp } = typeof r === 'function' ? r(corpo) : r;
    return new Response(JSON.stringify(resp), { status });
  });
  return pedidos;
}
const TOKEN = { '/v1/oauth2/token': { corpo: { access_token: 'tok', expires_in: 32400 } } };

afterEach(() => vi.unstubAllGlobals());

describe('PayPal — criarAssinatura', () => {
  it('plano com ciclo de teste + regular em reais, assinatura com a nossa referência e link approve', async () => {
    const pedidos = falso({
      ...TOKEN,
      '/v1/catalogs/products?': { corpo: { products: [{ id: 'PROD-1', name: 'ServiçosFácil — pacotes' }] } },
      '/v1/billing/plans': { corpo: { id: 'P-1' } },
      '/v1/billing/subscriptions': { corpo: { id: 'I-SUB1', status: 'APPROVAL_PENDING', links: [{ rel: 'approve', href: 'https://www.sandbox.paypal.com/webapps/billing/subscriptions?ba_token=X' }] } },
    });
    const r = await paypal.criarAssinatura(cred, {
      assinaturaId: 'a1',
      cliente: { nome: 'F', email: 'f@x.com' },
      pacote: { nome: 'Pro', valor: 49.9, periodicidade: 'mensal' },
      forma: 'cartao',
      diasTeste: 7,
      urlRetorno: 'https://x/assinatura',
    });
    expect(r).toEqual({ externalId: 'I-SUB1', urlPagamento: expect.stringContaining('sandbox.paypal.com') });
    expect(pedidos[0]!.url).toBe('https://api-m.sandbox.paypal.com/v1/oauth2/token');
    const plano = pedidos.find((p) => p.url.endsWith('/v1/billing/plans'))!;
    expect(plano.headers['PayPal-Request-Id']).toBe('plano-a1');
    expect(plano.corpo).toMatchObject({
      product_id: 'PROD-1',
      billing_cycles: [
        { tenure_type: 'TRIAL', frequency: { interval_unit: 'DAY', interval_count: 7 } },
        { tenure_type: 'REGULAR', sequence: 2, pricing_scheme: { fixed_price: { value: '49.90', currency_code: 'BRL' } } },
      ],
    });
    const sub = pedidos.find((p) => p.url.endsWith('/v1/billing/subscriptions'))!;
    expect(sub.corpo).toMatchObject({ plan_id: 'P-1', custom_id: 'a1' });
  });
});

describe('PayPal — webhook', () => {
  const cab = (extra: Record<string, string> = {}) =>
    new Headers({
      'paypal-auth-algo': 'SHA256withRSA',
      'paypal-cert-url': 'https://api.sandbox.paypal.com/v1/notifications/certs/CERT-1',
      'paypal-transmission-id': 't1',
      'paypal-transmission-sig': 'sig',
      'paypal-transmission-time': '2026-11-15T10:00:00Z',
      ...extra,
    });
  const venda = JSON.stringify({ id: 'WH-EV1', event_type: 'PAYMENT.SALE.COMPLETED', resource: { id: 'SALE-1', billing_agreement_id: 'I-SUB1', amount: { total: '49.90' } } });

  it('só aceita quando a API do PayPal diz SUCCESS, mandando o nosso webhook_id', async () => {
    const pedidos = falso({ ...TOKEN, 'verify-webhook-signature': { corpo: { verification_status: 'SUCCESS' } } });
    const ev = await paypal.lerWebhook(cred, venda, cab());
    expect(ev).toMatchObject({ eventId: 'sale:SALE-1:paga', tipo: 'pagamento_confirmado', externalId: 'I-SUB1' });
    const v = pedidos.find((p) => p.url.includes('verify-webhook-signature'))!;
    expect(v.corpo).toMatchObject({ webhook_id: 'WH-1', transmission_id: 't1', webhook_event: { id: 'WH-EV1' } });
  });

  it('FAILURE, cabeçalho faltando e certificado fora do PayPal são recusados', async () => {
    falso({ ...TOKEN, 'verify-webhook-signature': { corpo: { verification_status: 'FAILURE' } } });
    await expect(paypal.lerWebhook(cred, venda, cab())).rejects.toThrow(/não confere/);
    const sem = cab();
    sem.delete('paypal-transmission-sig');
    await expect(paypal.lerWebhook(cred, venda, sem)).rejects.toThrow();
    await expect(paypal.lerWebhook(cred, venda, cab({ 'paypal-cert-url': 'https://paypal.com.atacante.io/cert' }))).rejects.toThrow(/cert_url/);
  });

  it('cancelamento, falha de pagamento e eventos sem efeito', async () => {
    falso({ ...TOKEN, 'verify-webhook-signature': { corpo: { verification_status: 'SUCCESS' } } });
    const ev = (event_type: string) => JSON.stringify({ id: 'WH-' + event_type, event_type, resource: { id: 'I-SUB1' } });
    expect((await paypal.lerWebhook(cred, ev('BILLING.SUBSCRIPTION.CANCELLED'), cab()))?.tipo).toBe('assinatura_cancelada');
    expect((await paypal.lerWebhook(cred, ev('BILLING.SUBSCRIPTION.PAYMENT.FAILED'), cab()))?.tipo).toBe('pagamento_falhou');
    expect(await paypal.lerWebhook(cred, ev('BILLING.SUBSCRIPTION.ACTIVATED'), cab())).toBeNull();
  });

  it('PayPal fora do ar ao conferir vira erro de serviço (5xx, ele reenvia)', async () => {
    falso({ ...TOKEN, 'verify-webhook-signature': { status: 503, corpo: { message: 'x' } } });
    await expect(paypal.lerWebhook(cred, venda, cab())).rejects.toMatchObject({ code: 'SERVICO_EXTERNO_INDISPONIVEL' });
  });
});

describe('PayPal — consultar e cancelar', () => {
  it('mapeia os status', async () => {
    falso({ ...TOKEN, '/v1/billing/subscriptions/I-A': { corpo: { id: 'I-A', status: 'ACTIVE' } }, '/v1/billing/subscriptions/I-C': { corpo: { id: 'I-C', status: 'CANCELLED' } } });
    expect(await paypal.consultar(cred, 'I-A')).toEqual({ status: 'ativa' });
    expect(await paypal.consultar(cred, 'I-C')).toEqual({ status: 'cancelada' });
  });

  it('cancelar assinatura nunca aprovada não falha', async () => {
    falso({ ...TOKEN, '/cancel': { status: 422, corpo: { name: 'UNPROCESSABLE_ENTITY' } }, '/v1/billing/subscriptions/I-P': { corpo: { id: 'I-P', status: 'APPROVAL_PENDING' } } });
    await expect(paypal.cancelar(cred, 'I-P')).resolves.toBeUndefined();
  });
});
