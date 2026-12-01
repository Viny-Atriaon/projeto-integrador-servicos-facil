/**
 * Ordens de serviço e agenda (F18). Validação e regras puras — o banco garante posse (RLS + gatilho),
 * datas coerentes e uma OS por orçamento.
 */
import { z } from 'zod';

export const STATUS_OS = ['agendada', 'em_andamento', 'concluida', 'cancelada'] as const;
export type StatusOS = (typeof STATUS_OS)[number];

export const ROTULO_STATUS_OS: Record<StatusOS, string> = {
  agendada: 'Agendada',
  em_andamento: 'Em andamento',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
};

export const COR_STATUS_OS: Record<StatusOS, string> = {
  agendada: 'bg-blue-100 text-blue-700',
  em_andamento: 'bg-amber-100 text-amber-800',
  concluida: 'bg-green-100 text-green-700',
  cancelada: 'bg-gray-100 text-gray-500',
};

/** Próximos passos permitidos a partir de cada status (o botão certo aparece na tela). */
export const TRANSICOES: Record<StatusOS, StatusOS[]> = {
  agendada: ['em_andamento', 'concluida', 'cancelada'],
  em_andamento: ['concluida', 'agendada', 'cancelada'],
  concluida: ['em_andamento'],
  cancelada: ['agendada'],
};

export function podeMudar(de: StatusOS, para: StatusOS): boolean {
  return de === para || TRANSICOES[de].includes(para);
}

const dataHora = z
  .string()
  .datetime({ offset: true, message: 'Data/hora inválida' })
  .nullable()
  .optional();

const textoOpcional = (max: number) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), z.string().trim().max(max).nullable().optional());

export const schemaOS = z
  .object({
    cliente_id: z.string().uuid().nullable().optional(),
    cliente_nome: z.string().trim().min(2, 'Informe o nome do cliente').max(120),
    cliente_telefone: textoOpcional(20),
    titulo: z.string().trim().min(2, 'Diga qual é o serviço').max(160),
    descricao: textoOpcional(2000),
    endereco: textoOpcional(300),
    inicio_em: dataHora,
    fim_em: dataHora,
    valor: z.coerce.number().min(0).max(9_999_999).default(0),
    observacoes: textoOpcional(2000),
  })
  .strict()
  .refine((d) => !d.inicio_em || !d.fim_em || new Date(d.fim_em) >= new Date(d.inicio_em), { message: 'O fim não pode ser antes do início', path: ['fim_em'] });

export const schemaEditarOS = z
  .object({
    status: z.enum(STATUS_OS).optional(),
    cliente_nome: z.string().trim().min(2).max(120).optional(),
    cliente_telefone: textoOpcional(20),
    titulo: z.string().trim().min(2).max(160).optional(),
    descricao: textoOpcional(2000),
    endereco: textoOpcional(300),
    inicio_em: dataHora,
    fim_em: dataHora,
    valor: z.coerce.number().min(0).max(9_999_999).optional(),
    observacoes: textoOpcional(2000),
    lembrete_enviado: z.literal(true).optional(),
  })
  .strict();

/** Agrupa por dia (fuso de Brasília) para a agenda; OS sem data vão para "Sem data". */
export function agruparPorDia<T extends { inicio_em: string | null }>(itens: T[]): { dia: string; rotulo: string; itens: T[] }[] {
  const fmtDia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });
  const fmtRotulo = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: '2-digit' });
  const grupos = new Map<string, { rotulo: string; itens: T[] }>();
  for (const it of itens) {
    const chave = it.inicio_em ? fmtDia.format(new Date(it.inicio_em)) : 'sem-data';
    const rotulo = it.inicio_em ? fmtRotulo.format(new Date(it.inicio_em)) : 'Sem data marcada';
    if (!grupos.has(chave)) grupos.set(chave, { rotulo, itens: [] });
    grupos.get(chave)!.itens.push(it);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => (a === 'sem-data' ? 1 : b === 'sem-data' ? -1 : a.localeCompare(b)))
    .map(([dia, g]) => ({
      dia,
      rotulo: g.rotulo,
      itens: g.itens.sort((x, y) => (x.inicio_em ?? '').localeCompare(y.inicio_em ?? '')),
    }));
}

/** Data e hora para a mensagem de lembrete (fuso de Brasília). */
export function dataHoraLembrete(iso: string | null): { data?: string; horario?: string } {
  if (!iso) return {};
  const d = new Date(iso);
  return {
    data: new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }).format(d),
    horario: new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(d).replace(':00', 'h').replace(':', 'h'),
  };
}
