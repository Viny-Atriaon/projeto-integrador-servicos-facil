import crypto from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }));

import { conferirAssinaturaMP, mercadopago } from './mercadopago';
import type { Credenciais } from '../tipos';

const SEGREDO = 'segredo-mp';
const cred: Credenciais = { modo: 'sandbox', segredos: { access_token: 'TEST-123', webhook_secret: SEGREDO } };

function assinatura(dataId: string | null, requestId: string | null, ts = '1800000000', segredo = SEGREDO) {
  let m = '';
  if (dataId) m += `id:${dataId.toLowerCase()};`;
  if (requestId) m += `request-id:${requestId};`;
  m += `ts:${ts};`;
  return `ts=${ts},v1=${crypto.createHmac('sha256', segredo).update(m).digest('hex')}`;
}

function aviso(tipo: string, dataId: string, opts: { assinar?: string } = {}) {
  const url = new URL(`https://x/api/webhooks/assinatura/mercadopago?data.id=${dataId}&type=${tipo}`);
  const cab = new Headers({ 'x-request-id': 'req-1', 'x-signature': opts.assinar ?? assinatura(dataId, 'req-1') });
  return { corpo: JSON.stringify({ type: tipo, data: { id: dataId } }), cab, url };
}

afterEach(() => vi.unstubAllGlobals());

describe('Mercado Pago — x-signature', () => {
  it('aceita certo, com id em minúsculo e com campo ausente fora do manifesto', () => {
    expect(() => conferirAssinaturaMP('ABC123', 'r', assinatura('ABC123', 'r'), SEGREDO)).not.toThrow();
    expect(() => conferirAssinaturaMP(null, 'r', assinatura(null, 'r'), SEGREDO)).not.toThrow();
  });
  it('recusa id trocado, segredo errado, malformado e sem segredo', () => {
    expect(() => conferirAssinaturaMP('outro', 'r', assinatura('abc', 'r'), SEGREDO)).toThrow();
    expect(() => conferirAssinaturaMP('abc', 'r', assinatura('abc', 'r', undefined, 'x'), SEGREDO)).toThrow();
    expect(() => conferirAssinaturaMP('abc', 'r', 'ts=1', SEGREDO)).toThrow(/malformado/);
    expect(() => conferirAssinaturaMP('abc', 'r', assinatura('abc', 'r'), undefined)).toThrow();
  });
});

describe('Mercado Pago — criarAssinatura', () => {
  it('cria preapproval pendente em reais com a nossa referência e devolve o init_point', async () => {
    let pedido: { url: string; corpo: Record<string, unknown>; headers: Record<string, string> } | undefined;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      pedido = { url, corpo: JSON.parse(String(init.body)), headers: init.headers as Record<string, string> };
      return new Response(JSON.stringify({ id: 'pre_1', status: 'pending', init_point: 'https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=pre_1' }), { status: 201 });
    });
    const r = await mercadopago.criarAssinatura(cred, {
      assinaturaId: 'a1',
      cliente: { nome: 'F', email: 'f@x.com' },
      pacote: { nome: 'Pro', valor: 49.9, periodicidade: 'anual' },
      forma: 'cartao',
      diasTeste: 0,
      urlRetorno: 'https://x/assinatura',
    });
    expect(r).toEqual({ externalId: 'pre_1', urlPagamento: expect.stringContaining('preapproval_id=pre_1') });
    expect(pedido!.url).toBe('https://api.mercadopago.com/preapproval');
    expect(pedido!.headers['X-Idempotency-Key']).toBe('assinatura-a1');
    expect(pedido!.corpo).toMatchObject({
      external_reference: 'a1',
      status: 'pending',
      auto_recurring: { frequency: 12, frequency_type: 'months', transaction_amount: 49.9, currency_id: 'BRL' },
    });
  });
});

describe('Mercado Pago — webhook (modelo puxar)', () => {
  it('pagamento recorrente aprovado: busca na API e confirma pela preapproval', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify({ id: 7001, preapproval_id: 'pre_1', transaction_amount: 49.9, payment: { id: 99, status: 'approved' } }), { status: 200 });
    });
    const a = aviso('subscription_authorized_payment', '7001');
    const ev = await mercadopago.lerWebhook(cred, a.corpo, a.cab, a.url);
    expect(urls).toEqual(['https://api.mercadopago.com/authorized_payments/7001']);
    expect(ev).toMatchObject({ eventId: 'ap:7001:paga', tipo: 'pagamento_confirmado', externalId: 'pre_1' });
  });

  it('o corpo do aviso não manda: quem decide é a API', async () => {
    // aviso diz "aprovado" mas a API diz recusado → falha
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ id: 7002, preapproval_id: 'pre_1', payment: { status: 'rejected' } }), { status: 200 }));
    const a = aviso('subscription_authorized_payment', '7002');
    expect((await mercadopago.lerWebhook(cred, a.corpo, a.cab, a.url))?.tipo).toBe('pagamento_falhou');
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ id: 7003, preapproval_id: 'pre_1', status: 'scheduled' }), { status: 200 }));
    const b = aviso('subscription_authorized_payment', '7003');
    expect(await mercadopago.lerWebhook(cred, b.corpo, b.cab, b.url)).toBeNull();
  });

  it('preapproval cancelada vira cancelamento; autorizada não muda nada', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ id: 'pre_1', status: 'cancelled' }), { status: 200 }));
    const a = aviso('subscription_preapproval', 'pre_1');
    expect(await mercadopago.lerWebhook(cred, a.corpo, a.cab, a.url)).toMatchObject({ tipo: 'assinatura_cancelada', externalId: 'pre_1' });
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ id: 'pre_1', status: 'authorized' }), { status: 200 }));
    expect(await mercadopago.lerWebhook(cred, a.corpo, a.cab, a.url)).toBeNull();
  });

  it('assinatura inválida lança sem consultar a API; API fora do ar vira erro de serviço (5xx)', async () => {
    const espia = vi.fn();
    vi.stubGlobal('fetch', espia);
    const a = aviso('subscription_preapproval', 'pre_1', { assinar: assinatura('pre_1', 'req-1', undefined, 'errado') });
    await expect(mercadopago.lerWebhook(cred, a.corpo, a.cab, a.url)).rejects.toThrow(/não confere/);
    expect(espia).not.toHaveBeenCalled();

    vi.stubGlobal('fetch', async () => new Response('{"message":"x"}', { status: 500 }));
    const b = aviso('subscription_preapproval', 'pre_1');
    await expect(mercadopago.lerWebhook(cred, b.corpo, b.cab, b.url)).rejects.toMatchObject({ code: 'SERVICO_EXTERNO_INDISPONIVEL' });
  });

  it('tópico payment avulso é ignorado', async () => {
    const espia = vi.fn();
    vi.stubGlobal('fetch', espia);
    const a = aviso('payment', '123');
    expect(await mercadopago.lerWebhook(cred, a.corpo, a.cab, a.url)).toBeNull();
    expect(espia).not.toHaveBeenCalled();
  });
});
