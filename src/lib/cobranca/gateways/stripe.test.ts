import crypto from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }));

import { conferirAssinaturaStripe, formulario, stripe } from './stripe';
import type { Credenciais } from '../tipos';

const SEGREDO = 'whsec_teste';
const cred: Credenciais = { modo: 'sandbox', segredos: { secret_key: 'sk_test_abc', webhook_secret: SEGREDO } };

function assinar(corpo: string, t = Math.floor(Date.now() / 1000), segredo = SEGREDO) {
  const v1 = crypto.createHmac('sha256', segredo).update(`${t}.${corpo}`).digest('hex');
  return `t=${t},v1=${v1}`;
}
const cab = (corpo: string, assinatura = assinar(corpo)) => new Headers({ 'stripe-signature': assinatura });

afterEach(() => vi.unstubAllGlobals());

describe('Stripe — formulário', () => {
  it('codifica objeto aninhado e lista no formato do Stripe', () => {
    const s = decodeURIComponent(formulario({ a: 1, b: { c: 'x y' }, l: [{ q: 1 }], n: undefined }).join('&'));
    expect(s).toBe('a=1&b[c]=x y&l[0][q]=1');
  });
});

describe('Stripe — assinatura do webhook', () => {
  const corpo = '{"id":"evt_1"}';

  it('aceita assinatura certa e uma entre várias v1 (troca de segredo)', () => {
    const t = Math.floor(Date.now() / 1000);
    expect(() => conferirAssinaturaStripe(corpo, assinar(corpo, t), SEGREDO)).not.toThrow();
    const ok = assinar(corpo, t).split(',')[1];
    expect(() => conferirAssinaturaStripe(corpo, `t=${t},v1=${'0'.repeat(64)},${ok}`, SEGREDO)).not.toThrow();
  });

  it('recusa corpo alterado, segredo errado, só v0, sem cabeçalho e carimbo velho', () => {
    expect(() => conferirAssinaturaStripe(corpo + ' ', assinar(corpo), SEGREDO)).toThrow();
    expect(() => conferirAssinaturaStripe(corpo, assinar(corpo, undefined, 'outro'), SEGREDO)).toThrow();
    const t = Math.floor(Date.now() / 1000);
    const v0 = crypto.createHmac('sha256', SEGREDO).update(`${t}.${corpo}`).digest('hex');
    expect(() => conferirAssinaturaStripe(corpo, `t=${t},v0=${v0}`, SEGREDO)).toThrow(/malformado/);
    expect(() => conferirAssinaturaStripe(corpo, null, SEGREDO)).toThrow();
    expect(() => conferirAssinaturaStripe(corpo, assinar(corpo), undefined)).toThrow();
    expect(() => conferirAssinaturaStripe(corpo, assinar(corpo, t - 301), SEGREDO)).toThrow(/janela/);
  });
});

