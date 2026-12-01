/**
 * Adaptador Stripe (F9, ADR-005) — cartão recorrente pelo Stripe Billing.
 * Docs: docs.stripe.com (Checkout Sessions em modo `subscription`, Webhooks). Credenciais em
 * gateway_configs (super admin › Pagamentos):
 *   secret_key      sk_test_... (sandbox) ou sk_live_... (produção) — também aceita chave restrita rk_
 *   webhook_secret  "Signing secret" do endpoint (whsec_...)
 *   modo            sandbox | producao
 *
 * Fluxo: o checkout abre uma Checkout Session (a página do Stripe coleta o cartão, inclusive no teste
 * grátis). A assinatura do Stripe (`sub_...`) só existe depois que a pessoa conclui, então o id externo
 * começa como o da sessão (`cs_...`, provisório) e é trocado pelo `sub_...` no primeiro webhook que traz
 * a nossa referência (`metadata.assinatura_id`) — ver `aplicarEvento` no núcleo.
 */
import 'server-only';
import crypto from 'node:crypto';
import { ErroApp } from '@/lib/api/erros';
import { registrarGateway } from '../nucleo';
import type { Credenciais, EventoAssinatura, GatewayAssinatura, NovaAssinatura, SituacaoNoGateway } from '../tipos';

const API = 'https://api.stripe.com/v1';
/** tolerância entre o carimbo do webhook e o relógio daqui (a mesma das bibliotecas oficiais) */
const TOLERANCIA_S = 300;

type Valor = string | number | boolean | undefined | null | Valor[] | { [k: string]: Valor };

/** Codifica objeto aninhado no formato de formulário do Stripe: a[b][0][c]=x */
export function formulario(obj: Record<string, Valor>, prefixo = ''): string[] {
  const partes: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const chave = prefixo ? `${prefixo}[${k}]` : k;
    if (Array.isArray(v)) {
      v.forEach((item, i) => {
        if (item !== null && typeof item === 'object') partes.push(...formulario(item as Record<string, Valor>, `${chave}[${i}]`));
        else if (item !== undefined && item !== null) partes.push(`${encodeURIComponent(`${chave}[${i}]`)}=${encodeURIComponent(String(item))}`);
      });
    } else if (typeof v === 'object') {
      partes.push(...formulario(v, chave));
    } else {
      partes.push(`${encodeURIComponent(chave)}=${encodeURIComponent(String(v))}`);
    }
  }
  return partes;
}

function conferirChave(c: Credenciais): string {
  const chave = c.segredos.secret_key;
  if (!chave) throw new ErroApp('SERVICO_EXTERNO_INDISPONIVEL', 'Stripe sem chave secreta configurada.');
  // chave de produção no modo sandbox (ou o contrário) cobra de verdade quem estava testando — recusa antes
  const deTeste = /^(sk|rk)_test_/.test(chave);
  const deProducao = /^(sk|rk)_live_/.test(chave);
  if ((c.modo === 'sandbox' && !deTeste) || (c.modo === 'producao' && !deProducao)) {
    throw new Error(`a chave do Stripe não é de ${c.modo === 'sandbox' ? 'teste (sk_test_)' : 'produção (sk_live_)'}`);
  }
  return chave;
}

async function chamar<T>(
  c: Credenciais,
  metodo: 'GET' | 'POST' | 'DELETE',
  caminho: string,
  corpo?: Record<string, Valor>,
  idempotencia?: string,
): Promise<T> {
  const chave = conferirChave(c);
  const headers: Record<string, string> = {
    Authorization: `Bearer ${chave}`,
    'User-Agent': 'servicos-facil',
  };
  if (corpo) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  // repetir a criação (rede caiu no meio) devolve a MESMA sessão em vez de abrir outra
  if (idempotencia) headers['Idempotency-Key'] = idempotencia;
  const res = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers,
    body: corpo ? formulario(corpo).join('&') : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const texto = await res.text();
  const json = texto ? (JSON.parse(texto) as unknown) : {};
  if (!res.ok) {
    const erro = (json as { error?: { message?: string; code?: string } }).error;
    throw new Error(`Stripe ${res.status}: ${erro?.message ?? erro?.code ?? 'erro sem descrição'}`);
  }
  return json as T;
}

const segundos = (s?: number | null) => (typeof s === 'number' && s > 0 ? new Date(s * 1000) : undefined);

/**
 * Confere o cabeçalho `Stripe-Signature` (t=...,v1=...,v1=...): HMAC-SHA256 de `${t}.${corpoBruto}` com
 * o signing secret, comparado em tempo constante com cada `v1`; carimbo fora da tolerância é recusado
 * (reenvio de webhook capturado). Outros esquemas (v0) são ignorados — evita rebaixamento.
 */
