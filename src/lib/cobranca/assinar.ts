/**
 * Checkout de assinatura (ADR-005): cria a linha local, reserva cupom, abre a assinatura no gateway e
 * devolve a página de pagamento. Acesso ao pacote só depois do webhook confirmado — com uma exceção:
 * pacote com dias de teste dá acesso já no teste (a 1ª cobrança vence no fim dele).
 */
import 'server-only';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { ErroApp } from '@/lib/api/erros';
import { validateCNPJ, validateCPF } from '@/lib/security/sanitize';
import { logger } from '@/lib/logger';
import { invalidarDireitos } from '@/lib/entitlements/direitos';
import { credenciais, gateway, gatewaysDisponiveis, IDS_GATEWAY } from './nucleo';
import type { FormaPagamento, IdGateway } from './tipos';
import './gateways';

export const schemaAssinar = z
  .object({
    plano_id: z.string().uuid(),
    periodicidade: z.enum(['mensal', 'anual']),
    gateway: z.enum(IDS_GATEWAY as [IdGateway, ...IdGateway[]]),
    forma: z.enum(['pix', 'boleto', 'cartao']),
    cupom: z.string().trim().min(3).max(30).optional(),
    /** CPF ou CNPJ — Asaas e outros gateways brasileiros exigem para emitir cobrança */
    documento: z.string().trim().max(20).optional(),
  })
  .strict();

const VIVAS = ['ativa', 'em_carencia', 'pendente_pagamento'];

/** Formas de pagamento oferecíveis agora para um pacote (gateway com adaptador, conectado e aceito no pacote). */
export async function opcoesDePagamento(gatewaysDoPacote: string[]) {
  const disponiveis = await gatewaysDisponiveis();
  return disponiveis
    .filter((id) => gatewaysDoPacote.includes(id))
    .map((id) => ({ gateway: id, formas: gateway(id)!.formas }));
}

export async function iniciarAssinatura(entrada: {
  userId: string;
  email: string;
  nome: string;
  urlBase: string;
  dados: z.infer<typeof schemaAssinar>;
}): Promise<{ urlPagamento?: string; emTeste: boolean }> {
  const admin = createAdminClient();
  const { dados } = entrada;

  const { data: plano, error } = await admin
    .from('planos')
    .select('id, nome, valor_mensal, valor_anual, status, padrao_gratis, dias_teste, gateways_ativos')
    .eq('id', dados.plano_id)
    .maybeSingle();
  if (error) throw error;
  if (!plano || plano.status !== 'publicado' || plano.padrao_gratis) throw new ErroApp('NAO_ENCONTRADO', 'Pacote indisponível.');

  const valorCheio = dados.periodicidade === 'anual' ? plano.valor_anual : plano.valor_mensal;
  if (valorCheio === null || Number(valorCheio) <= 0) throw new ErroApp('ENTRADA_INVALIDA', 'Este pacote não tem essa periodicidade.');

  if (dados.documento) {
    const d = dados.documento.replace(/\D/g, '');
    if (!(d.length === 11 ? validateCPF(d) : d.length === 14 ? validateCNPJ(d) : false)) {
      throw new ErroApp('ENTRADA_INVALIDA', 'CPF ou CNPJ inválido.');
    }
  }

  const g = gateway(dados.gateway);
  const c = g ? await credenciais(g.id) : null;
  if (!g || !c || !(plano.gateways_ativos ?? []).includes(dados.gateway) || !g.formas.includes(dados.forma as FormaPagamento)) {
    throw new ErroApp('ENTRADA_INVALIDA', 'Essa forma de pagamento não está disponível agora.');
  }

  const { data: atuais, error: e1 } = await admin.from('assinaturas').select('id, status, plano_id').eq('user_id', entrada.userId);
  if (e1) throw e1;
  if ((atuais ?? []).some((a) => a.status === 'ativa' || a.status === 'em_carencia')) {
    throw new ErroApp('CONFLITO', 'Você já tem uma assinatura ativa. Para trocar de pacote, use "Minha assinatura".');
  }
  // checkout abandonado antes não fica pendurado
  const pendentes = (atuais ?? []).filter((a) => a.status === 'pendente_pagamento').map((a) => a.id);
  if (pendentes.length) await admin.from('assinaturas').update({ status: 'expirada' }).in('id', pendentes);

  let valor = Number(valorCheio);
  let cupomId: string | null = null;
  if (dados.cupom) {
    const { data: cupom, error: e2 } = await admin.rpc('reservar_cupom', { p_codigo: dados.cupom, p_plano: plano.id });
    if (e2) throw e2;
    const reservado = Array.isArray(cupom) ? cupom[0] : null;
    if (!reservado) throw new ErroApp('ENTRADA_INVALIDA', 'Cupom inválido, vencido ou esgotado.');
    cupomId = reservado.id;
    valor = reservado.tipo_desconto === 'percentual' ? valor * (1 - Number(reservado.valor_desconto) / 100) : valor - Number(reservado.valor_desconto);
    valor = Math.max(Math.round(valor * 100) / 100, 1); // gateway não aceita cobrança zerada
  }

  // teste grátis só na primeira vez neste pacote
  const jaTeveEste = (atuais ?? []).some((a) => a.plano_id === plano.id && !pendentes.includes(a.id));
  const emTeste = plano.dias_teste > 0 && !jaTeveEste;
  const agora = new Date();
  const fimTeste = emTeste ? new Date(agora.getTime() + plano.dias_teste * 86_400_000) : null;

  const { data: nova, error: e3 } = await admin
    .from('assinaturas')
    .insert({
      user_id: entrada.userId,
      plano_id: plano.id,
      cupom_id: cupomId,
      status: emTeste ? 'ativa' : 'pendente_pagamento',
      periodicidade: dados.periodicidade,
      valor_pago: valor,
      gateway: dados.gateway,
      metodo: dados.forma,
      inicio_em: emTeste ? agora.toISOString() : null,
      expira_em: fimTeste?.toISOString() ?? null,
      em_teste_ate: fimTeste?.toISOString() ?? null,
    })
    .select('id')
    .single();
  if (e3) throw e3;

  try {
    const criada = await g.criarAssinatura(c, {
      assinaturaId: nova.id,
      cliente: { nome: entrada.nome, email: entrada.email, documento: dados.documento },
      pacote: { nome: plano.nome, valor, periodicidade: dados.periodicidade },
      forma: dados.forma as FormaPagamento,
      diasTeste: emTeste ? plano.dias_teste : 0,
      urlRetorno: `${entrada.urlBase}/assinatura?retorno=1`,
    });
    const { error: e4 } = await admin
      .from('assinaturas')
      .update({ external_subscription_id: criada.externalId, gateway_customer_id: criada.customerId ?? null })
      .eq('id', nova.id);
    if (e4) throw e4;
    if (emTeste) invalidarDireitos(entrada.userId);
    return { urlPagamento: criada.urlPagamento, emTeste };
  } catch (e) {
    await admin.from('assinaturas').update({ status: 'cancelada', cancelado_em: new Date().toISOString() }).eq('id', nova.id);
    if (cupomId) await admin.rpc('liberar_cupom', { p_cupom: cupomId });
    logger.error('gateway recusou criar assinatura', { gateway: g.id, assinatura: nova.id, erro: e instanceof Error ? e.message : String(e) });
    throw new ErroApp('SERVICO_EXTERNO_INDISPONIVEL', 'O gateway de pagamento não respondeu. Tente de novo ou escolha outra forma.');
  }
}

