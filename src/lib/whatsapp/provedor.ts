/**
 * Contrato único dos provedores de WhatsApp conectados (ADR-007, modos 2 e 3). Cada provedor implementa
 * esta interface num arquivo próprio; o painel de conversas não sabe qual está do outro lado.
 */

export type ModoWhatsApp = 'oficial' | 'nao_oficial';

/** Segredos da conexão, já decifrados (nunca vão para log nem para o navegador). */
export type ConfigConexao = Record<string, string>;

/** Mensagem recebida (ou status de enviada) já traduzida. */
export type EventoWhatsApp =
  | { tipo: 'mensagem'; externoId: string; de: string; nome?: string; texto: string; tipoMidia: string; em: Date }
  | { tipo: 'status'; externoId: string; status: string; em: Date };

export interface ProvedorWhatsApp {
  readonly modo: ModoWhatsApp;
  /** confere credenciais; devolve o número exibido quando dá para saber */
  testar(c: ConfigConexao): Promise<{ ok: boolean; numero?: string; detalhe?: string }>;
  enviarTexto(c: ConfigConexao, para: string, texto: string): Promise<{ externoId?: string }>;
  /**
   * Webhook: confere a autenticidade sobre o CORPO BRUTO (lança se não conferir) e traduz.
   * Corpo sem nada que interesse devolve lista vazia.
   */
  lerWebhook(c: ConfigConexao, corpoBruto: string, cabecalhos: Headers, url?: URL): EventoWhatsApp[];
}

/** Erro do provedor que pode ir para a pessoa (ex.: janela de 24 h fechada). */
export class ErroProvedor extends Error {
  constructor(
    readonly motivo: 'janela_fechada' | 'numero_invalido' | 'credencial' | 'indisponivel',
    message: string,
  ) {
    super(message);
    this.name = 'ErroProvedor';
  }
}
