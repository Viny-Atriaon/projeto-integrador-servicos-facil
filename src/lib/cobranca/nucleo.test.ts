import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

// banco falso mínimo: só o encadeamento que localizarAssinatura usa
type Linha = { id: string; user_id: string; gateway: string; external_subscription_id: string | null };
const banco: { linhas: Linha[] } = { linhas: [] };
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => {
      const filtros: [string, unknown][] = [];
      let novo: Partial<Linha> | null = null;
      const q = {
        select: () => q,
        update: (v: Partial<Linha>) => ((novo = v), q),
        eq: (k: string, v: unknown) => {
          filtros.push([k, v]);
          return novo ? aplicar() : q;
        },
        maybeSingle: async () => ({ data: banco.linhas.find((l) => filtros.every(([k, v]) => (l as Record<string, unknown>)[k] === v)) ?? null, error: null }),
      };
      // o update termina no 2º eq (id + gateway)
      function aplicar() {
        if (filtros.length < 2) return q;
        for (const l of banco.linhas) if (filtros.every(([k, v]) => (l as Record<string, unknown>)[k] === v)) Object.assign(l, novo);
        return Promise.resolve({ error: null });
      }
      return q;
    },
  }),
}));

import { gateway, localizarAssinatura, mesmoSegredo, registrarGateway } from './nucleo';
import type { EventoAssinatura, GatewayAssinatura } from './tipos';

describe('mesmoSegredo (tempo constante)', () => {
  it('compara certo e recusa vazio', () => {
    expect(mesmoSegredo('abc123', 'abc123')).toBe(true);
    expect(mesmoSegredo('abc123', 'abc124')).toBe(false);
    expect(mesmoSegredo('abc', 'abc123')).toBe(false);
    expect(mesmoSegredo('', '')).toBe(false);
    expect(mesmoSegredo(null, 'x')).toBe(false);
    expect(mesmoSegredo('x', undefined)).toBe(false);
  });
});

describe('registro de gateways', () => {
  it('só devolve gateway conhecido e registrado', () => {
    expect(gateway('asaas')).toBeNull();
    expect(gateway('bitcoin')).toBeNull();
    const falso = { id: 'asaas', formas: ['pix'] } as unknown as GatewayAssinatura;
    registrarGateway(falso);
    expect(gateway('asaas')).toBe(falso);
    expect(gateway('../asaas')).toBeNull();
  });
});

describe('localizarAssinatura (id externo provisório)', () => {
  const A = '11111111-2222-3333-4444-555555555555';
  const B = '66666666-7777-8888-9999-000000000000';
  const ev = (externalId: string, assinaturaId?: string): EventoAssinatura => ({
    eventId: 'e1',
    tipo: 'pagamento_confirmado',
    externalId,
    assinaturaId,
    ocorridoEm: new Date(),
    resumo: {},
  });

  beforeEach(() => {
    registrarGateway({ id: 'stripe', formas: ['cartao'], idProvisorio: (x: string) => x.startsWith('cs_') } as unknown as GatewayAssinatura);
    banco.linhas = [
      { id: A, user_id: 'u1', gateway: 'stripe', external_subscription_id: 'cs_1' },
      { id: B, user_id: 'u2', gateway: 'stripe', external_subscription_id: 'sub_B' },
    ];
  });

  it('acha pelo id externo quando ele já é o do evento', async () => {
    expect(await localizarAssinatura('stripe', ev('sub_B'))).toMatchObject({ id: B });
  });

  it('troca o id provisório pelo definitivo usando a nossa referência', async () => {
    expect(await localizarAssinatura('stripe', ev('sub_A', A))).toMatchObject({ id: A, user_id: 'u1' });
    expect(banco.linhas[0]!.external_subscription_id).toBe('sub_A');
  });

  it('não sequestra assinatura que já tem id definitivo diferente', async () => {
    expect(await localizarAssinatura('stripe', ev('sub_X', B))).toBeNull();
    expect(banco.linhas[1]!.external_subscription_id).toBe('sub_B');
  });

  it('referência de outro gateway ou malformada não casa', async () => {
    expect(await localizarAssinatura('asaas', ev('sub_A', A))).toBeNull();
    expect(await localizarAssinatura('stripe', ev('sub_A', 'nao-e-uuid'))).toBeNull();
    expect(banco.linhas[0]!.external_subscription_id).toBe('cs_1');
  });
});
