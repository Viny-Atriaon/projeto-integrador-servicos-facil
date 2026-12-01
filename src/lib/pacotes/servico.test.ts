import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { reducoes, schemaCriar, schemaEditar } from './servico';

describe('reducoes (aviso de assinante afetado)', () => {
  it('liga → desliga e limite menor contam; aumento não', () => {
    const antes = { 'crm.ativo': true, 'anuncios.max': 3, 'microsite.ativo': true } as const;
    expect(reducoes(antes, { 'anuncios.max': 2, 'microsite.ativo': true }).sort()).toEqual(['anuncios.max', 'crm.ativo']);
    expect(reducoes(antes, { ...antes, 'anuncios.max': 10, 'orcamentos.ativo': true })).toEqual([]);
  });
});

describe('validação do pacote', () => {
  it('aceita pacote mínimo e recusa campo desconhecido (sem mass assignment)', () => {
    expect(schemaCriar.safeParse({ nome: 'Pro', slug: 'pro', valor_mensal: 49.9 }).success).toBe(true);
    expect(schemaCriar.safeParse({ nome: 'Pro', slug: 'pro', valor_mensal: 49.9, id: 'x' }).success).toBe(false);
    expect(schemaEditar.safeParse({ ativo: true }).success).toBe(false);
  });
  it('slug só minúsculas, números e hífen', () => {
    expect(schemaCriar.safeParse({ nome: 'Pro', slug: 'Pro Max', valor_mensal: 1 }).success).toBe(false);
    expect(schemaCriar.safeParse({ nome: 'Pro', slug: 'pro-max-2', valor_mensal: 1 }).success).toBe(true);
  });
  it('gateway desconhecido é recusado', () => {
    expect(schemaCriar.safeParse({ nome: 'Pro', slug: 'pro', valor_mensal: 1, gateways_ativos: ['bitcoin'] }).success).toBe(false);
  });
});
