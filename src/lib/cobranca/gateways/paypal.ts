/**
 * Adaptador PayPal (F11, ADR-005) — assinatura recorrente pelo PayPal Subscriptions (saldo ou cartão
 * dentro do PayPal). Docs: developer.paypal.com (Subscriptions v1, Catalog Products, Webhooks).
 * Credenciais em gateway_configs:
 *   client_id, client_secret  do app REST (Sandbox ou Live, conforme o modo)
 *   webhook_id                id do webhook cadastrado no app (usado para conferir a assinatura)
 *   modo                      sandbox | producao
 *
 * Fluxo: um plano por assinatura (o valor pode ter cupom; teste grátis vira ciclo TRIAL) → assinatura
 * → link `approve` onde a pessoa autoriza no PayPal. Webhook: conferido pela API do próprio PayPal
 * (`verify-webhook-signature` com o nosso webhook_id); só SUCCESS segue.
 */
import 'server-only';
import { ErroApp } from '@/lib/api/erros';
import { logger } from '@/lib/logger';
import { registrarGateway } from '../nucleo';
import type { Credenciais, EventoAssinatura, GatewayAssinatura, NovaAssinatura, SituacaoNoGateway } from '../tipos';

const BASE = { sandbox: 'https://api-m.sandbox.paypal.com', producao: 'https://api-m.paypal.com' } as const;
const NOME_PRODUTO = 'ServiçosFácil — pacotes';

// token OAuth em memória do processo (dura ~9 h no PayPal; renovamos antes)
const tokens = new Map<string, { valor: string; ate: number }>();

async function token(c: Credenciais): Promise<string> {
  const { client_id: id, client_secret: segredo } = c.segredos;
  if (!id || !segredo) throw new ErroApp('SERVICO_EXTERNO_INDISPONIVEL', 'PayPal sem Client ID/secret configurados.');
  const chave = `${c.modo}:${id}`;
  const guardado = tokens.get(chave);
  if (guardado && guardado.ate > Date.now()) return guardado.valor;
  const res = await fetch(`${BASE[c.modo]}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${segredo}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(15_000),
  });
  const j = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!res.ok || !j.access_token) throw new Error(`PayPal ${res.status}: ${j.error_description ?? 'falha ao autenticar'}`);
  tokens.set(chave, { valor: j.access_token, ate: Date.now() + Math.max((j.expires_in ?? 3600) - 300, 60) * 1000 });
  return j.access_token;
}

async function chamar<T>(c: Credenciais, metodo: 'GET' | 'POST', caminho: string, corpo?: unknown, idempotencia?: string): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${await token(c)}`, 'Content-Type': 'application/json' };
  if (idempotencia) headers['PayPal-Request-Id'] = idempotencia;
  const res = await fetch(`${BASE[c.modo]}${caminho}`, {
    method: metodo,
    headers,
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    signal: AbortSignal.timeout(15_000),
  });
  const texto = await res.text();
  const json = texto ? (JSON.parse(texto) as unknown) : {};
  if (!res.ok) {
    const j = json as { message?: string; name?: string; details?: { issue?: string }[] };
    throw new Error(`PayPal ${res.status}: ${j.details?.map((d) => d.issue).join('; ') || j.message || j.name || 'erro sem descrição'}`);
  }
  return json as T;
}

async function produto(c: Credenciais): Promise<string> {
  const lista = await chamar<{ products?: { id: string; name: string }[] }>(c, 'GET', '/v1/catalogs/products?page_size=20');
  const achado = lista.products?.find((p) => p.name === NOME_PRODUTO);
  if (achado) return achado.id;
  const novo = await chamar<{ id: string }>(c, 'POST', '/v1/catalogs/products', { name: NOME_PRODUTO, type: 'SERVICE', category: 'SOFTWARE' }, 'servicos-facil-produto');
  return novo.id;
}

interface AssinaturaPayPal {
  id: string;
  status?: 'APPROVAL_PENDING' | 'APPROVED' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED' | 'EXPIRED' | string;
  links?: { href: string; rel: string }[];
}

