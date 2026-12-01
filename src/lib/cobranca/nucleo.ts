/**
 * Núcleo da cobrança recorrente no servidor (ADR-005): credenciais, registro de gateways e aplicação de
 * evento na máquina de estados do banco (migration 023).
 */
import 'server-only';
import crypto from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { decrypt } from '@/lib/payments/encryption';
import { invalidarDireitos } from '@/lib/entitlements/direitos';
import { logger } from '@/lib/logger';
import type { Credenciais, EventoAssinatura, GatewayAssinatura, IdGateway } from './tipos';

export const IDS_GATEWAY: IdGateway[] = ['asaas', 'stripe', 'mercadopago', 'paypal', 'pagarme'];

// Cada adaptador entra aqui na sua fase (F8–F12). Sem adaptador = gateway não aparece no checkout.
const GATEWAYS: Partial<Record<IdGateway, GatewayAssinatura>> = {};

export function registrarGateway(g: GatewayAssinatura) {
  GATEWAYS[g.id] = g;
}

export function gateway(id: string): GatewayAssinatura | null {
  return (IDS_GATEWAY as string[]).includes(id) ? (GATEWAYS[id as IdGateway] ?? null) : null;
}

/** Credenciais decifradas do gateway, ou null se não conectado/desligado. Nunca logar o retorno. */
export async function credenciais(id: IdGateway): Promise<Credenciais | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.from('gateway_configs').select('ativo, config_encrypted').eq('provider', id).maybeSingle();
  if (error) throw error;
  if (!data?.ativo) return null;
  const cifrado = (data.config_encrypted as { encrypted?: string } | null)?.encrypted;
  const segredos = cifrado ? decrypt(cifrado) : null;
  if (!segredos) {
    logger.error('credenciais do gateway não decifram (GATEWAY_ENCRYPTION_KEY mudou?)', { gateway: id });
    return null;
  }
  const { modo, ...resto } = segredos;
  return { modo: modo === 'producao' ? 'producao' : 'sandbox', segredos: resto };
}

/** Gateways que dá para oferecer agora: têm adaptador E estão conectados no super admin. */
export async function gatewaysDisponiveis(): Promise<IdGateway[]> {
  const ativos: IdGateway[] = [];
  for (const id of IDS_GATEWAY) {
    if (GATEWAYS[id] && (await credenciais(id))) ativos.push(id);
  }
  return ativos;
}

/** Comparação de segredo em tempo constante. */
export function mesmoSegredo(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Acha a assinatura local do evento: pelo id externo; se não achar e o evento trouxer a nossa referência,
 * por ela — e aí troca o id gravado pelo definitivo, mas SÓ se o gravado for provisório (ou vazio).
 * Id definitivo diferente = evento de outra assinatura: recusa (não sequestra a linha de ninguém).
 */
export async function localizarAssinatura(provider: IdGateway, evento: EventoAssinatura): Promise<{ id: string; user_id: string } | null> {
  const admin = createAdminClient();
  const { data: a, error } = await admin
    .from('assinaturas')
    .select('id, user_id')
    .eq('gateway', provider)
    .eq('external_subscription_id', evento.externalId)
    .maybeSingle();
  if (error) throw error;
  if (a || !evento.assinaturaId || !UUID.test(evento.assinaturaId)) return a;

  const { data: b, error: e2 } = await admin
    .from('assinaturas')
    .select('id, user_id, external_subscription_id')
    .eq('gateway', provider)
    .eq('id', evento.assinaturaId)
    .maybeSingle();
  if (e2) throw e2;
  if (!b) return null;
  const atual = b.external_subscription_id;
  const provisorio = !atual || (GATEWAYS[provider]?.idProvisorio?.(atual) ?? false);
  if (!provisorio) {
    logger.warn('[SECURITY] evento de gateway aponta para assinatura com outro id externo', { provider, eventId: evento.eventId, assinatura: b.id });
    return null;
  }
  const { error: e3 } = await admin
    .from('assinaturas')
    .update({ external_subscription_id: evento.externalId })
    .eq('id', b.id)
    .eq('gateway', provider);
  if (e3) throw e3;
  logger.info('id externo da assinatura confirmado pelo gateway', { provider, assinatura: b.id });
  return { id: b.id, user_id: b.user_id };
}

/**
 * Aplica o evento na máquina de estados. Devolve o status novo ou 'duplicado'. O dono da assinatura sai
 * do cache de direitos na hora — o pacote novo (ou o grátis) vale na próxima requisição.
 */
export async function aplicarEvento(provider: IdGateway, evento: EventoAssinatura): Promise<{ status: string; assinaturaId: string } | null> {
  const admin = createAdminClient();
  const a = await localizarAssinatura(provider, evento);
  if (!a) {
    logger.warn('webhook de assinatura sem assinatura local', { provider, eventId: evento.eventId });
    return null;
  }
  const { data: status, error: e2 } = await admin.rpc('aplicar_evento_assinatura', {
    p_assinatura: a.id,
    p_provider: provider,
    p_event_id: evento.eventId,
    p_tipo: evento.tipo,
    p_ocorrido: evento.ocorridoEm.toISOString(),
    p_periodo_fim: evento.periodoFim?.toISOString() ?? null,
    p_dados: evento.resumo as never,
  });
  if (e2) throw e2;
  invalidarDireitos(a.user_id);
  return { status: String(status), assinaturaId: a.id };
}
