import crypto from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { conferirAssinaturaMeta, meta } from './meta';
import { ErroProvedor } from './provedor';

const SEGREDO = '0123456789abcdef0123456789abcdef';
const cfg = { phone_number_id: '111', access_token: 'EAAG-token-de-teste-bem-longo', app_secret: SEGREDO, verify_token: 'v' };
const assinar = (corpo: string, s = SEGREDO) => `sha256=${crypto.createHmac('sha256', s).update(corpo).digest('hex')}`;
const cab = (corpo: string, assinatura = assinar(corpo)) => new Headers({ 'x-hub-signature-256': assinatura });

function aviso(phoneId: string, mensagens: unknown[], statuses: unknown[] = []) {
  return JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: phoneId }, contacts: [{ wa_id: '5567999990000', profile: { name: 'Maria' } }], messages: mensagens, statuses } }] }],
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('Meta — assinatura do webhook', () => {
  it('aceita a certa e recusa corpo alterado, segredo errado e cabeçalho ausente/malformado', () => {
    const corpo = '{"a":1}';
    expect(() => conferirAssinaturaMeta(corpo, assinar(corpo), SEGREDO)).not.toThrow();
    expect(() => conferirAssinaturaMeta(corpo + ' ', assinar(corpo), SEGREDO)).toThrow();
    expect(() => conferirAssinaturaMeta(corpo, assinar(corpo, 'f'.repeat(32)), SEGREDO)).toThrow();
    expect(() => conferirAssinaturaMeta(corpo, null, SEGREDO)).toThrow();
    expect(() => conferirAssinaturaMeta(corpo, 'sha1=abc', SEGREDO)).toThrow(/malformado/);
    expect(() => conferirAssinaturaMeta(corpo, assinar(corpo), undefined)).toThrow();
  });
});

describe('Meta — tradução dos avisos', () => {
  it('mensagem de texto vira evento com nome do contato; mídia vira rótulo; status é registrado', () => {
    const corpo = aviso(
      '111',
      [
        { id: 'wamid.1', from: '5567999990000', timestamp: '1800000000', type: 'text', text: { body: 'Oi, quero orçamento' } },
        { id: 'wamid.2', from: '5567999990000', timestamp: '1800000001', type: 'image' },
      ],
      [{ id: 'wamid.saida', status: 'read', timestamp: '1800000002' }],
    );
    const ev = meta.lerWebhook(cfg, corpo, cab(corpo));
    expect(ev).toHaveLength(3);
    expect(ev[0]).toMatchObject({ tipo: 'mensagem', externoId: 'wamid.1', de: '5567999990000', nome: 'Maria', texto: 'Oi, quero orçamento' });
    expect(ev[1]).toMatchObject({ tipo: 'mensagem', texto: '📷 Foto', tipoMidia: 'image' });
    expect(ev[2]).toMatchObject({ tipo: 'status', externoId: 'wamid.saida', status: 'read' });
  });

  it('aviso de outro número do mesmo app e remetente estranho são ignorados', () => {
    const outro = aviso('999', [{ id: 'w', from: '5567999990000', type: 'text', text: { body: 'x' } }]);
    expect(meta.lerWebhook(cfg, outro, cab(outro))).toEqual([]);
    const estranho = aviso('111', [{ id: 'w', from: '../../etc', type: 'text', text: { body: 'x' } }]);
    expect(meta.lerWebhook(cfg, estranho, cab(estranho))).toEqual([]);
  });

  it('assinatura inválida lança antes de ler o corpo', () => {
    const corpo = aviso('111', []);
    expect(() => meta.lerWebhook(cfg, corpo, cab(corpo, assinar(corpo, 'e'.repeat(32))))).toThrow();
  });
});

describe('Meta — envio', () => {
  it('manda texto pelo phone number id e devolve o id da mensagem', async () => {
    let pedido: { url: string; corpo: Record<string, unknown>; auth: string } | undefined;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      pedido = { url, corpo: JSON.parse(String(init.body)), auth: (init.headers as Record<string, string>).Authorization ?? '' };
      return new Response(JSON.stringify({ messages: [{ id: 'wamid.novo' }] }), { status: 200 });
    });
    const r = await meta.enviarTexto(cfg, '5567999990000', 'Olá!');
    expect(r.externoId).toBe('wamid.novo');
    expect(pedido!.url).toMatch(/graph\.facebook\.com\/v\d+\.\d+\/111\/messages$/);
    expect(pedido!.auth).toBe(`Bearer ${cfg.access_token}`);
    expect(pedido!.corpo).toMatchObject({ messaging_product: 'whatsapp', to: '5567999990000', type: 'text', text: { body: 'Olá!' } });
  });

  it('fora da janela de 24 h vira erro explicado (não erro genérico)', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error: { code: 131047, message: 'Re-engagement message' } }), { status: 400 }));
    await expect(meta.enviarTexto(cfg, '5567999990000', 'Oi')).rejects.toMatchObject({ motivo: 'janela_fechada' });
    await expect(meta.enviarTexto(cfg, '5567999990000', 'Oi')).rejects.toBeInstanceOf(ErroProvedor);
  });
});