export const paypal: GatewayAssinatura = {
  id: 'paypal',
  formas: ['cartao'],

  async testarConexao(c) {
    try {
      tokens.delete(`${c.modo}:${c.segredos.client_id}`);
      await token(c);
      return { ok: true };
    } catch (e) {
      return { ok: false, detalhe: e instanceof Error ? e.message : 'falhou' };
    }
  },

  async criarAssinatura(c, nova: NovaAssinatura) {
    const valor = nova.pacote.valor.toFixed(2);
    const ciclos = [
      ...(nova.diasTeste > 0
        ? [{ frequency: { interval_unit: 'DAY', interval_count: nova.diasTeste }, tenure_type: 'TRIAL', sequence: 1, total_cycles: 1 }]
        : []),
      {
        frequency: { interval_unit: nova.pacote.periodicidade === 'anual' ? 'YEAR' : 'MONTH', interval_count: 1 },
        tenure_type: 'REGULAR',
        sequence: nova.diasTeste > 0 ? 2 : 1,
        total_cycles: 0,
        pricing_scheme: { fixed_price: { value: valor, currency_code: 'BRL' } },
      },
    ];
    const plano = await chamar<{ id: string }>(
      c,
      'POST',
      '/v1/billing/plans',
      {
        product_id: await produto(c),
        name: `Pacote ${nova.pacote.nome} (${nova.pacote.periodicidade})`.slice(0, 127),
        status: 'ACTIVE',
        billing_cycles: ciclos,
        payment_preferences: { auto_bill_outstanding: true, payment_failure_threshold: 3 },
      },
      `plano-${nova.assinaturaId}`,
    );
    const a = await chamar<AssinaturaPayPal>(
      c,
      'POST',
      '/v1/billing/subscriptions',
      {
        plan_id: plano.id,
        custom_id: nova.assinaturaId,
        subscriber: { email_address: nova.cliente.email },
        application_context: {
          brand_name: 'ServiçosFácil',
          locale: 'pt-BR',
          shipping_preference: 'NO_SHIPPING',
          user_action: 'SUBSCRIBE_NOW',
          return_url: nova.urlRetorno,
          cancel_url: nova.urlRetorno,
        },
      },
      `assinatura-${nova.assinaturaId}`,
    );
    const aprovar = a.links?.find((l) => l.rel === 'approve')?.href;
    if (!aprovar) throw new Error('PayPal não devolveu o link de aprovação');
    return { externalId: a.id, urlPagamento: aprovar };
  },

  async cancelar(c, externalId) {
    const id = encodeURIComponent(externalId);
    try {
      await chamar(c, 'POST', `/v1/billing/subscriptions/${id}/cancel`, { reason: 'Cancelada pelo assinante no ServiçosFácil' });
    } catch (e) {
      // assinatura que nunca foi aprovada não aceita cancelamento — e também não cobra: segue
      const s = await chamar<AssinaturaPayPal>(c, 'GET', `/v1/billing/subscriptions/${id}`);
      if (s.status === 'ACTIVE' || s.status === 'SUSPENDED' || s.status === 'APPROVED') throw e;
    }
  },

  async consultar(c, externalId): Promise<SituacaoNoGateway> {
    const s = await chamar<AssinaturaPayPal>(c, 'GET', `/v1/billing/subscriptions/${encodeURIComponent(externalId)}`);
    switch (s.status) {
      case 'ACTIVE':
        return { status: 'ativa' }; // sem fim de período: pagamento chega pelo webhook
      case 'SUSPENDED':
        return { status: 'atrasada' };
      case 'CANCELLED':
      case 'EXPIRED':
        return { status: 'cancelada' };
      default:
        return { status: 'pendente' };
    }
  },

  async lerWebhook(c, corpoBruto, cabecalhos): Promise<EventoAssinatura | null> {
    const webhookId = c.segredos.webhook_id;
    const campos = {
      auth_algo: cabecalhos.get('paypal-auth-algo'),
      cert_url: cabecalhos.get('paypal-cert-url'),
      transmission_id: cabecalhos.get('paypal-transmission-id'),
      transmission_sig: cabecalhos.get('paypal-transmission-sig'),
      transmission_time: cabecalhos.get('paypal-transmission-time'),
    };
    if (!webhookId || Object.values(campos).some((v) => !v)) throw new Error('webhook do PayPal sem cabeçalhos de assinatura ou sem webhook_id');
    // o certificado só pode vir do PayPal (a API confere, mas não deixamos URL arbitrária chegar lá)
    const cert = new URL(campos.cert_url!);
    if (cert.protocol !== 'https:' || !/(^|\.)paypal\.com$/.test(cert.hostname)) throw new Error('cert_url do webhook não é do PayPal');

    const ev = JSON.parse(corpoBruto) as {
      id?: string;
      event_type?: string;
      create_time?: string;
      resource?: { id?: string; billing_agreement_id?: string; custom_id?: string; amount?: { total?: string } };
    };
    let status: string | undefined;
    try {
      const r = await chamar<{ verification_status?: string }>(c, 'POST', '/v1/notifications/verify-webhook-signature', { ...campos, webhook_id: webhookId, webhook_event: ev });
      status = r.verification_status;
    } catch (e) {
      logger.warn('PayPal não respondeu ao conferir webhook', { erro: e instanceof Error ? e.message : String(e) });
      throw new ErroApp('SERVICO_EXTERNO_INDISPONIVEL', 'PayPal não respondeu ao conferir o aviso.');
    }
    if (status !== 'SUCCESS') throw new Error('assinatura do webhook do PayPal não confere');

    const ocorridoEm = ev.create_time ? new Date(ev.create_time) : new Date();
    const r = ev.resource ?? {};
    switch (ev.event_type) {
      case 'PAYMENT.SALE.COMPLETED':
        if (!r.id || !r.billing_agreement_id) return null; // venda avulsa não é deste webhook
        return {
          eventId: `sale:${r.id}:paga`,
          tipo: 'pagamento_confirmado',
          externalId: r.billing_agreement_id,
          assinaturaId: r.custom_id,
          ocorridoEm,
          resumo: { evento: ev.event_type, venda: r.id, valor: r.amount?.total },
        };
      case 'BILLING.SUBSCRIPTION.PAYMENT.FAILED':
      case 'BILLING.SUBSCRIPTION.SUSPENDED':
        if (!r.id || !ev.id) return null;
        return { eventId: `evt:${ev.id}`, tipo: 'pagamento_falhou', externalId: r.id, ocorridoEm, resumo: { evento: ev.event_type } };
      case 'BILLING.SUBSCRIPTION.CANCELLED':
      case 'BILLING.SUBSCRIPTION.EXPIRED':
        if (!r.id) return null;
        return { eventId: `sub:${r.id}:encerrada`, tipo: 'assinatura_cancelada', externalId: r.id, ocorridoEm, resumo: { evento: ev.event_type } };
      default:
        return null; // ACTIVATED, CREATED etc.: quem libera é o pagamento
    }
  },
};

registrarGateway(paypal);
