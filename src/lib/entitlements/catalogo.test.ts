import { describe, expect, it } from 'vitest';
import { CATALOGO, limiteDe, normalizarDireitos, temDireito } from './catalogo';

describe('catálogo de funcionalidades', () => {
  it('não tem chave repetida', () => {
    const chaves = CATALOGO.map((f) => f.chave);
    expect(new Set(chaves).size).toBe(chaves.length);
  });

  it('chaves seguem o formato aceito pelo banco (minúsculas, ponto e sublinhado)', () => {
    for (const f of CATALOGO) expect(f.chave).toMatch(/^[a-z0-9_]+\.[a-z0-9_.]+$/);
  });
});

describe('leitura dos direitos — falha fechada', () => {
  it('liga/desliga: só true libera', () => {
    expect(temDireito({ 'crm.ativo': true }, 'crm.ativo')).toBe(true);
    expect(temDireito({}, 'crm.ativo')).toBe(false);
    expect(temDireito(null, 'crm.ativo')).toBe(false);
    expect(temDireito({ 'crm.ativo': 1 }, 'crm.ativo')).toBe(false);
  });

  it('limite ausente ou inválido vira 0', () => {
    expect(limiteDe({ 'anuncios.max': 3 }, 'anuncios.max')).toBe(3);
    expect(limiteDe({}, 'anuncios.max')).toBe(0);
    expect(limiteDe({ 'anuncios.max': -2 }, 'anuncios.max')).toBe(0);
    expect(limiteDe({ 'anuncios.max': 2.9 }, 'anuncios.max')).toBe(2);
  });
});

describe('normalizarDireitos (o que o painel grava)', () => {
  it('descarta chave desconhecida e valor inválido', () => {
    const { direitos, descartadas } = normalizarDireitos({
      'crm.ativo': true,
      'anuncios.max': '4',
      'fotos.max_por_anuncio': -1,
      'inventada.chave': true,
    });
    expect(direitos).toEqual({ 'crm.ativo': true, 'anuncios.max': 4 });
    expect(descartadas.sort()).toEqual(['fotos.max_por_anuncio', 'inventada.chave']);
  });

  it('liga desligado não é gravado (ausente = desligado)', () => {
    expect(normalizarDireitos({ 'crm.ativo': false }).direitos).toEqual({});
  });

  it('respeita o teto do limite', () => {
    expect(normalizarDireitos({ 'anuncios.max': 9999 }).direitos).toEqual({ 'anuncios.max': 50 });
  });
});
