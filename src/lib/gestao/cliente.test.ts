import { describe, expect, it } from 'vitest';
import { linhaDoTempo, resumoCliente, waDoCliente } from './cliente';

const os = (o: Partial<{ id: string; titulo: string; status: string; inicio_em: string | null; concluida_em: string | null; created_at: string; valor: number }>) => ({
  id: 'x', titulo: 'Serviço', status: 'agendada', inicio_em: null, concluida_em: null, created_at: '2026-01-01T00:00:00Z', valor: 0, ...o,
});

describe('ficha do cliente', () => {
  it('linha do tempo junta tudo, mais recente primeiro, sem lançamento cancelado', () => {
    const t = linhaDoTempo(
      [{ id: 'o1', numero: 'ORC-1', status: 'fechado', created_at: '2026-11-01T10:00:00Z', share_token: 'a'.repeat(32) }],
      [os({ titulo: 'Pintura', status: 'concluida', concluida_em: '2026-11-05T10:00:00Z', valor: 500 })],
      [
        { tipo: 'receita', status: 'pago', descricao: 'Pintura', valor: 500, vencimento: '2026-11-05', pago_em: '2026-11-06', created_at: '2026-11-05T10:00:00Z' },
        { tipo: 'receita', status: 'cancelado', descricao: 'Erro', valor: 1, vencimento: '2026-11-07', pago_em: null, created_at: '2026-11-07T10:00:00Z' },
      ],
      [{ id: 'c', ultima_mensagem: 'Obrigado!', ultima_mensagem_em: '2026-11-07T09:00:00Z' }],
    );
    expect(t.map((i) => i.tipo)).toEqual(['conversa', 'lancamento', 'servico', 'orcamento']);
    expect(t.find((i) => i.tipo === 'orcamento')?.href).toBe(`/proposta/${'a'.repeat(32)}`);
  });

  it('resumo: recebido, a receber, último e próximo serviço', () => {
    const r = resumoCliente(
      [
        os({ id: 'a', status: 'concluida', concluida_em: '2026-10-01T00:00:00Z' }),
        os({ id: 'b', status: 'concluida', concluida_em: '2026-11-01T00:00:00Z' }),
        os({ id: 'c', status: 'agendada', inicio_em: '2026-12-01T00:00:00Z' }),
        os({ id: 'd', status: 'agendada', inicio_em: '2026-11-20T00:00:00Z' }),
      ],
      [
        { tipo: 'receita', status: 'pago', descricao: '', valor: '100.10', vencimento: '', pago_em: '2026-11-01', created_at: '' },
        { tipo: 'receita', status: 'pendente', descricao: '', valor: 50, vencimento: '', pago_em: null, created_at: '' },
        { tipo: 'despesa', status: 'pago', descricao: '', valor: 999, vencimento: '', pago_em: '2026-11-01', created_at: '' },
      ],
    );
    expect(r).toMatchObject({ recebido: 100.1, aReceber: 50, servicosConcluidos: 2 });
    expect(r.ultimoServico?.id).toBe('b');
    expect(r.proximoServico?.id).toBe('d');
  });

  it('telefone do cadastro casa com o número das conversas', () => {
    expect(waDoCliente('(67) 99999-0000')).toBe('5567999990000');
    expect(waDoCliente(null)).toBeNull();
  });
});
