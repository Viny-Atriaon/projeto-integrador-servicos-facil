import { describe, expect, it } from 'vitest';
import { destinoSeguro } from './destino';

describe('destinoSeguro', () => {
  it('aceita caminho interno', () => {
    expect(destinoSeguro('/super-admin/pacotes')).toBe('/super-admin/pacotes');
    expect(destinoSeguro('/anuncios?aba=fotos')).toBe('/anuncios?aba=fotos');
  });
  it('recusa outro site em qualquer formato', () => {
    for (const ruim of ['https://site-falso.com', '//site-falso.com', '/\\site-falso.com', 'javascript:alert(1)', '/\nx', '']) {
      expect(destinoSeguro(ruim)).toBe('/dashboard');
    }
    expect(destinoSeguro(null, '/login')).toBe('/login');
  });
});
