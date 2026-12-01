/**
 * Adaptador Pagar.me (F12, ADR-005) — assinatura avulsa (sem plano) no BOLETO pela API core v5.
 * Docs: docs.pagar.me (Assinaturas, Faturas, Cobranças, Webhooks). Credenciais em gateway_configs:
 *   secret_key                    sk_test_... (sandbox) ou sk_... (produção) — Basic Auth, senha vazia
 *   webhook_usuario/webhook_senha opcionais: autenticação básica do webhook, se configurada no painel
 *   modo                          sandbox | producao
 *
 * Por que só boleto: cartão no Pagar.me exige coletar o número do cartão na NOSSA página (checkout
 * transparente + token), o que traz o servidor para o escopo PCI. Cartão fica com Stripe, Mercado Pago e
 * PayPal, que usam página própria. (ADR-005 › Decisão F12.)
 *
 * Webhook = AVISO: a documentação pública do Pagar.me não descreve assinatura criptográfica do webhook,
 * então nada no corpo é confiado — o adaptador busca a fatura/assinatura na API com a nossa chave e
 * decide pelo que ela devolve (modelo "puxar"). Autenticação básica, se configurada, é exigida também.
 */
import 'server-only';
import { ErroApp } from '@/lib/api/erros';
import { logger } from '@/lib/logger';
import { mesmoSegredo, registrarGateway } from '../nucleo';
import type { Credenciais, EventoAssinatura, GatewayAssinatura, NovaAssinatura, SituacaoNoGateway } from '../tipos';

const API = 'https://api.pagar.me/core/v5';

function conferirChave(c: Credenciais): string {
  const chave = c.segredos.secret_key;
  if (!chave) throw new ErroApp('SERVICO_EXTERNO_INDISPONIVEL', 'Pagar.me sem chave secreta configurada.');
  const deTeste = chave.startsWith('sk_test_');
  if (c.modo === 'sandbox' && !deTeste) throw new Error('a chave do Pagar.me não é de teste (sk_test_)');
  if (c.modo === 'producao' && deTeste) throw new Error('chave de teste (sk_test_) no modo produção');
  return chave;
}

async function chamar<T>(c: Credenciais, metodo: 'GET' | 'POST' | 'DELETE', caminho: string, corpo?: unknown, idempotencia?: string): Promise<T> {
  const chave = conferirChave(c);
  const headers: Record<string, string> = {
    Authorization: `Basic ${Buffer.from(`${chave}:`).toString('base64')}`,
    'Content-Type': 'application/json',
    'User-Agent': 'servicos-facil',
  };
  if (idempotencia) headers['Idempotency-Key'] = idempotencia;
  const res = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers,
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    signal: AbortSignal.timeout(15_000),
  });
  const texto = await res.text();
  const json = texto ? (JSON.parse(texto) as unknown) : {};
  if (!res.ok) {
    const j = json as { message?: string; errors?: Record<string, string[]> };
    const detalhes = j.errors ? Object.values(j.errors).flat().join('; ') : '';
    throw new Error(`Pagar.me ${res.status}: ${detalhes || j.message || 'erro sem descrição'}`);
  }
  return json as T;
}

const soDigitos = (s?: string) => (s ?? '').replace(/\D/g, '');
const data = (s?: string | null) => {
  const d = s ? new Date(s) : null;
  return d && !Number.isNaN(d.getTime()) ? d : undefined;
};

interface Fatura {
  id: string;
  status?: 'pending' | 'paid' | 'canceled' | 'scheduled' | 'failed' | string;
  subscription?: { id?: string } | null;
  subscription_id?: string;
  cycle?: { end_at?: string } | null;
  charge?: { id?: string; status?: string; last_transaction?: { pdf?: string; url?: string } } | null;
  amount?: number;
}
interface AssinaturaPM {
  id: string;
  status?: 'active' | 'canceled' | 'future' | 'failed' | string;
  current_cycle?: { end_at?: string } | null;
}

async function linkDoBoleto(c: Credenciais, subscriptionId: string): Promise<string | undefined> {
  try {
    const faturas = await chamar<{ data?: Fatura[] }>(c, 'GET', `/invoices?subscription_id=${encodeURIComponent(subscriptionId)}&size=1`);
    const f = faturas.data?.[0];
    const t = f?.charge?.last_transaction;
    if (t?.pdf || t?.url) return t.pdf ?? t.url;
    if (!f?.charge?.id) return undefined;
    const cobranca = await chamar<{ last_transaction?: { pdf?: string; url?: string } }>(c, 'GET', `/charges/${encodeURIComponent(f.charge.id)}`);
    return cobranca.last_transaction?.pdf ?? cobranca.last_transaction?.url;
  } catch (e) {
    // sem o link a assinatura segue criada (pendente); a pessoa cai em "Minha assinatura". Se o Pagar.me
    // envia o boleto por e-mail depende da configuração da conta — conferir no sandbox (ESTADO › Roteiro).
    logger.warn('Pagar.me: assinatura criada sem link do boleto', { erro: e instanceof Error ? e.message : String(e) });
    return undefined;
  }
}