export function conferirAssinaturaStripe(corpoBruto: string, cabecalho: string | null, segredo: string | undefined, agoraS = Math.floor(Date.now() / 1000)) {
  if (!cabecalho || !segredo) throw new Error('webhook do Stripe sem assinatura ou sem segredo configurado');
  let t: number | null = null;
  const v1: string[] = [];
  for (const parte of cabecalho.split(',')) {
    const i = parte.indexOf('=');
    if (i < 0) continue;
    const k = parte.slice(0, i).trim();
    const v = parte.slice(i + 1).trim();
    if (k === 't') t = /^\d+$/.test(v) ? Number(v) : null;
    else if (k === 'v1' && /^[0-9a-f]{64}$/i.test(v)) v1.push(v.toLowerCase());
  }
  if (t === null || v1.length === 0) throw new Error('cabeçalho Stripe-Signature malformado');
  const esperado = Buffer.from(crypto.createHmac('sha256', segredo).update(`${t}.${corpoBruto}`, 'utf8').digest('hex'));
  const confere = v1.some((s) => crypto.timingSafeEqual(Buffer.from(s), esperado));
  if (!confere) throw new Error('assinatura do webhook do Stripe não confere');
  if (Math.abs(agoraS - t) > TOLERANCIA_S) throw new Error('webhook do Stripe fora da janela de tempo');
}

interface Sessao {
  id: string;
  url?: string | null;
  status?: 'open' | 'complete' | 'expired';
  subscription?: string | { id: string } | null;
  customer?: string | null;
}
interface AssinaturaStripe {
  id: string;
  status: string;
  current_period_end?: number;
  items?: { data?: { current_period_end?: number }[] };
  metadata?: Record<string, string>;
}
interface Fatura {
  id: string;
  amount_paid?: number;
  billing_reason?: string;
  // API até 2025-03: campos no topo; a partir de 2025-03-31: dentro de `parent.subscription_details`
  subscription?: string | null;
  subscription_details?: { metadata?: Record<string, string> } | null;
  parent?: { subscription_details?: { subscription?: string; metadata?: Record<string, string> } | null } | null;
  lines?: { data?: { period?: { end?: number } }[] };
}

const idDe = (x: string | { id: string } | null | undefined) => (typeof x === 'string' ? x : x?.id);

function daFatura(f: Fatura) {
  return {
    subscription: f.parent?.subscription_details?.subscription ?? f.subscription ?? undefined,
    assinaturaId: f.parent?.subscription_details?.metadata?.assinatura_id ?? f.subscription_details?.metadata?.assinatura_id,
    periodoFim: segundos(f.lines?.data?.[0]?.period?.end),
  };
}

function situacao(s: AssinaturaStripe): SituacaoNoGateway {
  switch (s.status) {
    case 'active':
      return { status: 'ativa', periodoFim: segundos(s.current_period_end ?? s.items?.data?.[0]?.current_period_end) };
    case 'trialing':
      // teste grátis não é pagamento: sem periodoFim a reconciliação não "confirma" nada
      return { status: 'ativa' };
    case 'past_due':
    case 'unpaid':
      return { status: 'atrasada' };
    case 'canceled':
    case 'incomplete_expired':
      return { status: 'cancelada' };
    default:
      return { status: 'pendente' };
  }
}

