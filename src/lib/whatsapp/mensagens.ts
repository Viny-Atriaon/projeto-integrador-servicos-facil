/**
 * WhatsApp modo 1 — link + mensagens prontas (F15, ADR-007). Funções puras: montam o texto a partir de
 * um modelo com variáveis e o link `wa.me`. Sem conexão de número, sem custo, disponível a todos.
 */
import { z } from 'zod';

export const SITUACOES = ['primeiro_contato', 'orcamento', 'agendamento', 'cobranca', 'pos_venda', 'outro'] as const;
export type Situacao = (typeof SITUACOES)[number];
export const ROTULO_SITUACAO: Record<Situacao, string> = {
  primeiro_contato: 'Primeiro contato',
  orcamento: 'Orçamento',
  agendamento: 'Agendamento',
  cobranca: 'Cobrança',
  pos_venda: 'Pós-venda',
  outro: 'Outro',
};

/** Variáveis aceitas nos modelos — `{nome}` no texto vira o valor na hora de enviar. */
export const VARIAVEIS = {
  cliente: 'Nome do cliente',
  primeiro_nome: 'Primeiro nome do cliente',
  prestador: 'Seu nome ou da sua empresa',
  servico: 'Serviço',
  valor: 'Valor (R$)',
  data: 'Data',
  horario: 'Horário',
  link_proposta: 'Link da proposta',
  link_site: 'Link do seu site',
} as const;
export type Variavel = keyof typeof VARIAVEIS;
export type ValoresVariaveis = Partial<Record<Variavel, string | null | undefined>>;

/** Exemplo usado na pré-visualização do editor. */
export const EXEMPLO: Record<Variavel, string> = {
  cliente: 'Maria Souza',
  primeiro_nome: 'Maria',
  prestador: 'Seu Negócio',
  servico: 'Instalação elétrica',
  valor: 'R$ 350,00',
  data: '20/11',
  horario: '14h',
  link_proposta: 'https://servico.atriaon.com.br/proposta/…',
  link_site: 'https://servico.atriaon.com.br/seu-site',
};

/** Modelos que todo prestador já recebe prontos (pode copiar e editar). */
export const MODELOS_PADRAO: { titulo: string; situacao: Situacao; texto: string }[] = [
  {
    titulo: 'Resposta ao primeiro contato',
    situacao: 'primeiro_contato',
    texto: 'Olá, {primeiro_nome}! Aqui é {prestador}. Recebi seu contato sobre {servico}. Pode me contar um pouco mais do que precisa? Assim já te passo um orçamento.',
  },
  {
    titulo: 'Enviar orçamento',
    situacao: 'orcamento',
    texto: 'Olá, {primeiro_nome}! Segue o orçamento de {servico}: {link_proposta}\nQualquer dúvida é só me chamar por aqui.',
  },
  {
    titulo: 'Lembrar do orçamento',
    situacao: 'orcamento',
    texto: 'Oi, {primeiro_nome}, tudo bem? Passando para saber se conseguiu ver o orçamento de {servico}. Posso ajudar em algo?',
  },
  {
    titulo: 'Confirmar agendamento',
    situacao: 'agendamento',
    texto: 'Olá, {primeiro_nome}! Confirmando o serviço de {servico} para {data} às {horario}. Se precisar remarcar, me avise por aqui.',
  },
  {
    titulo: 'Cobrança gentil',
    situacao: 'cobranca',
    texto: 'Olá, {primeiro_nome}! Tudo certo com o serviço de {servico}? Lembrando do pagamento de {valor}. Se já pagou, desconsidere. Obrigado!',
  },
  {
    titulo: 'Pedir avaliação',
    situacao: 'pos_venda',
    texto: 'Oi, {primeiro_nome}! Obrigado pela confiança no serviço de {servico}. Se puder, deixe sua avaliação — ajuda muito: {link_site}',
  },
];

export const mensagemProntaSchema = z
  .object({
    titulo: z.string().trim().min(2, 'Dê um nome curto à mensagem').max(60),
    situacao: z.enum(SITUACOES).default('outro'),
    texto: z.string().trim().min(5, 'Escreva a mensagem').max(1000),
  })
  .strict();
export type MensagemPronta = z.infer<typeof mensagemProntaSchema>;

/** Troca `{variavel}` pelo valor. Variável sem valor fica visível (`{servico}`) para a pessoa completar. */
export function preencher(texto: string, valores: ValoresVariaveis): string {
  return texto.replace(/\{([a-z_]+)\}/g, (todo, nome: string) => {
    // hasOwn: `in` acharia "constructor"/"__proto__" no protótipo
    if (!Object.hasOwn(VARIAVEIS, nome) || !Object.hasOwn(valores, nome)) return todo;
    const v = (valores as Record<string, string | null | undefined>)[nome];
    if (v == null || String(v).trim() === '') return todo;
    return String(v).trim();
  });
}

/** Primeiro nome a partir do nome completo. */
export function primeiroNome(nome?: string | null): string | undefined {
  const p = (nome ?? '').trim().split(/\s+/)[0];
  return p ? p : undefined;
}

/**
 * Telefone para o `wa.me`: só dígitos, com DDI 55 quando for número brasileiro sem DDI
 * (10 ou 11 dígitos com DDD). Devolve null se não parecer telefone.
 */
export function telefoneWhatsApp(telefone?: string | null): string | null {
  const d = (telefone ?? '').replace(/\D/g, '').replace(/^0+/, '');
  if (d.length === 10 || d.length === 11) return `55${d}`;
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) return d;
  if (d.length >= 8 && d.length <= 15 && !d.startsWith('55')) return d; // internacional já com DDI
  return null;
}

/** Link `wa.me` com texto. Sem telefone, abre o WhatsApp para a pessoa escolher o contato. */
export function linkWhatsApp(telefone: string | null | undefined, texto: string): string {
  const numero = telefoneWhatsApp(telefone);
  const q = texto.trim() ? `?text=${encodeURIComponent(texto.trim())}` : '';
  return `https://wa.me/${numero ?? ''}${q}`;
}
