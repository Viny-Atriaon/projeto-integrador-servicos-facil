/**
 * Adaptador Mercado Pago (F10, ADR-005) — cartão recorrente pelas Assinaturas (preapproval) sem plano.
 * Docs: mercadopago.com.br/developers (Assinaturas, Webhooks). Credenciais em gateway_configs:
 *   access_token    Access token da aplicação (de teste no modo sandbox — conta/usuário de teste)
 *   webhook_secret  "Assinatura secreta" mostrada em Webhooks › Configurar notificações
 *   modo            sandbox | producao (informativo: no Mercado Pago quem decide é o token)
 *
 * Fluxo: cria a assinatura `pending` (sem cartão) e manda a pessoa ao `init_point`, onde ela informa o
 * cartão e autoriza. Webhook = AVISO: confere o `x-signature` e, em vez de confiar no corpo, busca o
 * estado na API do Mercado Pago com o nosso token (modelo "puxar"). Aviso repetido, atrasado ou forjado
 * não muda nada que a API não confirme — e a máquina do banco descarta evento repetido.
 *
 * ⚠️ A confirmar no sandbox (F10 fechou sem conta de teste): formato do `ts` e se o `data.id` dos tópicos
 * de assinatura chega na URL — ver ESTADO › Roteiro do Mercado Pago.
 */
import 'server-only';
import crypto from 'node:crypto';
import { ErroApp } from '@/lib/api/erros';
import { logger } from '@/lib/logger';
import { registrarGateway } from '../nucleo';
import type { Credenciais, EventoAssinatura, GatewayAssinatura, NovaAssinatura, SituacaoNoGateway } from '../tipos';

const API = 'https://api.mercadopago.com';

async function chamar<T>(c: Credenciais, metodo: 'GET' | 'POST' | 'PUT', caminho: string, corpo?: unknown, idempotencia?: string): Promise<T> {
  const token = c.segredos.access_token;
  if (!token) throw new ErroApp('SERVICO_EXTERNO_INDISPONIVEL', 'Mercado Pago sem access token configurado.');
  const headers: Record<string, string> = { Authorization: `Bearer ${token}`, 'User-Agent': 'servicos-facil' };
  if (corpo !== undefined) headers['Content-Type'] = 'application/json';
  if (idempotencia) headers['X-Idempotency-Key'] = idempotencia;
  const res = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers,
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    signal: AbortSignal.timeout(15_000),
  });
  const texto = await res.text();
  const json = texto ? (JSON.parse(texto) as unknown) : {};
  if (!res.ok) {
    const j = json as { message?: string; error?: string };
    throw new Error(`Mercado Pago ${res.status}: ${j.message ?? j.error ?? 'erro sem descrição'}`);
  }
  return json as T;
}

/**
 * Confere o `x-signature` (ts=...,v1=...): HMAC-SHA256 hex do manifesto
 * `id:<data.id da URL, minúsculo>;request-id:<x-request-id>;ts:<ts>;` com a assinatura secreta.
 * Campo ausente sai do manifesto (regra da documentação). Comparação em tempo constante.
 */
export function conferirAssinaturaMP(dataId: string | null, requestId: string | null, cabecalho: string | null, segredo: string | undefined) {
  if (!cabecalho || !segredo) throw new Error('webhook do Mercado Pago sem assinatura ou sem segredo configurado');
  let ts: string | null = null;
  let v1: string | null = null;
  for (const parte of cabecalho.split(',')) {
    const i = parte.indexOf('=');
    if (i < 0) continue;
    const k = parte.slice(0, i).trim();
    const v = parte.slice(i + 1).trim();
    if (k === 'ts' && /^\d+$/.test(v)) ts = v;
    else if (k === 'v1' && /^[0-9a-f]{64}$/i.test(v)) v1 = v.toLowerCase();
  }
  if (!ts || !v1) throw new Error('cabeçalho x-signature malformado');
  let manifesto = '';
  if (dataId) manifesto += `id:${dataId.toLowerCase()};`;
  if (requestId) manifesto += `request-id:${requestId};`;
  manifesto += `ts:${ts};`;
  const esperado = crypto.createHmac('sha256', segredo).update(manifesto, 'utf8').digest('hex');
  if (!crypto.timingSafeEqual(Buffer.from(v1), Buffer.from(esperado))) throw new Error('assinatura do webhook do Mercado Pago não confere');
}

interface Preapproval {
  id: string;
  status?: 'pending' | 'authorized' | 'paused' | 'cancelled' | string;
  init_point?: string;
  external_reference?: string;
  last_modified?: string;
}
interface PagamentoAutorizado {
  id: number | string;
  preapproval_id?: string;
  external_reference?: string;
  transaction_amount?: number;
  retry_attempt?: number;
  last_modified?: string;
  payment?: { id?: number | string; status?: string; status_detail?: string };
}

const quando = (s?: string) => {
  const d = s ? new Date(s) : null;
  return d && !Number.isNaN(d.getTime()) ? d : new Date();
};

