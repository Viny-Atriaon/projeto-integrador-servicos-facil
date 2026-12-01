import { describe, expect, it } from 'vitest';
import { ipDoCliente, requestIdPara } from './requisicao';

describe('ipDoCliente', () => {
  it('usa o CF-Connecting-IP', () => {
    expect(ipDoCliente(new Headers({ 'cf-connecting-ip': '200.1.2.3' }))).toBe('200.1.2.3');
    expect(ipDoCliente(new Headers({ 'cf-connecting-ip': '2804:14c::1' }))).toBe('2804:14c::1');
  });

  it('ignora X-Forwarded-For forjado pelo cliente', () => {
    const h = new Headers({ 'x-forwarded-for': '1.1.1.1, 200.1.2.3', 'cf-connecting-ip': '200.1.2.3' });
    expect(ipDoCliente(h)).toBe('200.1.2.3');
    expect(ipDoCliente(new Headers({ 'x-forwarded-for': '1.1.1.1' }))).toBe('local');
  });

  it('recusa valor que não parece IP', () => {
    expect(ipDoCliente(new Headers({ 'cf-connecting-ip': '<script>' }))).toBe('local');
  });
});

describe('requestIdPara', () => {
  it('reaproveita id com formato seguro', () => {
    expect(requestIdPara(new Headers({ 'x-request-id': 'abc12345-def' }))).toBe('abc12345-def');
  });
  it('gera novo quando ausente ou suspeito', () => {
    expect(requestIdPara(new Headers())).toMatch(/^[0-9a-f-]{36}$/);
    expect(requestIdPara(new Headers({ 'x-request-id': '"><img src=x>' }))).toMatch(/^[0-9a-f-]{36}$/);
    expect(requestIdPara(new Headers({ 'x-request-id': 'a'.repeat(200) }))).toMatch(/^[0-9a-f-]{36}$/);
  });
});
