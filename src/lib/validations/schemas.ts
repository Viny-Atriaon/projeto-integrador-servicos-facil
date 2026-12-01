import { z } from 'zod';
import { validateCPF, validateCNPJ } from '@/lib/security/sanitize';

/**
 * Schemas Zod — validação rigorosa de todo input do usuário.
 *
 * Princípio: rejeitar ao invés de sanitizar quando possível.
 * Tudo que entra no banco passa por estes schemas.
 */

// ── HELPER ─────────────────────────────────────────────────
/** Converte "" → undefined antes da validação de campos opcionais */
const emptyToUndefined = (v: unknown) =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

// ── PRIMITIVOS REUTILIZÁVEIS ─────────────────────────────────
const phoneSchema = z
  .string()
  .min(1, 'Telefone é obrigatório')
  .transform((s) => s.replace(/\D/g, ''))
  .pipe(
    z.string().regex(/^[0-9]{10,13}$/, 'Telefone inválido (10 a 13 dígitos)')
  );

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('E-mail inválido')
  .max(255, 'E-mail muito longo');

// Senha forte: 8+ chars, maiúscula, minúscula, número, especial
const strongPasswordSchema = z
  .string()
  .min(8, 'Senha precisa de pelo menos 8 caracteres')
  .max(128, 'Senha muito longa')
  .regex(/[A-Z]/, 'Inclua pelo menos uma letra maiúscula')
  .regex(/[a-z]/, 'Inclua pelo menos uma letra minúscula')
  .regex(/[0-9]/, 'Inclua pelo menos um número')
  .regex(/[^A-Za-z0-9]/, 'Inclua pelo menos um caractere especial');

const ufSchema = z
  .string()
  .length(2)
  .toUpperCase()
  .regex(/^[A-Z]{2}$/, 'UF inválida');

// ── CADASTRO / AUTH ─────────────────────────────────────────
export const signupSchema = z
  .object({
    nome: z.string().trim().min(2, 'Nome muito curto').max(120, 'Nome muito longo'),
    email: emailSchema,
    password: strongPasswordSchema,
    confirmPassword: z.string(),
    telefone: z.preprocess(emptyToUndefined, phoneSchema.optional()),
    aceitaTermos: z.literal(true, {
      errorMap: () => ({ message: 'Você precisa aceitar os termos' }),
    }),
    role: z.enum(['cliente', 'prestador']).default('cliente'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'As senhas não coincidem',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Senha obrigatória').max(128),
  captchaToken: z.string().optional(),
});

export const recuperarSenhaSchema = z.object({
  email: emailSchema,
});

export const novaSenhaSchema = z
  .object({
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'As senhas não coincidem',
    path: ['confirmPassword'],
  });

// ── PERFIL ──────────────────────────────────────────────────
export const updatePerfilSchema = z.object({
  nome: z.string().trim().min(2).max(120),
  telefone: phoneSchema.optional(),
  cidade: z.string().trim().max(80).optional(),
  estado: ufSchema.optional(),
});

// ── PRESTADOR (anúncio) ─────────────────────────────────────
export const prestadorSchema = z.object({
  categoria_id: z.string().uuid('Categoria inválida'),

  nome_exibicao: z
    .string()
    .trim()
    .min(2, 'Nome de exibição muito curto')
    .max(120, 'Nome de exibição muito longo'),

  descricao: z
    .string()
    .trim()
    .min(20, 'Descreva seu serviço com pelo menos 20 caracteres')
    .max(2000, 'Descrição muito longa (max 2000)'),

  servicos: z
    .array(z.string().trim().min(2).max(60))
    .min(1, 'Adicione pelo menos 1 serviço')
    .max(20, 'Máximo de 20 serviços'),

  telefone: phoneSchema,
  // Campos opcionais que podem chegar como string vazia do form: trata "" como undefined
  whatsapp: z.preprocess(emptyToUndefined, phoneSchema.optional()),
  email_contato: z.preprocess(emptyToUndefined, emailSchema.optional()),

  cidade: z.string().trim().min(2).max(80),
  estado: ufSchema,
  bairros: z.array(z.string().trim().max(60)).max(20).optional(),

  horario_atendimento: z.preprocess(emptyToUndefined, z.string().trim().max(200).optional()),

  logo_url: z.preprocess(emptyToUndefined, z.string().url().max(500).optional()),
  fotos: z.array(z.string().url().max(500)).max(10).optional(),
});

export type PrestadorInput = z.infer<typeof prestadorSchema>;

// ── DENÚNCIA ────────────────────────────────────────────────
export const denunciaSchema = z.object({
  prestador_id: z.string().uuid(),
  motivo: z.string().trim().min(10, 'Descreva o motivo (min 10 chars)').max(500),
  descricao: z.string().trim().max(1000).optional(),
});

// ── AVALIAÇÃO ───────────────────────────────────────────────
export const avaliacaoSchema = z.object({
  prestador_id: z.string().uuid(),
  nome_avaliador: z.string().trim().min(2).max(120),
  nota: z.number().int().min(1).max(5),
  comentario: z.string().trim().max(1000).optional(),
});

// ── BUSCA ───────────────────────────────────────────────────
export const buscaSchema = z.object({
  categoria: z.string().trim().max(50).optional(),
  cidade: z.string().trim().max(80).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

// ── UPLOAD (imagem) ─────────────────────────────────────────
// Entrada generosa (15MB): o servidor OTIMIZA e comprime para WebP,
// então o arquivo final fica leve independentemente do original.
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
const MAX_SIZE = 15 * 1024 * 1024; // 15MB (pré-otimização)

export const uploadSchema = z.object({
  bucket: z.enum(['avatars', 'fotos', 'logos-propostas']),
  mimeType: z.enum(ALLOWED_MIME, { errorMap: () => ({ message: 'Apenas imagens JPG/PNG/WebP/GIF' }) }),
  size: z.number().int().positive().max(MAX_SIZE, `Imagem maior que ${MAX_SIZE / 1024 / 1024}MB`),
});

// ── UPLOAD (vídeo) ──────────────────────────────────────────
const ALLOWED_VIDEO_MIME = ['video/mp4', 'video/webm', 'video/quicktime'] as const;
const MAX_VIDEO_SIZE = 50 * 1024 * 1024; // 50MB

export const uploadVideoSchema = z.object({
  mimeType: z.enum(ALLOWED_VIDEO_MIME, {
    errorMap: () => ({ message: 'Apenas vídeos MP4, WebM ou MOV' }),
  }),
  size: z
    .number()
    .int()
    .positive()
    .max(MAX_VIDEO_SIZE, `Vídeo maior que ${MAX_VIDEO_SIZE / 1024 / 1024}MB`),
});

// ── CPF / CNPJ (futuro) ─────────────────────────────────────
export const cpfSchema = z.string().refine(validateCPF, 'CPF inválido');
export const cnpjSchema = z.string().refine(validateCNPJ, 'CNPJ inválido');