export const pagarme: GatewayAssinatura = {
  id: 'pagarme',
  formas: ['boleto'],

  async testarConexao(c) {
    try {
      await chamar(c, 'GET', '/customers?size=1');
      return { ok: true };
    } catch (e) {
      return { ok: false, detalhe: e instanceof Error ? e.message : 'falhou' };
    }
  },

  async criarAssinatura(c, nova: NovaAssinatura) {
    const documento = soDigitos(nova.cliente.documento);
    if (documento.length !== 11 && documento.length !== 14) {
      throw new ErroApp('ENTRADA_INVALIDA', 'Para pagar pelo Pagar.me, informe um CPF ou CNPJ válido.');
    }
    const inicio = nova.diasTeste > 0 ? new Date(Date.now() + nova.diasTeste * 86_400_000) : undefined;
    const s = await chamar<AssinaturaPM>(
      c,
      'POST',
      '/subscriptions',
      {
        code: nova.assinaturaId,
        payment_method: 'boleto',
        currency: 'BRL',
        interval: nova.pacote.periodicidade === 'anual' ? 'year' : 'month',
        interval_count: 1,
        billing_type: 'prepaid',
        installments: 1,
        boleto_due_days: 3,
        ...(inicio ? { start_at: inicio.toISOString() } : {}),
        customer: {
          name: nova.cliente.nome.slice(0, 64),
          email: nova.cliente.email,
          document: documento,
          document_type: documento.length === 11 ? 'CPF' : 'CNPJ',
          type: documento.length === 11 ? 'individual' : 'company',
        },
        items: [
          {
            description: `ServiçosFácil — pacote ${nova.pacote.nome}`.slice(0, 256),
            quantity: 1,
            pricing_scheme: { scheme_type: 'unit', price: Math.round(nova.pacote.valor * 100) },
          },
        ],
        metadata: { assinatura_id: nova.assinaturaId },
      },
      `assinatura-${nova.assinaturaId}`,
    );
    return { externalId: s.id, urlPagamento: nova.diasTeste > 0 ? undefined : await linkDoBoleto(c, s.id) };
  },

  async cancelar(c, externalId) {
    await chamar(c, 'DELETE', `/subscriptions/${encodeURIComponent(externalId)}`, { cancel_pending_invoices: true });
  },

  async consultar(c, externalId): Promise<SituacaoNoGateway> {
    const s = await chamar<AssinaturaPM>(c, 'GET', `/subscriptions/${encodeURIComponent(externalId)}`);
    if (s.status === 'canceled') return { status: 'cancelada' };
    if (s.status === 'failed') return { status: 'atrasada' };
    // sem fim de período: pagamento chega pelo webhook (fatura paga, conferida na API)
    return { status: s.status === 'active' ? 'ativa' : 'pendente' };
  },

  async lerWebhook(c, corpoBruto, cabecalhos): Promise<EventoAssinatura | null> {
    const { webhook_usuario: usuario, webhook_senha: senha } = c.segredos;
    if (usuario || senha) {
      const auth = cabecalhos.get('authorization') ?? '';
      const esperado = `Basic ${Buffer.from(`${usuario ?? ''}:${senha ?? ''}`).toString('base64')}`;
      if (!mesmoSegredo(auth, esperado)) throw new Error('autenticação básica do webhook do Pagar.me não confere');
    }
    const ev = JSON.parse(corpoBruto) as { type?: string; data?: { id?: string } };
    const tipo = ev.type ?? '';
    const id = ev.data?.id;
    if (!id || !/^[\w-]{1,64}$/.test(id)) return null;

    try {
      if (tipo.startsWith('invoice.')) {
        const f = await chamar<Fatura>(c, 'GET', `/invoices/${encodeURIComponent(id)}`);
        const sub = f.subscription?.id ?? f.subscription_id;
        if (!sub) return null; // fatura avulsa
        if (f.status === 'paid') {
          return {
            eventId: `inv:${f.id}:paga`,
            tipo: 'pagamento_confirmado',
            externalId: sub,
            ocorridoEm: new Date(),
            periodoFim: data(f.cycle?.end_at),
            resumo: { evento: tipo, fatura: f.id, valor: typeof f.amount === 'number' ? f.amount / 100 : undefined },
          };
        }
        if (f.status === 'failed') {
          return { eventId: `inv:${f.id}:falhou`, tipo: 'pagamento_falhou', externalId: sub, ocorridoEm: new Date(), resumo: { evento: tipo, fatura: f.id } };
        }
        return null; // pendente/agendada/cancelada: não muda a assinatura
      }
      if (tipo.startsWith('subscription.')) {
        const s = await chamar<AssinaturaPM>(c, 'GET', `/subscriptions/${encodeURIComponent(id)}`);
        if (s.status !== 'canceled') return null;
        return { eventId: `sub:${s.id}:encerrada`, tipo: 'assinatura_cancelada', externalId: s.id, ocorridoEm: new Date(), resumo: { evento: tipo } };
      }
    } catch (e) {
      logger.warn('Pagar.me não respondeu ao conferir aviso', { tipo, erro: e instanceof Error ? e.message : String(e) });
      throw new ErroApp('SERVICO_EXTERNO_INDISPONIVEL', 'Pagar.me não respondeu ao conferir o aviso.');
    }
    return null; // charge.*, order.* etc.: a fatura já cobre
  },
};

registrarGateway(pagarme);
