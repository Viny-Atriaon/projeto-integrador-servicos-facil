import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }));

import { pagarme } from './pagarme';
import type { Credenciais } from '../tipos';

const cred: Credenciais = { modo: 'sandbox', segredos: { secret_key: 'sk_test_abc' } };
const comAuth: Credenciais = { modo: 'sandbox', segredos: { secret_key: 'sk_test_abc', webhook_usuario: 'u', webhook_senha: 'senha-longa' } };

function falso(rotas: Record<string, { status?: number; corpo: unknown }>) {
  const pedidos: { url: string; metodo?: string; corpo?: unknown; headers: Record<string, string> }[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    pedidos.push({ url, metodo: init.method, corpo: init.body ? JSON.parse(String(init.body)) : undefined, headers: init.headers as Record<string, string> });
    const chave = Object.keys(rotas).find((k) => url.includes(k));
    if (!chave) return new Response('{}', { status: 404 });
    return new Response(JSON.stringify(rotas[chave]!.corpo), { status: rotas[chave]!.status ?? 200 });
  });
  return pedidos;
}

afterEach(() => vi.unstubAllGlobals());

describe('Pagar.me — criarAssinatura', () => {
  it('assinatura avulsa no boleto, em centavos, com a nossa referência e o link do boleto', async () => {
    const pedidos = falso({
      '/subscriptions': { corpo: { id: 'sub_1', status: 'active' } },
      '/invoices?': { corpo: { data: [{ id: 'in_1', charge: { id: 'ch_1', last_transaction: { pdf: 'https://api.pagar.me/boleto/pdf' } } }] } },
    });
    const r = await pagarme.criarAssinatura(cred, {
      assinaturaId: 'a1',
      cliente: { nome: 'Fulano', email: 'f@x.com', documento: '529.982.247-25' },
      pacote: { nome: 'Pro', valor: 49.9, periodicidade: 'mensal' },
      forma: 'boleto',
      diasTeste: 0,
      urlRetorno: 'x',
    });
    expect(r).toEqual({ externalId: 'sub_1', urlPagamento: 'https://api.pagar.me/boleto/pdf' });
    expect(pedidos[0]!.headers.Authorization).toBe(`Basic ${Buffer.from('sk_test_abc:').toString('base64')}`);
    expect(pedidos[0]!.corpo).toMatchObject({
      code: 'a1',
      payment_method: 'boleto',
      interval: 'month',
      customer: { document: '52998224725', document_type: 'CPF', type: 'individual' },
      items: [{ pricing_scheme: { price: 4990 } }],
      metadata: { assinatura_id: 'a1' },
    });
  });

  it('exige CPF/CNPJ e recusa chave de produção no sandbox', async () => {
    const espia = vi.fn();
    vi.stubGlobal('fetch', espia);
    await expect(
      pagarme.criarAssinatura(cred, { assinaturaId: 'a', cliente: { nome: 'F', email: 'f@x' }, pacote: { nome: 'P', valor: 1, periodicidade: 'mensal' }, forma: 'boleto', diasTeste: 0, urlRetorno: 'x' }),
    ).rejects.toThrow(/CPF ou CNPJ/);
    expect((await pagarme.testarConexao({ modo: 'sandbox', segredos: { secret_key: 'sk_live' } })).ok).toBe(false);
    expect(espia).not.toHaveBeenCalled();
  });
});

describe('Pagar.me — webhook (modelo puxar)', () => {
  const aviso = (type: string, id: string) => JSON.stringify({ id: 'hook_1', type, data: { id, status: 'paid' } });

  it('fatura paga na API vira pagamento com fim do ciclo', async () => {
    falso({ '/invoices/in_1': { corpo: { id: 'in_1', status: 'paid', subscription: { id: 'sub_1' }, cycle: { end_at: '2026-12-15T23:59:59Z' }, amount: 4990 } } });
    const ev = await pagarme.lerWebhook(cred, aviso('invoice.paid', 'in_1'), new Headers());
    expect(ev).toMatchObject({ eventId: 'inv:in_1:paga', tipo: 'pagamento_confirmado', externalId: 'sub_1' });
    expect(ev?.periodoFim?.toISOString()).toBe('2026-12-15T23:59:59.000Z');
  });

  it('o corpo não manda: aviso "paid" com fatura pendente na API não libera nada', async () => {
    falso({ '/invoices/in_2': { corpo: { id: 'in_2', status: 'pending', subscription: { id: 'sub_1' } } } });
    expect(await pagarme.lerWebhook(cred, aviso('invoice.paid', 'in_2'), new Headers())).toBeNull();
  });

  it('assinatura cancelada na API vira cancelamento', async () => {
    falso({ '/subscriptions/sub_1': { corpo: { id: 'sub_1', status: 'canceled' } } });
    expect((await pagarme.lerWebhook(cred, aviso('subscription.canceled', 'sub_1'), new Headers()))?.tipo).toBe('assinatura_cancelada');
  });

  it('com autenticação básica configurada, exige o cabeçalho certo', async () => {
    const espia = vi.fn();
    vi.stubGlobal('fetch', espia);
    await expect(pagarme.lerWebhook(comAuth, aviso('invoice.paid', 'in_1'), new Headers())).rejects.toThrow();
    await expect(pagarme.lerWebhook(comAuth, aviso('invoice.paid', 'in_1'), new Headers({ authorization: 'Basic ' + Buffer.from('u:errada').toString('base64') }))).rejects.toThrow();
    expect(espia).not.toHaveBeenCalled();
    falso({ '/invoices/in_1': { corpo: { id: 'in_1', status: 'paid', subscription: { id: 'sub_1' } } } });
    const ok = new Headers({ authorization: 'Basic ' + Buffer.from('u:senha-longa').toString('base64') });
    expect((await pagarme.lerWebhook(comAuth, aviso('invoice.paid', 'in_1'), ok))?.tipo).toBe('pagamento_confirmado');
  });

  it('API fora do ar = erro de serviço (5xx); id malformado e charge.* ignorados', async () => {
    falso({ '/invoices/': { status: 500, corpo: {} } });
    await expect(pagarme.lerWebhook(cred, aviso('invoice.paid', 'in_9'), new Headers())).rejects.toMatchObject({ code: 'SERVICO_EXTERNO_INDISPONIVEL' });
    expect(await pagarme.lerWebhook(cred, aviso('invoice.paid', '../x'), new Headers())).toBeNull();
    expect(await pagarme.lerWebhook(cred, aviso('charge.paid', 'ch_1'), new Headers())).toBeNull();
  });
});
