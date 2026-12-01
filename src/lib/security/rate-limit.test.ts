import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Cada teste carrega o módulo do zero: o cliente Redis e o contador local são estado de módulo.
async function carregar() {
  vi.resetModules();
  return import('./rate-limit');
}

describe('rate limit — sem Redis (reserva local)', () => {
  beforeEach(() => {
    vi.stubEnv('RATE_LIMIT_REDIS_URL', '');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('libera até o limite e bloqueia o seguinte', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const { rateLimit } = await carregar();
    for (let i = 0; i < 30; i++) expect((await rateLimit('200.1.2.3', 'api')).success).toBe(true);
    const bloqueado = await rateLimit('200.1.2.3', 'api');
    expect(bloqueado.success).toBe(false);
    expect(bloqueado.remaining).toBe(0);
  });

  it('cada IP tem o próprio balde', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const { rateLimit } = await carregar();
    for (let i = 0; i < 6; i++) await rateLimit('200.1.2.3', 'auth');
    expect((await rateLimit('200.1.2.3', 'auth')).success).toBe(false);
    expect((await rateLimit('200.9.9.9', 'auth')).success).toBe(true);
  });

  it('chamada do próprio servidor (ip local) não é limitada', async () => {
    const { rateLimit } = await carregar();
    for (let i = 0; i < 50; i++) expect((await rateLimit('local', 'auth')).success).toBe(true);
  });

  it('em produção, autenticação sem store falha FECHADA (503)', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const { rateLimit } = await carregar();
    const r = await rateLimit('200.1.2.3', 'auth');
    expect(r.success).toBe(false);
    expect(r.indisponivel).toBe(true);
    // páginas públicas seguem atendidas pelo contador local
    expect((await rateLimit('200.1.2.3', 'global')).success).toBe(true);
  });
});

const urlTeste = process.env.RATE_LIMIT_REDIS_URL_TEST;
describe.skipIf(!urlTeste)('rate limit — Redis de verdade', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('conta no Redis e bloqueia no 6º login do mesmo IP', async () => {
    vi.stubEnv('RATE_LIMIT_REDIS_URL', urlTeste!);
    vi.stubEnv('NODE_ENV', 'production');
    const { rateLimit } = await carregar();
    const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`; // faixa de documentação (RFC 5737)
    const resultados = [];
    for (let i = 0; i < 6; i++) resultados.push(await rateLimit(ip, 'auth'));
    expect(resultados.slice(0, 5).every((r) => r.success)).toBe(true);
    expect(resultados[5]!.success).toBe(false);
    expect(resultados[5]!.indisponivel).toBeUndefined();
  });
});
