import { z } from 'zod';

const emptyToUndefined = (v: unknown) =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

const optoinalEmail = z.preprocess(
  emptyToUndefined,
  z.string().trim().toLowerCase().email('E-mail inválido').max(255).optional()
);

const optionalPhone = z.preprocess(
  emptyToUndefined,
  z.string().trim().max(20).optional()
);

// ── CLIENTE CRM ──────────────────────────────────────────────
export const clienteCRMSchema = z.object({
  nome:        z.string().trim().min(2, 'Nome muito curto').max(120),
  email:       optoinalEmail,
  telefone:    optionalPhone,
  cpf_cnpj:    z.preprocess(emptyToUndefined, z.string().trim().max(20).optional()),
  endereco:    z.preprocess(emptyToUndefined, z.string().trim().max(200).optional()),
  cidade:      z.preprocess(emptyToUndefined, z.string().trim().max(80).optional()),
  estado:      z.preprocess(emptyToUndefined, z.string().length(2).toUpperCase().optional()),
  observacoes: z.preprocess(emptyToUndefined, z.string().trim().max(1000).optional()),
});

export type ClienteCRMInput = z.infer<typeof clienteCRMSchema>;

// ── CATÁLOGO DE SERVIÇOS ─────────────────────────────────────
export const UNIDADES = ['un','hr','m²','m³','km','diária','semana','mês','kg','l','pacote','serviço'] as const;
export type Unidade = typeof UNIDADES[number];

export const servicoCatalogoSchema = z.object({
  nome:      z.string().trim().min(2, 'Nome muito curto').max(120),
  descricao: z.preprocess(emptyToUndefined, z.string().trim().max(500).optional()),
  unidade:   z.enum(UNIDADES),
  preco:     z.coerce.number().min(0, 'Preço inválido').max(9_999_999.99),
  ativo:     z.boolean().optional().default(true),
});

export type ServicoCatalogoInput = z.infer<typeof servicoCatalogoSchema>;

// ── ITEM DO ORÇAMENTO ────────────────────────────────────────
export const orcamentoItemSchema = z.object({
  servico_catalogo_id: z.preprocess(emptyToUndefined, z.string().uuid().optional()),
  descricao:           z.string().trim().min(2, 'Descrição muito curta').max(200),
  unidade:             z.string().trim().max(20).default('un'),
  quantidade:          z.coerce.number().positive('Quantidade deve ser positiva').max(999_999),
  preco_unitario:      z.coerce.number().min(0, 'Preço inválido').max(9_999_999.99),
  ordem:               z.number().int().min(0).optional().default(0),
});

export type OrcamentoItemInput = z.infer<typeof orcamentoItemSchema>;

// ── ORÇAMENTO ────────────────────────────────────────────────
export const STATUS_ORCAMENTO = ['rascunho','enviado','em_negociacao','fechado','cancelado'] as const;
export type StatusOrcamento = typeof STATUS_ORCAMENTO[number];

export const STATUS_LABELS: Record<StatusOrcamento, string> = {
  rascunho:      'Rascunho',
  enviado:       'Enviado',
  em_negociacao: 'Em negociação',
  fechado:       'Fechado',
  cancelado:     'Cancelado',
};

export const STATUS_COLORS: Record<StatusOrcamento, string> = {
  rascunho:      'bg-gray-100 text-gray-600',
  enviado:       'bg-blue-100 text-blue-700',
  em_negociacao: 'bg-yellow-100 text-yellow-700',
  fechado:       'bg-green-100 text-green-700',
  cancelado:     'bg-red-100 text-red-600',
};

export const orcamentoSchema = z.object({
  cliente_id:          z.preprocess(emptyToUndefined, z.string().uuid().optional()),
  cliente_nome:        z.string().trim().min(2, 'Nome do cliente obrigatório').max(120),
  cliente_email:       optoinalEmail,
  cliente_telefone:    optionalPhone,
  status:              z.enum(STATUS_ORCAMENTO).default('rascunho'),
  validade_dias:       z.coerce.number().int().min(1).max(365).default(30),
  observacoes:         z.preprocess(emptyToUndefined, z.string().trim().max(2000).optional()),
  condicoes_pagamento: z.preprocess(emptyToUndefined, z.string().trim().max(500).optional()),
  desconto_percent:    z.coerce.number().min(0).max(100).default(0),
  itens:               z.array(orcamentoItemSchema).min(1, 'Adicione pelo menos 1 item'),
});

export type OrcamentoInput = z.infer<typeof orcamentoSchema>;

// ── LOGO PROPOSTA ────────────────────────────────────────────
export const logoPropostaSchema = z.object({
  logo_proposta_url:  z.preprocess(emptyToUndefined, z.string().url().max(500).optional()),
  empresa_nome:       z.preprocess(emptyToUndefined, z.string().trim().max(120).optional()),
  empresa_cnpj:       z.preprocess(emptyToUndefined, z.string().trim().max(20).optional()),
  empresa_endereco:   z.preprocess(emptyToUndefined, z.string().trim().max(200).optional()),
});
