/**
 * Adaptador Asaas (F8, ADR-005) — PIX, boleto e cartão recorrentes.
 * Docs: docs.asaas.com (API v3). Credenciais em gateway_configs (super admin › Pagamentos):
 *   api_key        chave da API (cabeçalho `access_token`)
 *   webhook_token  token que o Asaas manda em `asaas-access-token` em todo webhook (definido por nós
 *                  ao cadastrar o webhook no painel do Asaas — NÃO é a chave da API)
 *   modo           sandbox | producao
 */
import 'server-only';
import { ErroApp } from '@/lib/api/erros';
import { mesmoSegredo, registrarGateway } from '../nucleo';
import type { Credenciais, EventoAssinatura, GatewayAssinatura, NovaAssinatura, SituacaoNoGateway } from '../tipos';

const BASE = { sandbox: 'https://api-sandbox.asaas.com/v3', producao: 'https://api.asaas.com/v3' } as const;
const FORMA = { pix: 'PIX', boleto: 'BOLETO', cartao: 'CREDIT_CARD' } as const;

async function chamar<T>(c: Credenciais, metodo: 'GET' | 'POST' | 'DELETE', caminho: string, corpo?: unknown): Promise<T> {
  const chave = c.segredos.api_key;
  if (!chave) throw new ErroApp('SERVICO_EXTERNO_INDISPONIVEL', 'Asaas sem chave de API configurada.');
  const res = await fetch(`${BASE[c.modo]}${caminho}`, {
    method: metodo,
    headers: { access_token: chave, 'Content-Type': 'application/json', 'User-Agent': 'servicos-facil' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    signal: AbortSignal.timeout(15_000),
  });
  const texto = await res.text();
  const json = texto ? (JSON.parse(texto) as unknown) : {};
  if (!res.ok) {
    // a mensagem do Asaas é útil para o super admin, mas não carrega segredo; o corpo enviado não vai junto
    const erros = (json as { errors?: { description?: string }[] }).errors;
    throw new Error(`Asaas ${res.status}: ${erros?.map((e) => e.description).join('; ') || 'erro sem descrição'}`);
  }
  return json as T;
}

const soDigitos = (s?: string) => (s ?? '').replace(/\D/g, '');

function dataMaisDias(dias: number) {
  const d = new Date(Date.now() + dias * 86_400_000);
  // data no fuso de Brasília (o Asaas trabalha com data, sem hora)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);
}

export const asaas: GatewayAssinatura = {
  id: 'asaas',
  formas: ['pix', 'boleto', 'cartao'],

  async testarConexao(c) {
    try {
      await chamar(c, 'GET', '/customers?limit=1');
      return { ok: true };
    } catch (e) {
      return { ok: false, detalhe: e instanceof Error ? e.message : 'falhou' };
    }
  },

  async criarAssinatura(c, nova: NovaAssinatura) {
    const documento = soDigitos(nova.cliente.documento);
    if (documento.length !== 11 && documento.length !== 14) {
      throw new ErroApp('ENTRADA_INVALIDA', 'Para pagar pelo Asaas, informe um CPF ou CNPJ válido.');
    }
    const cliente = await chamar<{ id: string }>(c, 'POST', '/customers', {
      name: nova.cliente.nome.slice(0, 100),
      email: nova.cliente.email,
      cpfCnpj: documento,
      mobilePhone: soDigitos(nova.cliente.telefone) || undefined,
      externalReference: nova.assinaturaId,
      notificationDisabled: false,
    });
    const assinatura = await chamar<{ id: string }>(c, 'POST', '/subscriptions', {
      customer: cliente.id,
      billingType: FORMA[nova.forma],
      value: nova.pacote.valor,
      nextDueDate: dataMaisDias(nova.diasTeste),
      cycle: nova.pacote.periodicidade === 'anual' ? 'YEARLY' : 'MONTHLY',
      description: `ServiçosFácil — pacote ${nova.pacote.nome}`.slice(0, 500),
      externalReference: nova.assinaturaId,
    });
    // a 1ª cobrança nasce junto com a assinatura; o link dela é onde a pessoa paga
    const cobrancas = await chamar<{ data: { invoiceUrl?: string }[] }>(c, 'GET', `/subscriptions/${assinatura.id}/payments?limit=1`);
    return { externalId: assinatura.id, customerId: cliente.id, urlPagamento: nova.diasTeste > 0 ? undefined : cobrancas.data[0]?.invoiceUrl };
  },

  async cancelar(c, externalId) {
    await chamar(c, 'DELETE', `/subscriptions/${encodeURIComponent(externalId)}`);
  },

  async consultar(c, externalId): Promise<SituacaoNoGateway> {
    const s = await chamar<{ status?: string; deleted?: boolean }>(c, 'GET', `/subscriptions/${encodeURIComponent(externalId)}`);
    if (s.deleted || s.status === 'INACTIVE' || s.status === 'EXPIRED') return { status: 'cancelada' };
    // a reconciliação só sincroniza cancelamento: o pagamento chega pelo webhook (e o Asaas reenvia o que falhar)
    return { status: 'ativa' };
  },

  async lerWebhook(c, corpoBruto, cabecalhos): Promise<EventoAssinatura | null> {
    if (!mesmoSegredo(cabecalhos.get('asaas-access-token'), c.segredos.webhook_token)) {
      throw new Error('token do webhook do Asaas não confere');
    }
    const ev = JSON.parse(corpoBruto) as {
      id?: string;
      event?: string;
      dateCreated?: string;
      payment?: { id?: string; subscription?: string; status?: string; value?: number };
      subscription?: { id?: string };
    };
    const ocorridoEm = ev.dateCreated ? new Date(ev.dateCreated.replace(' ', 'T') + (ev.dateCreated.includes('T') ? '' : '-03:00')) : new Date();
    const pagamento = ev.payment;

    // Cartão manda CONFIRMED e depois RECEIVED da MESMA cobrança: a chave é a cobrança, não o evento.
    if ((ev.event === 'PAYMENT_CONFIRMED' || ev.event === 'PAYMENT_RECEIVED') && pagamento?.id && pagamento.subscription) {
      return {
        eventId: `pay:${pagamento.id}:confirmado`,
        tipo: 'pagamento_confirmado',
        externalId: pagamento.subscription,
        ocorridoEm,
        resumo: { evento: ev.event, cobranca: pagamento.id, valor: pagamento.value },
      };
    }
    if (ev.event === 'PAYMENT_OVERDUE' && pagamento?.id && pagamento.subscription) {
      return {
        eventId: `pay:${pagamento.id}:atrasado`,
        tipo: 'pagamento_falhou',
        externalId: pagamento.subscription,
        ocorridoEm,
        resumo: { evento: ev.event, cobranca: pagamento.id },
      };
    }
    if ((ev.event === 'SUBSCRIPTION_DELETED' || ev.event === 'SUBSCRIPTION_INACTIVATED') && ev.subscription?.id) {
      return {
        eventId: `sub:${ev.subscription.id}:encerrada`,
        tipo: 'assinatura_cancelada',
        externalId: ev.subscription.id,
        ocorridoEm,
        resumo: { evento: ev.event },
      };
    }
    return null; // PAYMENT_CREATED, VIEWED etc.: não mudam a assinatura
  },
};

registrarGateway(asaas);