export const mercadopago: GatewayAssinatura = {
  id: 'mercadopago',
  formas: ['cartao'],

  async testarConexao(c) {
    try {
      await chamar(c, 'GET', '/users/me');
      return { ok: true };
    } catch (e) {
      return { ok: false, detalhe: e instanceof Error ? e.message : 'falhou' };
    }
  },

  async criarAssinatura(c, nova: NovaAssinatura) {
    const inicio = nova.diasTeste > 0 ? new Date(Date.now() + nova.diasTeste * 86_400_000) : undefined;
    const p = await chamar<Preapproval>(
      c,
      'POST',
      '/preapproval',
      {
        reason: `ServiçosFácil — pacote ${nova.pacote.nome}`.slice(0, 250),
        external_reference: nova.assinaturaId,
        payer_email: nova.cliente.email,
        back_url: nova.urlRetorno,
        status: 'pending',
        auto_recurring: {
          frequency: nova.pacote.periodicidade === 'anual' ? 12 : 1,
          frequency_type: 'months',
          transaction_amount: nova.pacote.valor,
          currency_id: 'BRL',
          // teste grátis = 1ª cobrança só depois dele
          ...(inicio ? { start_date: inicio.toISOString() } : {}),
        },
      },
      `assinatura-${nova.assinaturaId}`,
    );
    if (!p.init_point) throw new Error('Mercado Pago não devolveu a página de pagamento');
    return { externalId: p.id, urlPagamento: p.init_point };
  },

  async cancelar(c, externalId) {
    await chamar(c, 'PUT', `/preapproval/${encodeURIComponent(externalId)}`, { status: 'cancelled' });
  },

  async consultar(c, externalId): Promise<SituacaoNoGateway> {
    const p = await chamar<Preapproval>(c, 'GET', `/preapproval/${encodeURIComponent(externalId)}`);
    if (p.status === 'cancelled') return { status: 'cancelada' };
    // sem fim de período: a reconciliação só sincroniza cancelamento; pagamento chega pelo webhook
    if (p.status === 'authorized') return { status: 'ativa' };
    return { status: 'pendente' };
  },

  async lerWebhook(c, corpoBruto, cabecalhos, url): Promise<EventoAssinatura | null> {
    const corpo = JSON.parse(corpoBruto || '{}') as { type?: string; topic?: string; data?: { id?: string | number } };
    const tipo = corpo.type ?? corpo.topic ?? url?.searchParams.get('type') ?? url?.searchParams.get('topic') ?? '';
    // a documentação manda usar o data.id da URL; se não vier, o do corpo
    const dataId = url?.searchParams.get('data.id') ?? (corpo.data?.id !== undefined ? String(corpo.data.id) : null);
    conferirAssinaturaMP(dataId, cabecalhos.get('x-request-id'), cabecalhos.get('x-signature'), c.segredos.webhook_secret);
    if (!dataId || !/^[\w-]{1,64}$/.test(dataId)) return null;

    try {
      if (tipo === 'subscription_preapproval') {
        const p = await chamar<Preapproval>(c, 'GET', `/preapproval/${encodeURIComponent(dataId)}`);
        if (p.status !== 'cancelled') return null; // autorizada/pendente: quem libera é o pagamento
        return {
          eventId: `pre:${p.id}:cancelada`,
          tipo: 'assinatura_cancelada',
          externalId: p.id,
          ocorridoEm: quando(p.last_modified),
          resumo: { evento: tipo, status: p.status },
        };
      }
      if (tipo === 'subscription_authorized_payment') {
        const a = await chamar<PagamentoAutorizado>(c, 'GET', `/authorized_payments/${encodeURIComponent(dataId)}`);
        if (!a.preapproval_id) return null;
        const st = a.payment?.status;
        if (st === 'approved') {
          return {
            eventId: `ap:${a.id}:paga`,
            tipo: 'pagamento_confirmado',
            externalId: a.preapproval_id,
            ocorridoEm: quando(a.last_modified),
            resumo: { evento: tipo, cobranca: String(a.id), pagamento: a.payment?.id ? String(a.payment.id) : undefined, valor: a.transaction_amount },
          };
        }
        if (st === 'rejected' || st === 'cancelled') {
          return {
            eventId: `ap:${a.id}:falhou`,
            tipo: 'pagamento_falhou',
            externalId: a.preapproval_id,
            ocorridoEm: quando(a.last_modified),
            resumo: { evento: tipo, cobranca: String(a.id), detalhe: a.payment?.status_detail, tentativa: a.retry_attempt },
          };
        }
        return null; // agendado / em processamento
      }
    } catch (e) {
      // assinatura do aviso conferiu, mas a API não respondeu: 5xx para o Mercado Pago reenviar depois
      // (a causa vai só para o log: `detalhes` do ErroApp iria na resposta)
      logger.warn('Mercado Pago não respondeu ao conferir aviso', { tipo, erro: e instanceof Error ? e.message : String(e) });
      throw new ErroApp('SERVICO_EXTERNO_INDISPONIVEL', 'Mercado Pago não respondeu ao conferir o aviso.');
    }
    return null; // tópico `payment` avulso e outros: não são deste webhook
  },
};

registrarGateway(mercadopago);
