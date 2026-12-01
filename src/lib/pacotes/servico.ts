/**
 * Regras de pacote do super admin (ADR-004). As rotas /api/super-admin/pacotes* só validam a entrada
 * e chamam daqui; o banco garante o resto (um grátis padrão, grátis sem valor, status válido).
 */
import 'server-only';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { ErroApp } from '@/lib/api/erros';
import { invalidarDireitos } from '@/lib/entitlements/direitos';
import { CATALOGO, normalizarDireitos, type Direitos } from '@/lib/entitlements/catalogo';

export const GATEWAYS = ['asaas', 'stripe', 'mercadopago', 'paypal', 'pagarme'] as const;
export const STATUS_PACOTE = ['rascunho', 'publicado', 'oculto', 'arquivado'] as const;
const STATUS_QUE_CONTAM = ['ativa', 'em_carencia', 'pendente_pagamento'];

const campos = {
  nome: z.string().trim().min(2).max(80),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use letras minúsculas, números e hífen').max(60),
  descricao: z.string().trim().max(500).nullable(),
  valor_mensal: z.number().min(0).max(100_000),
  valor_anual: z.number().min(0).max(1_000_000).nullable(),
  features: z.array(z.string().trim().min(1).max(120)).max(20),
  direitos: z.record(z.union([z.boolean(), z.number(), z.string()])),
  gateways_ativos: z.array(z.enum(GATEWAYS)).max(GATEWAYS.length),
  status: z.enum(STATUS_PACOTE),
  padrao_gratis: z.boolean(),
  dias_teste: z.number().int().min(0).max(90),
  destaque: z.boolean(),
  ordem: z.number().int().min(0).max(999),
};

export const schemaCriar = z
  .object({ ...campos, descricao: campos.descricao.optional(), valor_anual: campos.valor_anual.optional() })
  .partial({ features: true, direitos: true, gateways_ativos: true, status: true, padrao_gratis: true, dias_teste: true, destaque: true, ordem: true })
  .strict();

export const schemaEditar = z
  .object({ ...campos, confirmarReducao: z.boolean() })
  .partial()
  .strict();

export type PacoteEntrada = z.infer<typeof schemaCriar>;

export interface PacoteLista {
  id: string;
  nome: string;
  slug: string;
  descricao: string | null;
  valor_mensal: number;
  valor_anual: number | null;
  features: string[];
  direitos: Direitos;
  gateways_ativos: string[];
  status: (typeof STATUS_PACOTE)[number];
  padrao_gratis: boolean;
  dias_teste: number;
  destaque: boolean;
  ordem: number;
  assinantes: number;
  assinaturasTotais: number;
}

export async function listarPacotes(): Promise<PacoteLista[]> {
  const admin = createAdminClient();
  const [{ data: planos, error }, { data: assinaturas, error: e2 }] = await Promise.all([
    admin.from('planos').select('*').order('ordem').order('created_at'),
    admin.from('assinaturas').select('plano_id, status'),
  ]);
  if (error) throw error;
  if (e2) throw e2;
  return (planos ?? []).map((p) => {
    const doPlano = (assinaturas ?? []).filter((a) => a.plano_id === p.id);
    return {
      id: p.id,
      nome: p.nome,
      slug: p.slug,
      descricao: p.descricao,
      valor_mensal: Number(p.valor_mensal),
      valor_anual: p.valor_anual === null ? null : Number(p.valor_anual),
      features: Array.isArray(p.features) ? (p.features as string[]) : [],
      direitos: (p.direitos ?? {}) as Direitos,
      gateways_ativos: p.gateways_ativos ?? [],
      status: p.status,
      padrao_gratis: p.padrao_gratis,
      dias_teste: p.dias_teste,
      destaque: p.destaque,
      ordem: p.ordem,
      assinantes: doPlano.filter((a) => STATUS_QUE_CONTAM.includes(a.status)).length,
      assinaturasTotais: doPlano.length,
    };
  });
}

