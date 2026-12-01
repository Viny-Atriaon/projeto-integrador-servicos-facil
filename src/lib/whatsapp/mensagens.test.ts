import { describe, expect, it } from 'vitest';
import { EXEMPLO, linkWhatsApp, MODELOS_PADRAO, preencher, primeiroNome, telefoneWhatsApp, VARIAVEIS } from './mensagens';

describe('preencher', () => {
  it('troca as variáveis conhecidas e mantém visível a que ficou sem valor', () => {
    expect(preencher('Olá, {primeiro_nome}! Serviço: {servico}.', { primeiro_nome: 'Ana' })).toBe('Olá, Ana! Serviço: {servico}.');
  });
  it('não inventa variável nem executa nada', () => {
    expect(preencher('{desconhecida} {constructor} {__proto__}', { cliente: 'x' })).toBe('{desconhecida} {constructor} {__proto__}');
  });
  it('todo modelo padrão só usa variáveis conhecidas e fica completo com o exemplo', () => {
    for (const m of MODELOS_PADRAO) {
      for (const v of m.texto.match(/\{([a-z_]+)\}/g) ?? []) expect(Object.keys(VARIAVEIS)).toContain(v.slice(1, -1));
      expect(preencher(m.texto, EXEMPLO)).not.toMatch(/\{[a-z_]+\}/);
    }
  });
});

describe('telefone e link', () => {
  it('normaliza número brasileiro com e sem DDI', () => {
    expect(telefoneWhatsApp('(67) 99999-0000')).toBe('5567999990000');
    expect(telefoneWhatsApp('6733330000')).toBe('556733330000');
    expect(telefoneWhatsApp('+55 67 99999-0000')).toBe('5567999990000');
    expect(telefoneWhatsApp('067 99999-0000')).toBe('5567999990000');
    expect(telefoneWhatsApp('123')).toBeNull();
    expect(telefoneWhatsApp(null)).toBeNull();
  });
  it('monta o wa.me com o texto codificado; sem número abre a escolha de contato', () => {
    expect(linkWhatsApp('67999990000', 'Olá & tchau')).toBe('https://wa.me/5567999990000?text=Ol%C3%A1%20%26%20tchau');
    expect(linkWhatsApp(null, 'Oi')).toBe('https://wa.me/?text=Oi');
  });
  it('primeiro nome', () => {
    expect(primeiroNome('  Maria   Souza ')).toBe('Maria');
    expect(primeiroNome('')).toBeUndefined();
  });
});
