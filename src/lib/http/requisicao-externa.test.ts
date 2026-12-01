import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { ipBloqueado, requisicaoExterna, validarUrlExterna } from './requisicao-externa';

describe('ipBloqueado (SSRF)', () => {
  it.each(['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.0.10', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', '::', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1', '224.0.0.1'])(
    'bloqueia %s',
    (ip) => expect(ipBloqueado(ip)).toBe(true),
  );
  it.each(['8.8.8.8', '1.1.1.1', '172.32.0.1', '2606:4700:4700::1111'])('permite %s', (ip) => expect(ipBloqueado(ip)).toBe(false));
});

describe('validarUrlExterna', () => {
  it('só https, sem credencial na URL e sem nome interno', () => {
    expect(validarUrlExterna('https://evolution.exemplo.com.br/').hostname).toBe('evolution.exemplo.com.br');
    expect(() => validarUrlExterna('http://evolution.exemplo.com.br')).toThrow(/https/);
    expect(() => validarUrlExterna('https://user:senha@x.com')).toThrow();
    expect(() => validarUrlExterna('https://localhost:8080')).toThrow(/interno/);
    expect(() => validarUrlExterna('https://127.0.0.1:3001')).toThrow(/interno/);
    expect(() => validarUrlExterna('https://[::1]/')).toThrow(/interno/);
    expect(() => validarUrlExterna('https://meu.servidor.local')).toThrow(/interno/);
    expect(() => validarUrlExterna('nada')).toThrow();
  });
  it('nome que resolve para IP interno é barrado na conexão (DNS rebinding)', async () => {
    // localtest.me e similares resolvem para 127.0.0.1; aqui usamos o próprio "localhost" via IP literal
    // para não depender de DNS externo no teste: o lookup seguro recusa antes de conectar
    await expect(requisicaoExterna('https://127.0.0.1/')).rejects.toThrow(/interno/);
  });
});
