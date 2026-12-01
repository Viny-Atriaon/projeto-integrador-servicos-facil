import { describe, expect, it } from 'vitest';
import { hojeBrasilia, limitesDoMes, paraCsv, resumir, schemaLancamento, type Lanc } from './financeiro';

const L = (o: Partial<Lanc>): Lanc => ({ tipo: 'receita', status: 'pago', valor: 0, vencimento: '2026-11-10', pago_em: '2026-11-10', ...o });

describe('resumir', () => {
  it('soma em centavos, separa recebido, a receber, vencido, despesas e ignora cancelado', () => {
    const r = resumir(
      [
        L({ valor: '0.10' }),
        L({ valor: 0.2 }),
        L({ valor: 100, pago_em: '2026-10-31' }), // fora do período
        L({ status: 'pendente', valor: 50, vencimento: '2026-11-01', pago_em: null }), // vencido
        L({ status: 'pendente', valor: 70, vencimento: '2026-11-30', pago_em: null }),
        L({ tipo: 'despesa', valor: 30 }),
        L({ tipo: 'despesa', status: 'pendente', valor: 15, pago_em: null }),
        L({ status: 'cancelado', valor: 999 }),
      ],
      [
        { status: 'fechado', created_at: '2026-11-02T10:00:00Z' },
        { status: 'enviado', created_at: '2026-11-03T10:00:00Z' },
        { status: 'rascunho', created_at: '2026-11-03T10:00:00Z' },
        { status: 'fechado', created_at: '2026-10-03T10:00:00Z' },
      ],
      [{ status: 'concluida', concluida_em: '2026-11-05T10:00:00Z' }, { status: 'agendada', concluida_em: null }],
      '2026-11-01',
      '2026-11-30',
      '2026-11-15',
    );
    expect(r.recebido).toBe(0.3); // 0,10 + 0,20 sem erro de ponto flutuante
    expect(r.despesas).toBe(30);
    expect(r.saldo).toBe(-29.7);
    expect(r.aReceber).toBe(120);
    expect(r.vencido).toBe(50);
    expect(r.aPagar).toBe(15);
    expect(r.ticketMedio).toBe(0.15);
    expect(r.orcamentosEnviados).toBe(2);
    expect(r.conversao).toBe(50);
    expect(r.servicosConcluidos).toBe(1);
  });
});

describe('datas', () => {
  it('limites do mês, inclusive fevereiro bissexto', () => {
    expect(limitesDoMes('2026-11')).toEqual({ de: '2026-11-01', ate: '2026-11-30' });
    expect(limitesDoMes('2028-02')).toEqual({ de: '2028-02-01', ate: '2028-02-29' });
    expect(() => limitesDoMes('2026-13')).toThrow();
    expect(() => limitesDoMes('x')).toThrow();
  });
  it('hoje em Brasília (UTC-3)', () => {
    expect(hojeBrasilia(new Date('2026-11-16T02:00:00Z'))).toBe('2026-11-15');
  });
});

describe('validação e CSV', () => {
  it('lançamento: valor positivo e dono nunca no corpo', () => {
    const ok = { tipo: 'despesa', descricao: 'Material', valor: '12,5'.replace(',', '.'), vencimento: '2026-11-15' };
    expect(schemaLancamento.safeParse(ok).success).toBe(true);
    expect(schemaLancamento.safeParse({ ...ok, valor: 0 }).success).toBe(false);
    expect(schemaLancamento.safeParse({ ...ok, prestador_id: 'x' }).success).toBe(false);
  });
  it('CSV com ; e neutralização de fórmula', () => {
    const csv = paraCsv([{ d: '=HYPERLINK("x")', v: 10.5 }, { d: 'a;b', v: 1 }], [{ chave: 'd', titulo: 'Descrição' }, { chave: 'v', titulo: 'Valor' }]);
    const linhas = csv.split('\r\n');
    expect(linhas[0]).toBe('﻿Descrição;Valor');
    expect(linhas[1]).toBe(`"'=HYPERLINK(""x"")";10,50`);
    expect(linhas[2]).toBe('"a;b";1,00');
  });
});
