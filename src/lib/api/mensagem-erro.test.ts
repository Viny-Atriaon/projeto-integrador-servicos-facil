import { describe, expect, it } from 'vitest';
import { codigoDeErro, mensagemDeErro } from './mensagem-erro';

describe('mensagemDeErro', () => {
  it('formato antigo (texto)', () => {
    expect(mensagemDeErro({ error: 'Slug já existe' })).toBe('Slug já existe');
  });
  it('envelope novo, com o começo do requestId', () => {
    const corpo = { error: { code: 'CONFLITO', message: 'Slug já existe', requestId: '9c244e17-dece-436b' } };
    expect(mensagemDeErro(corpo)).toBe('Slug já existe (código 9c244e17)');
    expect(codigoDeErro(corpo)).toBe('CONFLITO');
  });
  it('sem erro legível cai no padrão', () => {
    expect(mensagemDeErro(null, 'Falhou')).toBe('Falhou');
    expect(mensagemDeErro({ error: {} }, 'Falhou')).toBe('Falhou');
    expect(mensagemDeErro({ error: '  ' }, 'Falhou')).toBe('Falhou');
    expect(codigoDeErro({ error: 'texto' })).toBeUndefined();
  });
});
