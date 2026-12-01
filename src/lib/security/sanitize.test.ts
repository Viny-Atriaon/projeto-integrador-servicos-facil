import { describe, expect, it } from 'vitest';
import {
  sanitizeEmail,
  sanitizePhone,
  sanitizeRichText,
  sanitizeText,
  sanitizeUrl,
  toSlug,
  validateCNPJ,
  validateCPF,
} from './sanitize';

// O sanitizador é puro de propósito (sem DOM):
describe('sanitizeText', () => {
  it('remove tags e mantém o texto', () => {
    expect(sanitizeText('<b>Olá</b> <script>alert(1)</script>mundo')).toBe('Olá alert(1)mundo');
  });
  it('devolve vazio para entrada vazia', () => {
    expect(sanitizeText('')).toBe('');
  });
});

describe('sanitizeRichText', () => {
  it('mantém só as tags permitidas, sem atributos', () => {
    expect(sanitizeRichText('<p class="x" onclick="y">a</p><img src=x onerror=alert(1)>')).toBe('<p>a</p>');
  });
  it('derruba link javascript:', () => {
    expect(sanitizeRichText('<a href="javascript:alert(1)">x</a>')).toBe('<a>x</a>');
  });
  it('mantém link https', () => {
    expect(sanitizeRichText('<a href="https://ex.com" onclick="y">x</a>')).toBe('<a href="https://ex.com">x</a>');
  });
});

describe('contato', () => {
  it('normaliza e-mail e recusa inválido', () => {
    expect(sanitizeEmail('  Fulano@Exemplo.COM ')).toBe('fulano@exemplo.com');
    expect(sanitizeEmail('nao-e-email')).toBeNull();
  });
  it('telefone fica só com dígitos e exige DDD', () => {
    expect(sanitizePhone('(11) 98888-7777')).toBe('11988887777');
    expect(sanitizePhone('98888-7777')).toBeNull();
  });
  it('URL só http/https', () => {
    expect(sanitizeUrl('https://ex.com/a')).toBe('https://ex.com/a');
    expect(sanitizeUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeUrl('ex.com')).toBeNull();
  });
});

describe('documentos', () => {
  it('CPF', () => {
    expect(validateCPF('529.982.247-25')).toBe(true);
    expect(validateCPF('111.111.111-11')).toBe(false);
    expect(validateCPF('529.982.247-24')).toBe(false);
  });
  it('CNPJ', () => {
    expect(validateCNPJ('11.222.333/0001-81')).toBe(true);
    expect(validateCNPJ('11.222.333/0001-80')).toBe(false);
  });
});

describe('toSlug', () => {
  it('tira acento, espaço e símbolo', () => {
    expect(toSlug('João Elétrica & Cia')).toBe('joao-eletrica-cia');
  });
});
