/**
 * Financeiro do prestador (F19): validação, indicadores do período e exportação. Funções puras — o
 * banco garante posse, "nunca apagar" e coerência de pago/cancelado (migration 030).
 */
import { z } from 'zod';

export const FORMAS = ['pix', 'dinheiro', 'cartao', 'boleto', 'transferencia', 'outro'] as const;
export const ROTULO_FORMA: Record<(typeof FORMAS)[number], string> = {
  pix: 'PIX',
  dinheiro: 'Dinheiro',
  cartao: 'Cartão',
  boleto: 'Boleto',
  transferencia: 'Transferência',
  outro: 'Outro',
};
export const CATEGORIAS_DESPESA = ['Material', 'Combustível', 'Ferramentas', 'Ajudante', 'Alimentação', 'Impostos', 'Marketing', 'Outros'] as const;

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida');
const txt = (max: number) => z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), z.string().trim().max(max).nullable().optional());

export const schemaLancamento = z
  .object({
    tipo: z.enum(['receita', 'despesa']),
    descricao: z.string().trim().min(2, 'Descreva o lançamento').max(160),
    categoria: txt(40),
    valor: z.coerce.number().positive('Valor tem que ser maior que zero').max(99_999_999),
    vencimento: data,
    pago: z.boolean().default(false),
    pago_em: data.nullable().optional(),
    forma: z.enum(FORMAS).nullable().optional(),
    cliente_id: z.string().uuid().nullable().optional(),
    cliente_nome: txt(120),
    ordem_id: z.string().uuid().nullable().optional(),
    observacoes: txt(1000),
  })
  .strict();

export const schemaEditarLancamento = z
  .object({
    acao: z.enum(['pagar', 'reabrir', 'cancelar']).optional(),
    pago_em: data.optional(),
    forma: z.enum(FORMAS).nullable().optional(),
    descricao: z.string().trim().min(2).max(160).optional(),
    categoria: txt(40),
    vencimento: data.optional(),
    observacoes: txt(1000),
  })
  .strict();

export interface Lanc {
  tipo: 'receita' | 'despesa';
  status: 'pendente' | 'pago' | 'cancelado';
  valor: number | string;
  vencimento: string;
  pago_em: string | null;
}
export interface OrcResumo {
  status: string;
  created_at: string;
}
export interface OsResumo {
  status: string;
  concluida_em: string | null;
}

const dentro = (d: string | null | undefined, de: string, ate: string) => !!d && d.slice(0, 10) >= de && d.slice(0, 10) <= ate;
const centavos = (v: number | string) => Math.round(Number(v) * 100);

/**
 * Indicadores do período [de, ate] (datas AAAA-MM-DD, inclusive). `hoje` define o vencido.
 * Valores em reais com 2 casas, somados em centavos (sem erro de ponto flutuante).
 */
export function resumir(lancs: Lanc[], orcs: OrcResumo[], ordens: OsResumo[], de: string, ate: string, hoje: string) {
  let recebido = 0, despesas = 0, aReceber = 0, vencido = 0, aPagar = 0, nRecebidos = 0;
  for (const l of lancs) {
    if (l.status === 'cancelado') continue;
    const c = centavos(l.valor);
    if (l.tipo === 'receita') {
      if (l.status === 'pago' && dentro(l.pago_em, de, ate)) {
        recebido += c;
        nRecebidos++;
      }
      if (l.status === 'pendente') {
        aReceber += c;
        if (l.vencimento < hoje) vencido += c;
      }
    } else {
      if (l.status === 'pago' && dentro(l.pago_em, de, ate)) despesas += c;
      if (l.status === 'pendente') aPagar += c;
    }
  }
  const noPeriodo = orcs.filter((o) => o.status !== 'rascunho' && dentro(o.created_at, de, ate));
  const fechados = noPeriodo.filter((o) => o.status === 'fechado').length;
  const reais = (c: number) => c / 100;
  return {
    recebido: reais(recebido),
    despesas: reais(despesas),
    saldo: reais(recebido - despesas),
    aReceber: reais(aReceber),
    vencido: reais(vencido),
    aPagar: reais(aPagar),
    ticketMedio: nRecebidos ? reais(Math.round(recebido / nRecebidos)) : 0,
    orcamentosEnviados: noPeriodo.length,
    conversao: noPeriodo.length ? Math.round((fechados / noPeriodo.length) * 100) : 0,
    servicosConcluidos: ordens.filter((o) => o.status === 'concluida' && dentro(o.concluida_em, de, ate)).length,
  };
}

/** Primeiro e último dia do mês AAAA-MM. */
export function limitesDoMes(mes: string): { de: string; ate: string } {
  const m = /^(\d{4})-(\d{2})$/.exec(mes);
  if (!m) throw new Error('mês inválido');
  const ano = Number(m[1]);
  const mm = Number(m[2]);
  if (mm < 1 || mm > 12) throw new Error('mês inválido');
  const ultimo = new Date(Date.UTC(ano, mm, 0)).getUTCDate();
  return { de: `${m[1]}-${m[2]}-01`, ate: `${m[1]}-${m[2]}-${String(ultimo).padStart(2, '0')}` };
}

/** Hoje (AAAA-MM-DD) no fuso de Brasília. */
export function hojeBrasilia(agora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);
}

/** CSV (separador ;, padrão do Excel em pt-BR) com proteção contra fórmula (=, +, -, @ no início). */
export function paraCsv(linhas: Record<string, string | number | null | undefined>[], colunas: { chave: string; titulo: string }[]): string {
  const celula = (v: string | number | null | undefined) => {
    let s = v == null ? '' : typeof v === 'number' ? v.toFixed(2).replace('.', ',') : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // CSV injection
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return ['﻿' + colunas.map((c) => celula(c.titulo)).join(';'), ...linhas.map((l) => colunas.map((c) => celula(l[c.chave])).join(';'))].join('\r\n');
}