describe('Stripe — criarAssinatura', () => {
  it('abre Checkout em modo assinatura, em reais, com a nossa referência e idempotência', async () => {
    let pedido: { url: string; corpo: string; headers: Record<string, string> } | undefined;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      pedido = { url, corpo: String(init.body), headers: init.headers as Record<string, string> };
      return new Response(JSON.stringify({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' }), { status: 200 });
    });
    const r = await stripe.criarAssinatura(cred, {
      assinaturaId: '11111111-2222-3333-4444-555555555555',
      cliente: { nome: 'Fulano', email: 'f@x.com' },
      pacote: { nome: 'Pro', valor: 49.9, periodicidade: 'anual' },
      forma: 'cartao',
      diasTeste: 7,
      urlRetorno: 'https://x/assinatura?retorno=1',
    });
    expect(r).toEqual({ externalId: 'cs_test_1', customerId: undefined, urlPagamento: 'https://checkout.stripe.com/c/pay/cs_test_1' });
    expect(pedido!.url).toBe('https://api.stripe.com/v1/checkout/sessions');
    expect(pedido!.headers.Authorization).toBe('Bearer sk_test_abc');
    expect(pedido!.headers['Idempotency-Key']).toBe('checkout-11111111-2222-3333-4444-555555555555');
    const corpo = decodeURIComponent(pedido!.corpo);
    expect(corpo).toContain('mode=subscription');
    expect(corpo).toContain('line_items[0][price_data][currency]=brl');
    expect(corpo).toContain('line_items[0][price_data][unit_amount]=4990');
    expect(corpo).toContain('line_items[0][price_data][recurring][interval]=year');
    expect(corpo).toContain('subscription_data[metadata][assinatura_id]=11111111-2222-3333-4444-555555555555');
    expect(corpo).toContain('subscription_data[trial_period_days]=7');
  });

  it('recusa chave de produção no modo sandbox sem chamar o Stripe', async () => {
    const espia = vi.fn();
    vi.stubGlobal('fetch', espia);
    const r = await stripe.testarConexao({ modo: 'sandbox', segredos: { secret_key: 'sk_live_x' } });
    expect(r.ok).toBe(false);
    expect(espia).not.toHaveBeenCalled();
  });
});

describe('Stripe — eventos', () => {
  const ev = (type: string, object: unknown, livemode = false) => JSON.stringify({ id: 'evt_1', type, created: 1_800_000_000, livemode, data: { object } });

  it('invoice.paid (formato novo e antigo) vira pagamento com referência e fim do período', async () => {
    const novo = ev('invoice.paid', {
      id: 'in_1',
      amount_paid: 4990,
      parent: { subscription_details: { subscription: 'sub_1', metadata: { assinatura_id: 'a-1' } } },
      lines: { data: [{ period: { end: 1_802_592_000 } }] },
    });
    const a = await stripe.lerWebhook(cred, novo, cab(novo));
    expect(a).toMatchObject({ eventId: 'inv:in_1:paga', tipo: 'pagamento_confirmado', externalId: 'sub_1', assinaturaId: 'a-1' });
    expect(a?.periodoFim?.getTime()).toBe(1_802_592_000_000);

    const antigo = ev('invoice.paid', { id: 'in_2', amount_paid: 100, subscription: 'sub_2', subscription_details: { metadata: { assinatura_id: 'a-2' } } });
    expect(await stripe.lerWebhook(cred, antigo, cab(antigo))).toMatchObject({ externalId: 'sub_2', assinaturaId: 'a-2' });
  });

  it('fatura zerada (início do teste), fatura avulsa e evento de produção no sandbox são ignorados', async () => {
    const zerada = ev('invoice.paid', { id: 'in_3', amount_paid: 0, subscription: 'sub_1' });
    expect(await stripe.lerWebhook(cred, zerada, cab(zerada))).toBeNull();
    const avulsa = ev('invoice.paid', { id: 'in_4', amount_paid: 100 });
    expect(await stripe.lerWebhook(cred, avulsa, cab(avulsa))).toBeNull();
    const producao = ev('invoice.paid', { id: 'in_5', amount_paid: 100, subscription: 'sub_1' }, true);
    expect(await stripe.lerWebhook(cred, producao, cab(producao))).toBeNull();
  });

  it('falha, cancelamento e checkout expirado', async () => {
    const falha = ev('invoice.payment_failed', { id: 'in_6', subscription: 'sub_1' });
    expect((await stripe.lerWebhook(cred, falha, cab(falha)))?.tipo).toBe('pagamento_falhou');
    const fim = ev('customer.subscription.deleted', { id: 'sub_1', status: 'canceled', metadata: { assinatura_id: 'a-1' } });
    expect(await stripe.lerWebhook(cred, fim, cab(fim))).toMatchObject({ tipo: 'assinatura_cancelada', externalId: 'sub_1', assinaturaId: 'a-1' });
    const expirou = ev('checkout.session.expired', { id: 'cs_test_9' });
    expect(await stripe.lerWebhook(cred, expirou, cab(expirou))).toMatchObject({ tipo: 'assinatura_cancelada', externalId: 'cs_test_9' });
  });

  it('assinatura inválida lança antes de ler o corpo', async () => {
    const corpo = ev('invoice.paid', { id: 'in_1', amount_paid: 1, subscription: 'sub_1' });
    await expect(stripe.lerWebhook(cred, corpo, cab(corpo, 't=1,v1=' + 'a'.repeat(64)))).rejects.toThrow();
  });
});

describe('Stripe — consultar', () => {
  it('teste grátis não informa fim de período (reconciliação não inventa pagamento)', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ id: 'sub_1', status: 'trialing', current_period_end: 1_900_000_000 }), { status: 200 }));
    expect(await stripe.consultar(cred, 'sub_1')).toEqual({ status: 'ativa' });
  });

  it('sessão concluída consulta a assinatura dela; sessão expirada = cancelada', async () => {
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.includes('/checkout/sessions/')) return new Response(JSON.stringify({ id: 'cs_1', status: 'complete', subscription: 'sub_1' }), { status: 200 });
      return new Response(JSON.stringify({ id: 'sub_1', status: 'active', items: { data: [{ current_period_end: 1_900_000_000 }] } }), { status: 200 });
    });
    const s = await stripe.consultar(cred, 'cs_1');
    expect(s.status).toBe('ativa');
    expect(s.periodoFim?.getTime()).toBe(1_900_000_000_000);
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ id: 'cs_2', status: 'expired' }), { status: 200 }));
    expect(await stripe.consultar(cred, 'cs_2')).toEqual({ status: 'cancelada' });
  });

  it('marca cs_ como provisório', () => {
    expect(stripe.idProvisorio?.('cs_test_1')).toBe(true);
    expect(stripe.idProvisorio?.('sub_1')).toBe(false);
  });
});