export const stripe: GatewayAssinatura = {
  id: 'stripe',
  formas: ['cartao'],

  idProvisorio: (externalId) => externalId.startsWith('cs_'),

  async testarConexao(c) {
    try {
      await chamar(c, 'GET', '/customers?limit=1');
      return { ok: true };
    } catch (e) {
      return { ok: false, detalhe: e instanceof Error ? e.message : 'falhou' };
    }
  },

  async criarAssinatura(c, nova: NovaAssinatura) {
    const centavos = Math.round(nova.pacote.valor * 100);
    if (centavos < 100) throw new ErroApp('ENTRADA_INVALIDA', 'Valor abaixo do mínimo aceito pelo Stripe.');
    const sessao = await chamar<Sessao>(
      c,
      'POST',
      '/checkout/sessions',
      {
        mode: 'subscription',
        locale: 'pt-BR',
        customer_email: nova.cliente.email,
        client_reference_id: nova.assinaturaId,
        success_url: nova.urlRetorno,
        cancel_url: nova.urlRetorno,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'brl',
              unit_amount: centavos,
              recurring: { interval: nova.pacote.periodicidade === 'anual' ? 'year' : 'month' },
              product_data: { name: `ServiçosFácil — pacote ${nova.pacote.nome}`.slice(0, 250) },
            },
          },
        ],
        metadata: { assinatura_id: nova.assinaturaId },
        subscription_data: {
          metadata: { assinatura_id: nova.assinaturaId },
          trial_period_days: nova.diasTeste > 0 ? nova.diasTeste : undefined,
        },
      },
      `checkout-${nova.assinaturaId}`,
    );
    if (!sessao.url) throw new Error('Stripe não devolveu a página de pagamento');
    // no teste grátis o Stripe também precisa do cartão: o link vai sempre
    return { externalId: sessao.id, customerId: sessao.customer ?? undefined, urlPagamento: sessao.url };
  },

  async cancelar(c, externalId) {
    if (externalId.startsWith('cs_')) {
      const s = await chamar<Sessao>(c, 'GET', `/checkout/sessions/${encodeURIComponent(externalId)}`);
      const sub = idDe(s.subscription);
      if (sub) {
        await chamar(c, 'DELETE', `/subscriptions/${encodeURIComponent(sub)}`);
      } else if (s.status === 'open') {
        await chamar(c, 'POST', `/checkout/sessions/${encodeURIComponent(externalId)}/expire`, {});
      }
      return;
    }
    await chamar(c, 'DELETE', `/subscriptions/${encodeURIComponent(externalId)}`);
  },

  async consultar(c, externalId): Promise<SituacaoNoGateway> {
    if (externalId.startsWith('cs_')) {
      const s = await chamar<Sessao>(c, 'GET', `/checkout/sessions/${encodeURIComponent(externalId)}`);
      if (s.status === 'expired') return { status: 'cancelada' };
      const sub = idDe(s.subscription);
      if (!sub) return { status: 'pendente' };
      return situacao(await chamar<AssinaturaStripe>(c, 'GET', `/subscriptions/${encodeURIComponent(sub)}`));
    }
    return situacao(await chamar<AssinaturaStripe>(c, 'GET', `/subscriptions/${encodeURIComponent(externalId)}`));
  },

  async lerWebhook(c, corpoBruto, cabecalhos): Promise<EventoAssinatura | null> {
    conferirAssinaturaStripe(corpoBruto, cabecalhos.get('stripe-signature'), c.segredos.webhook_secret);
    const ev = JSON.parse(corpoBruto) as { id?: string; type?: string; created?: number; livemode?: boolean; data?: { object?: unknown } };
    // evento de teste chegando na conta de produção (ou o contrário) não mexe em assinatura
    if (typeof ev.livemode === 'boolean' && ev.livemode !== (c.modo === 'producao')) return null;
    const ocorridoEm = segundos(ev.created) ?? new Date();
    const obj = ev.data?.object;

    if (ev.type === 'invoice.paid' || ev.type === 'invoice.payment_failed') {
      const f = obj as Fatura;
      const d = daFatura(f);
      if (!f?.id || !d.subscription) return null; // fatura avulsa não é deste webhook
      if (ev.type === 'invoice.paid') {
        // fatura zerada = início do teste grátis: não é pagamento (o acesso do teste já foi dado no checkout)
        if (!f.amount_paid) return null;
        return {
          eventId: `inv:${f.id}:paga`,
          tipo: 'pagamento_confirmado',
          externalId: d.subscription,
          assinaturaId: d.assinaturaId,
          ocorridoEm,
          periodoFim: d.periodoFim,
          resumo: { evento: ev.type, fatura: f.id, valor: f.amount_paid / 100, motivo: f.billing_reason },
        };
      }
      return {
        eventId: `inv:${f.id}:falhou`,
        tipo: 'pagamento_falhou',
        externalId: d.subscription,
        assinaturaId: d.assinaturaId,
        ocorridoEm,
        resumo: { evento: ev.type, fatura: f.id },
      };
    }
    if (ev.type === 'customer.subscription.deleted') {
      const s = obj as AssinaturaStripe;
      if (!s?.id) return null;
      return {
        eventId: `sub:${s.id}:encerrada`,
        tipo: 'assinatura_cancelada',
        externalId: s.id,
        assinaturaId: s.metadata?.assinatura_id,
        ocorridoEm,
        resumo: { evento: ev.type },
      };
    }
    if (ev.type === 'checkout.session.expired') {
      const s = obj as Sessao;
      if (!s?.id) return null;
      // checkout abandonado: a linha local (pendente) é encerrada
      return { eventId: `cs:${s.id}:expirada`, tipo: 'assinatura_cancelada', externalId: s.id, ocorridoEm, resumo: { evento: ev.type } };
    }
    return null;
  },
};

registrarGateway(stripe);
