import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

async function carregar() {
  vi.resetModules();
  return import('./reportar');
}

describe('reportarErro', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('sem DSN não faz nada (e não lança)', async () => {
    vi.stubEnv('GLITCHTIP_DSN', '');
    const espia = vi.spyOn(globalThis, 'fetch');
    const { reportarErro } = await carregar();
    expect(() => reportarErro(new Error('x'))).not.toThrow();
    expect(espia).not.toHaveBeenCalled();
    espia.mockRestore();
  });

  it('envia envelope no formato do Sentry, com a chave e sem e-mail em claro', async () => {
    let recebido: { url?: string; auth?: string; corpo: string } = { corpo: '' };
    const servidor = http.createServer((req, res) => {
      let corpo = '';
      req.on('data', (c) => (corpo += c));
      req.on('end', () => {
        recebido = { url: req.url, auth: req.headers['x-sentry-auth'] as string, corpo };
        res.writeHead(200).end('{}');
      });
    });
    await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
    const porta = (servidor.address() as AddressInfo).port;
    vi.stubEnv('GLITCHTIP_DSN', `http://chavepublica@127.0.0.1:${porta}/7`);

    const { reportarErro } = await carregar();
    reportarErro(new Error('falhou para fulano@exemplo.com'), { requestId: 'req-123' });
    await vi.waitFor(() => expect(recebido.corpo).not.toBe(''), { timeout: 3_000 });
    servidor.close();

    expect(recebido.url).toBe('/api/7/envelope/');
    expect(recebido.auth).toContain('sentry_key=chavepublica');
    const [cabecalho, tipo, evento] = recebido.corpo.split('\n').map((l) => JSON.parse(l));
    expect(cabecalho.event_id).toBe(evento.event_id);
    expect(tipo.type).toBe('event');
    expect(evento.tags.requestId).toBe('req-123');
    expect(evento.exception.values[0].value).not.toContain('fulano@');
  });
});
