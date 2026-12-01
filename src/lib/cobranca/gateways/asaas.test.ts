import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }));

import { asaas } from './asaas';
import type { Credenciais } from '../tipos';

const cred: Credenciais = { modo: 'sandbox', segredos: { api_key: 'chave-teste', webhook_token: 'token-webhook' } };

afterEach(() => vi.unstubAllGlobals());

describe('Asaas — criarAssinatura', () => {
  it('cria cliente, assinatura e devolve o link da 1ª cobrança (sandbox)', async () => {
    const chamadas: { url: string; corpo?: unknown; chave?: string }[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      chamadas.push({ url, corpo: init.body ? JSON.parse(String(init.body)) : undefined, chave: (init.headers as Record<string, string>).access_token });
      const resposta = url.endsWith('/customers') ? { id: 'cus_1' } : url.endsWith('/subscriptions') ? { id: 'sub_1' } : { data: [{ invoiceUrl: 'https://sandbox.asaas.com/i/abc' }] };
      return new Response(JSON.stringify(resposta), { status: 200 });
    });
    const r = await asaas.criarAssinatura(cred, {
      assinaturaId: 'a1',
      cliente: { nome: 'Fulano', email: 'f@x.com', documento: '529.982.247-25' },
      pacote: { nome: 'Pro', valor: 49.9, periodicidade: 'mensal' },
      forma: 'pix',
      diasTeste: 0,
      urlRetorno: 'https://x/assinatura',
    });
    expect(r).toEqual({ externalId: 'sub_1', customerId: 'cus_1', urlPagamento: 'https://sandbox.asaas.com/i/abc' });
    expect(chamadas[0]!.url).toBe('https://api-sandbox.asaas.com/v3/customers');
    expect(chamadas[0]!.chave).toBe('chave-teste');
    expect(chamadas[1]!.corpo).toMatchObject({ customer: 'cus_1', billingType: 'PIX', value: 49.9, cycle: 'MONTHLY', externalReference: 'a1' });
  });

  it('exige CPF/CNPJ antes de chamar o Asaas', async () => {
    const espia = vi.fn();
    vi.stubGlobal('fetch', espia);
    await expect(
      asaas.criarAssinatura(cred, {
        assinaturaId: 'a1',
        cliente: { nome: 'F', email: 'f@x.com' },
        pacote: { nome: 'Pro', valor: 1, periodicidade: 'anual' },
        forma: 'boleto',
        diasTeste: 0,
        urlRetorno: 'x',
      }),
    ).rejects.toThrow(/CPF ou CNPJ/);
    expect(espia).not.toHaveBeenCalled();
  });
});

describe('Asaas — webhook', () => {
  const cab = (token?: string) => new Headers(token ? { 'asaas-access-token': token } : {});
  const corpo = (o: unknown) => JSON.stringify(o);

  it('recusa token errado ou ausente', async () => {
    await expect(asaas.lerWebhook(cred, corpo({ event: 'PAYMENT_RECEIVED' }), cab('outro'))).rejects.toThrow();
    await expect(asaas.lerWebhook(cred, corpo({ event: 'PAYMENT_RECEIVED' }), cab())).rejects.toThrow();
  });

  it('CONFIRMED e RECEIVED da mesma cobrança viram o MESMO evento (não estende duas vezes)', async () => {
    const base = { dateCreated: '2026-11-15 10:00:00', payment: { id: 'pay_9', subscription: 'sub_1', value: 49.9 } };
    const a = await asaas.lerWebhook(cred, corpo({ ...base, id: 'evt_1', event: 'PAYMENT_CONFIRMED' }), cab('token-webhook'));
    const b = await asaas.lerWebhook(cred, corpo({ ...base, id: 'evt_2', event: 'PAYMENT_RECEIVED' }), cab('token-webhook'));
    expect(a?.tipo).toBe('pagamento_confirmado');
    expect(a?.eventId).toBe(b?.eventId);
    expect(a?.externalId).toBe('sub_1');
  });

  it('atraso vira falha; exclusão da assinatura vira cancelamento; o resto é ignorado', async () => {
    const atraso = await asaas.lerWebhook(cred, corpo({ event: 'PAYMENT_OVERDUE', payment: { id: 'pay_9', subscription: 'sub_1' } }), cab('token-webhook'));
    expect(atraso?.tipo).toBe('pagamento_falhou');
    const fim = await asaas.lerWebhook(cred, corpo({ event: 'SUBSCRIPTION_DELETED', subscription: { id: 'sub_1' } }), cab('token-webhook'));
    expect(fim?.tipo).toBe('assinatura_cancelada');
    expect(await asaas.lerWebhook(cred, corpo({ event: 'PAYMENT_CREATED', payment: { id: 'p', subscription: 's' } }), cab('token-webhook'))).toBeNull();
    // cobrança avulsa (sem assinatura) não é deste webhook
    expect(await asaas.lerWebhook(cred, corpo({ event: 'PAYMENT_RECEIVED', payment: { id: 'p' } }), cab('token-webhook'))).toBeNull();
  });
});
