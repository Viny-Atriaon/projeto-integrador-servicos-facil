import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }));

const requisicao = vi.fn();
vi.mock('@/lib/http/requisicao-externa', () => ({
  ErroDestino: class ErroDestino extends Error {},
  requisicaoExterna: (...a: unknown[]) => requisicao(...a),
}));

import { evolution, qrEvolution } from './evolution';

const cfg = { url: 'https://evo.exemplo.com', api_key: 'chave-de-teste', instancia: 'loja', webhook_token: 'segredo-webhook' };
const url = (t?: string) => new URL(`https://servico.atriaon.com.br/api/webhooks/whatsapp/id${t ? `?t=${t}` : ''}`);
const aviso = (data: unknown, extra: Record<string, unknown> = {}) => JSON.stringify({ event: 'messages.upsert', instance: 'loja', data, ...extra });

// mockClear + implementação padrão (no Vitest 4, mockReset no beforeEach faz a exceção lançada pelo
// mock reprovar o teste mesmo quando o código a trata)
beforeEach(() => {
  requisicao.mockClear();
  requisicao.mockImplementation(async () => ({ status: 200, corpo: '{}' }));
});

describe('Evolution — webhook', () => {
  const msg = { key: { remoteJid: '5567999990000@s.whatsapp.net', fromMe: false, id: 'ABC' }, pushName: 'João', message: { conversation: 'Bom dia' }, messageType: 'conversation', messageTimestamp: 1800000000 };

  it('exige o token da URL (tempo constante)', () => {
    expect(() => evolution.lerWebhook(cfg, aviso(msg), new Headers(), url())).toThrow();
    expect(() => evolution.lerWebhook(cfg, aviso(msg), new Headers(), url('errado'))).toThrow();
    expect(evolution.lerWebhook(cfg, aviso(msg), new Headers(), url('segredo-webhook'))[0]).toMatchObject({ de: '5567999990000', nome: 'João', texto: 'Bom dia', externoId: 'ABC' });
  });

  it('ignora grupo, mensagem do próprio número, outra instância e outros eventos', () => {
    const ok = url('segredo-webhook');
    expect(evolution.lerWebhook(cfg, aviso({ ...msg, key: { ...msg.key, remoteJid: '123@g.us' } }), new Headers(), ok)).toEqual([]);
    expect(evolution.lerWebhook(cfg, aviso({ ...msg, key: { ...msg.key, fromMe: true } }), new Headers(), ok)).toEqual([]);
    expect(evolution.lerWebhook(cfg, aviso(msg, { instance: 'outra' }), new Headers(), ok)).toEqual([]);
    expect(evolution.lerWebhook(cfg, aviso(msg, { event: 'connection.update' }), new Headers(), ok)).toEqual([]);
  });

  it('mídia vira rótulo; legenda vira texto', () => {
    const ok = url('segredo-webhook');
    expect(evolution.lerWebhook(cfg, aviso({ ...msg, message: {}, messageType: 'audioMessage' }), new Headers(), ok)[0]).toMatchObject({ texto: '🎤 Áudio' });
    expect(evolution.lerWebhook(cfg, aviso({ ...msg, message: { imageMessage: { caption: 'olha' } }, messageType: 'imageMessage' }), new Headers(), ok)[0]).toMatchObject({ texto: 'olha' });
  });
});

describe('Evolution — chamadas', () => {
  it('envia texto com a chave no cabeçalho apikey pela requisição protegida', async () => {
    requisicao.mockResolvedValue({ status: 201, corpo: JSON.stringify({ key: { id: 'XYZ' } }) });
    const r = await evolution.enviarTexto(cfg, '5567999990000', 'Oi');
    expect(r.externoId).toBe('XYZ');
    const [u, op] = requisicao.mock.calls[0] as [string, { cabecalhos: Record<string, string>; corpo: string }];
    expect(u).toBe('https://evo.exemplo.com/message/sendText/loja');
    expect(op.cabecalhos.apikey).toBe('chave-de-teste');
    expect(JSON.parse(op.corpo)).toEqual({ number: '5567999990000', text: 'Oi' });
  });

  it('QR só aceita imagem base64 de verdade', async () => {
    requisicao.mockResolvedValue({ status: 200, corpo: JSON.stringify({ base64: 'javascript:alert(1)', pairingCode: 'ABCD-1234' }) });
    expect(await qrEvolution(cfg)).toEqual({ imagem: undefined, codigoPareamento: 'ABCD-1234' });
    requisicao.mockResolvedValue({ status: 200, corpo: JSON.stringify({ base64: 'data:image/png;base64,iVBORw0KGgo=' }) });
    expect((await qrEvolution(cfg)).imagem).toBe('data:image/png;base64,iVBORw0KGgo=');
  });

  it('disjuntor: depois de 3 falhas seguidas, para de chamar o servidor por um tempo', async () => {
    const c2 = { ...cfg, url: 'https://instavel.exemplo.com' };
    requisicao.mockImplementation(async () => {
      throw new Error('ECONNRESET');
    });
    const motivos: string[] = [];
    for (let i = 0; i < 4; i++) {
      try {
        await evolution.enviarTexto(c2, '5567999990000', 'x');
      } catch (e) {
        motivos.push(`${(e as { motivo?: string }).motivo}:${/1 minuto/.test((e as Error).message) ? 'aberto' : 'tentou'}`);
      }
    }
    expect(motivos).toEqual(['indisponivel:tentou', 'indisponivel:tentou', 'indisponivel:tentou', 'indisponivel:aberto']);
    // a 4ª nem chegou a chamar o servidor
    expect(requisicao).toHaveBeenCalledTimes(3);
  });

  it('testar: só "open" é conectado', async () => {
    requisicao.mockResolvedValue({ status: 200, corpo: JSON.stringify({ instance: { state: 'open' } }) });
    expect((await evolution.testar(cfg)).ok).toBe(true);
    requisicao.mockResolvedValue({ status: 200, corpo: JSON.stringify({ instance: { state: 'close' } }) });
    expect((await evolution.testar(cfg)).ok).toBe(false);
  });
});
