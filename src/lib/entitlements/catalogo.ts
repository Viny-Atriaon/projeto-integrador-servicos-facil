/**
 * Catálogo de funcionalidades que um pacote pode liberar (ADR-004).
 *
 * A chave é contrato: fica gravada em `planos.direitos` no banco e é lida pelos gatilhos de limite
 * (ex.: `checar_limite_anuncios`). Nunca renomear uma chave já usada; para mudar o significado,
 * criar chave nova. Chave nova só entra junto com o código que a confere no servidor.
 *
 * Regra de leitura: chave ausente no pacote = sem direito (liga = desligado, limite = 0).
 */

export type TipoFuncionalidade = 'liga' | 'limite';

export interface Funcionalidade {
  chave: string;
  grupo: 'Marketplace' | 'Site próprio' | 'Gestão' | 'WhatsApp';
  nome: string;
  descricao: string;
  tipo: TipoFuncionalidade;
  /** Para limites: teto aceito no painel, para ninguém digitar um zero a mais por engano. */
  maximo?: number;
}

export const CATALOGO = [
  {
    chave: 'anuncios.max',
    grupo: 'Marketplace',
    nome: 'Anúncios no marketplace',
    descricao: 'Quantos anúncios o prestador pode manter ao mesmo tempo.',
    tipo: 'limite',
    maximo: 50,
  },
  {
    chave: 'fotos.max_por_anuncio',
    grupo: 'Marketplace',
    nome: 'Fotos por anúncio',
    descricao: 'Tamanho da galeria de trabalhos de cada anúncio.',
    tipo: 'limite',
    maximo: 60,
  },
  {
    chave: 'microsite.ativo',
    grupo: 'Site próprio',
    nome: 'Site próprio',
    descricao: 'Página própria do prestador em servico.atriaon.com.br/seu-nome.',
    tipo: 'liga',
  },
  {
    chave: 'microsite.dominio_proprio',
    grupo: 'Site próprio',
    nome: 'Domínio próprio',
    descricao: 'Usar um endereço próprio (ex.: joaoeletricista.com.br) no site.',
    tipo: 'liga',
  },
  {
    chave: 'orcamentos.ativo',
    grupo: 'Gestão',
    nome: 'Orçamentos',
    descricao: 'Criar orçamentos com PDF e link de aprovação para o cliente.',
    tipo: 'liga',
  },
  {
    chave: 'crm.ativo',
    grupo: 'Gestão',
    nome: 'Clientes (CRM)',
    descricao: 'Cadastro e histórico dos clientes do prestador.',
    tipo: 'liga',
  },
  {
    chave: 'whatsapp.api_oficial',
    grupo: 'WhatsApp',
    nome: 'WhatsApp — API oficial',
    descricao: 'Conectar o número pela API oficial da Meta e responder as conversas no painel.',
    tipo: 'liga',
  },
  {
    chave: 'whatsapp.nao_oficial',
    grupo: 'WhatsApp',
    nome: 'WhatsApp — conexão por QR code',
    descricao: 'Conectar por API não oficial (Evolution e compatíveis). Tem risco de bloqueio do número.',
    tipo: 'liga',
  },
] as const satisfies readonly Funcionalidade[];

export type ChaveFuncionalidade = (typeof CATALOGO)[number]['chave'];

/** Valores gravados em `planos.direitos`. */
export type Direitos = Partial<Record<ChaveFuncionalidade, boolean | number>>;

const PORCHAVE = new Map<string, Funcionalidade>(CATALOGO.map((f) => [f.chave, f]));

export function funcionalidade(chave: string): Funcionalidade | undefined {
  return PORCHAVE.get(chave);
}

/** Liga/desliga: só `true` libera. Qualquer outra coisa (ausente, número, texto) é não. */
export function temDireito(direitos: Direitos | null | undefined, chave: ChaveFuncionalidade): boolean {
  return direitos?.[chave] === true;
}

/** Limite numérico: ausente ou inválido vira 0 (falha fechada). */
export function limiteDe(direitos: Direitos | null | undefined, chave: ChaveFuncionalidade): number {
  const v = direitos?.[chave];
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
}

/**
 * Normaliza o que veio do painel antes de gravar: descarta chave desconhecida, força o tipo certo
 * e respeita o teto de cada limite. Devolve também o que foi descartado, para a tela avisar.
 */
export function normalizarDireitos(entrada: Record<string, unknown>): { direitos: Direitos; descartadas: string[] } {
  const direitos: Record<string, boolean | number> = {};
  const descartadas: string[] = [];
  for (const [chave, valor] of Object.entries(entrada)) {
    const f = PORCHAVE.get(chave);
    if (!f) {
      descartadas.push(chave);
      continue;
    }
    if (f.tipo === 'liga') {
      if (valor === true) direitos[chave] = true;
      continue;
    }
    const n = typeof valor === 'number' ? valor : typeof valor === 'string' ? Number(valor) : NaN;
    if (!Number.isFinite(n) || n < 0) {
      descartadas.push(chave);
      continue;
    }
    direitos[chave] = Math.min(Math.floor(n), f.maximo ?? Number.MAX_SAFE_INTEGER);
  }
  return { direitos: direitos as Direitos, descartadas };
}
