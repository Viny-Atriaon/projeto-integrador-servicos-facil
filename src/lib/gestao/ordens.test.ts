import { describe, expect, it } from 'vitest';
import { agruparPorDia, dataHoraLembrete, podeMudar, schemaOS } from './ordens';

describe('ordens de serviço', () => {
  it('transições: concluída só reabre; cancelada só volta a agendada', () => {
    expect(podeMudar('agendada', 'concluida')).toBe(true);
    expect(podeMudar('concluida', 'cancelada')).toBe(false);
    expect(podeMudar('cancelada', 'concluida')).toBe(false);
    expect(podeMudar('cancelada', 'agendada')).toBe(true);
  });

  it('valida datas coerentes e campos', () => {
    const base = { cliente_nome: 'Ana', titulo: 'Pintura' };
    expect(schemaOS.safeParse({ ...base, inicio_em: '2026-11-20T14:00:00-03:00', fim_em: '2026-11-20T13:00:00-03:00' }).success).toBe(false);
    expect(schemaOS.safeParse({ ...base, inicio_em: '2026-11-20T14:00:00-03:00', fim_em: '2026-11-20T16:00:00-03:00', valor: '350' }).success).toBe(true);
    expect(schemaOS.safeParse({ ...base, prestador_id: 'x' }).success).toBe(false); // dono vem da sessão, nunca do corpo
    expect(schemaOS.safeParse({ cliente_nome: 'A', titulo: 'x' }).success).toBe(false);
  });

  it('agrupa por dia de Brasília, em ordem, com "sem data" no fim', () => {
    const g = agruparPorDia([
      { id: 1, inicio_em: '2026-11-21T01:30:00Z' }, // 20/11 22:30 em Brasília
      { id: 2, inicio_em: null },
      { id: 3, inicio_em: '2026-11-20T12:00:00Z' },
    ]);
    expect(g.map((x) => x.dia)).toEqual(['2026-11-20', 'sem-data']);
    expect(g[0]!.itens.map((x) => x.id)).toEqual([3, 1]);
  });

  it('data e hora do lembrete no fuso de Brasília', () => {
    expect(dataHoraLembrete('2026-11-20T17:00:00Z')).toEqual({ data: '20/11', horario: '14h' });
    expect(dataHoraLembrete('2026-11-20T17:30:00Z').horario).toBe('14h30');
    expect(dataHoraLembrete(null)).toEqual({});
  });
});