/** Situação da assinatura de quem está logado, para a tela "Minha assinatura". */
export async function minhaAssinatura(userId: string) {
  const admin = createAdminClient();
  const { data: assinaturas, error } = await admin
    .from('assinaturas')
    .select('id, status, periodicidade, valor_pago, gateway, metodo, inicio_em, expira_em, em_teste_ate, carencia_ate, cancelar_no_fim_do_ciclo, created_at, planos(nome)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10);
  if (error) throw error;
  const atual = (assinaturas ?? []).find((a) => VIVAS.includes(a.status)) ?? null;
  const { data: eventos } = atual
    ? await admin.from('assinatura_eventos').select('tipo, status_depois, recebido_em').eq('assinatura_id', atual.id).order('recebido_em', { ascending: false }).limit(20)
    : { data: [] };
  const { data: direitos } = await admin.rpc('direitos_do_usuario', { p_user: userId });
  return { atual, anteriores: (assinaturas ?? []).filter((a) => a !== atual), eventos: eventos ?? [], direitos: direitos ?? {} };
}

/** Cancela no gateway (para de cobrar) e marca para acabar no fim do período já pago. */
export async function cancelarMinhaAssinatura(userId: string) {
  const admin = createAdminClient();
  const { data: a, error } = await admin
    .from('assinaturas')
    .select('id, gateway, external_subscription_id, status')
    .eq('user_id', userId)
    .in('status', ['ativa', 'em_carencia'])
    .maybeSingle();
  if (error) throw error;
  if (!a) throw new ErroApp('NAO_ENCONTRADO', 'Você não tem assinatura ativa.');
  const g = a.gateway ? gateway(a.gateway) : null;
  const c = g ? await credenciais(g.id) : null;
  if (g && c && a.external_subscription_id) await g.cancelar(c, a.external_subscription_id);
  const { error: e2 } = await admin.rpc('aplicar_evento_assinatura', {
    p_assinatura: a.id,
    p_provider: a.gateway ?? 'local',
    p_event_id: `cancelamento-pelo-usuario:${a.id}`,
    p_tipo: 'assinatura_cancelada',
    p_ocorrido: new Date().toISOString(),
    p_dados: { origem: 'usuario' },
  });
  if (e2) throw e2;
  invalidarDireitos(userId);
}