/** Chaves que perderiam valor (liga → desliga, limite menor) ao trocar `antes` por `depois`. */
export function reducoes(antes: Direitos, depois: Direitos): string[] {
  return CATALOGO.filter((f) => {
    const a = antes[f.chave];
    const d = depois[f.chave];
    if (f.tipo === 'liga') return a === true && d !== true;
    return typeof a === 'number' && (typeof d !== 'number' || d < a);
  }).map((f) => f.chave);
}

function prepararDireitos(bruto: Record<string, unknown> | undefined): Direitos | undefined {
  if (!bruto) return undefined;
  const { direitos, descartadas } = normalizarDireitos(bruto);
  if (descartadas.length) {
    throw new ErroApp('ENTRADA_INVALIDA', 'Há funcionalidade desconhecida ou valor inválido.', { descartadas });
  }
  return direitos;
}

/** Troca de grátis padrão: só pode haver um (índice único no banco), então desmarca o anterior antes. */
async function liberarGratisPadrao(exceto?: string) {
  const admin = createAdminClient();
  let q = admin.from('planos').update({ padrao_gratis: false }).eq('padrao_gratis', true);
  if (exceto) q = q.neq('id', exceto);
  const { error } = await q;
  if (error) throw error;
}

function traduzirErroBanco(error: { code?: string; message?: string }): never {
  if (error.code === '23505') throw new ErroApp('CONFLITO', 'Já existe um pacote com esse endereço (slug).');
  if (error.code === '23514' && error.message?.includes('gratis')) {
    throw new ErroApp('ENTRADA_INVALIDA', 'O pacote grátis padrão precisa ter valor zero e não pode ser arquivado.');
  }
  throw error;
}

export async function criarPacote(entrada: PacoteEntrada) {
  const admin = createAdminClient();
  const direitos = prepararDireitos(entrada.direitos) ?? {};
  if (entrada.padrao_gratis) await liberarGratisPadrao();
  const { data, error } = await admin
    .from('planos')
    .insert({ ...entrada, direitos, gateways_ativos: entrada.gateways_ativos ?? [...GATEWAYS] })
    .select('id')
    .single();
  if (error) traduzirErroBanco(error);
  invalidarDireitos();
  return data;
}

export async function editarPacote(id: string, entrada: z.infer<typeof schemaEditar>) {
  const admin = createAdminClient();
  const { confirmarReducao, ...mudanca } = entrada;
  const atual = (await listarPacotes()).find((p) => p.id === id);
  if (!atual) throw new ErroApp('NAO_ENCONTRADO', 'Pacote não encontrado.');

  const direitos = prepararDireitos(mudanca.direitos);
  if (direitos && atual.assinantes > 0) {
    const perdas = reducoes(atual.direitos, direitos);
    if (perdas.length && !confirmarReducao) {
      throw new ErroApp('CONFLITO', `Isso tira funcionalidade de ${atual.assinantes} assinante(s). Confirme para salvar.`, {
        reducoes: perdas,
        assinantes: atual.assinantes,
      });
    }
  }
  if (mudanca.padrao_gratis === true && !atual.padrao_gratis) await liberarGratisPadrao(id);

  const { error } = await admin
    .from('planos')
    .update({ ...mudanca, ...(direitos ? { direitos } : {}) })
    .eq('id', id);
  if (error) traduzirErroBanco(error);
  invalidarDireitos();
}

/** Excluir de verdade só pacote que nunca teve assinatura; com histórico, arquiva (registro financeiro fica). */
export async function excluirPacote(id: string): Promise<'excluido' | 'arquivado'> {
  const admin = createAdminClient();
  const atual = (await listarPacotes()).find((p) => p.id === id);
  if (!atual) throw new ErroApp('NAO_ENCONTRADO', 'Pacote não encontrado.');
  if (atual.padrao_gratis) {
    throw new ErroApp('CONFLITO', 'O pacote grátis padrão não pode ser excluído. Marque outro como padrão antes.');
  }
  if (atual.assinaturasTotais > 0) {
    const { error } = await admin.from('planos').update({ status: 'arquivado' }).eq('id', id);
    if (error) throw error;
    invalidarDireitos();
    return 'arquivado';
  }
  const { error } = await admin.from('planos').delete().eq('id', id);
  if (error) throw error;
  return 'excluido';
}
