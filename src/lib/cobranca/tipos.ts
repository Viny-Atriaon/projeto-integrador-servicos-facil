/**
 * Contrato único dos gateways de cobrança recorrente (ADR-005). Cada gateway (Asaas, Stripe, Mercado
 * Pago, PayPal, Pagar.me) implementa esta interface num arquivo próprio em ./gateways/ — o resto do
 * sistema (checkout, webhook, rotina) não sabe qual gateway está do outro lado.
 */

export type IdGateway = 'asaas' | 'stripe' | 'mercadopago' | 'paypal' | 'pagarme';
export type FormaPagamento = 'pix' | 'boleto' | 'cartao';
export type Periodicidade = 'mensal' | 'anual';

export interface Credenciais {
  modo: 'sandbox' | 'producao';
  /** chaves do gateway, já decifradas (nunca vão para log nem para o navegador) */
  segredos: Record<string, string>;
}

export interface NovaAssinatura {
  /** id da nossa linha em `assinaturas` — vai como referência externa para casar o webhook */
  assinaturaId: string;
  cliente: { nome: string; email: string; documento?: string; telefone?: string };
  pacote: { nome: string; valor: number; periodicidade: Periodicidade };
  forma: FormaPagamento;
  /** dias de teste grátis do pacote: a 1ª cobrança vence depois deles */
  diasTeste: number;
  urlRetorno: string;
}

export interface AssinaturaCriada {
  externalId: string;
  customerId?: string;
  /** página do gateway para a pessoa concluir (cartão, PIX, boleto); ausente se já cobrou direto */
  urlPagamento?: string;
}

/** Evento do gateway já traduzido para a nossa máquina de estados (migration 023). */
export interface EventoAssinatura {
  eventId: string;
  tipo: 'pagamento_confirmado' | 'pagamento_falhou' | 'assinatura_cancelada';
  externalId: string;
  /**
   * Nossa referência (`assinaturas.id`), quando o gateway a devolve no evento (metadata). Serve para
   * casar o evento quando o id externo gravado ainda é provisório (Stripe: sessão `cs_` → `sub_`).
   */
  assinaturaId?: string;
  ocorridoEm: Date;
  /** fim do período pago, quando o gateway informa */
  periodoFim?: Date;
  /** resumo para auditoria — sem dado de cartão nem documento */
  resumo: Record<string, unknown>;
}

export interface SituacaoNoGateway {
  status: 'ativa' | 'pendente' | 'atrasada' | 'cancelada';
  periodoFim?: Date;
}

export interface GatewayAssinatura {
  readonly id: IdGateway;
  readonly formas: FormaPagamento[];
  /**
   * O id gravado na criação é provisório (só vale até o gateway criar a assinatura de fato)? Se sim, o
   * primeiro evento que trouxer `assinaturaId` troca pelo id definitivo. Ausente = ids nascem definitivos.
   */
  idProvisorio?(externalId: string): boolean;
  /** confere se as credenciais funcionam (botão "testar conexão" do super admin) */
  testarConexao(c: Credenciais): Promise<{ ok: boolean; detalhe?: string }>;
  criarAssinatura(c: Credenciais, nova: NovaAssinatura): Promise<AssinaturaCriada>;
  /** para de cobrar; o período já pago continua valendo (a máquina cuida disso) */
  cancelar(c: Credenciais, externalId: string): Promise<void>;
  consultar(c: Credenciais, externalId: string): Promise<SituacaoNoGateway>;
  /**
   * Webhook: valida a assinatura sobre o CORPO BRUTO em tempo constante e traduz.
   * Devolve null para evento que não interessa (o webhook responde 200 e ignora).
   * Lança se a assinatura do webhook for inválida.
   */
  lerWebhook(c: Credenciais, corpoBruto: string, cabecalhos: Headers, url?: URL): Promise<EventoAssinatura | null>;
}
