import { z } from 'zod';
import { temaSchema } from '@/lib/microsite/tema';

const hexCor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Cor inválida');

/**
 * URL opcional — aceita string vazia, undefined ou null (vindo do DB como JSONB).
 * Todos são normalizados para undefined antes de validar.
 */
const urlOpcional = z.preprocess(
  (v) => (v == null || (typeof v === 'string' && v.trim() === '') ? undefined : v),
  z.string().url().max(500).optional()
);

/** Texto curto opcional — null/undefined → string vazia (seguro para campos JSONB do DB) */
const textoOpcional = z.preprocess(
  (v) => (v == null ? '' : v),
  z.string().trim().max(200)
);

export const diferencialSchema = z.object({
  icone: z.preprocess((v) => (v == null ? '✨' : v), z.string().trim().max(8)).default('✨'),
  titulo: z.string().trim().min(2).max(60),
  descricao: textoOpcional,
});

export const servicoRicoSchema = z.object({
  imagem_url: urlOpcional,
  video_url: urlOpcional,
  titulo: z.string().trim().min(2).max(80),
  descricao: z.preprocess((v) => (v == null ? '' : v), z.string().trim().max(300)),
});

export const depoimentoSchema = z.object({
  nome: z.string().trim().min(2).max(80),
  texto: z.string().trim().min(5).max(500),
  nota: z.preprocess((v) => (v == null ? 5 : Number(v)), z.number().int().min(1).max(5)).default(5),
  video_url: urlOpcional,
});

// Vídeo da galeria: YouTube OU arquivo enviado (pelo menos um)
export const videoSchema = z
  .object({
    titulo: z.string().trim().min(2).max(100),
    // youtube_id pode vir como null do DB — normaliza para string vazia
    youtube_id: z.preprocess(
      (v) => (v == null ? '' : v),
      z
        .string()
        .trim()
        .regex(/^[a-zA-Z0-9_-]{5,20}$/, 'ID do YouTube inválido')
        .optional()
        .or(z.literal(''))
    ),
    video_url: urlOpcional,
  })
  .refine((v) => (v.youtube_id && v.youtube_id.length > 0) || !!v.video_url, {
    message: 'Informe um vídeo do YouTube ou envie um arquivo',
  });

export const micrositeSchema = z.object({
  cor_primaria: hexCor.default('#1a3c5e'),
  cor_destaque: hexCor.default('#2ecc71'),
  logo_fundo_cor: hexCor.default('#ffffff'),
  tema: temaSchema.default({}),
  banner_url: urlOpcional,
  logo_url: urlOpcional,
  headline: z.preprocess((v) => (v == null ? '' : v), z.string().trim().max(120)).optional(),
  subtitulo: z.preprocess((v) => (v == null ? '' : v), z.string().trim().max(250)).optional(),
  sobre: z.preprocess((v) => (v == null ? '' : v), z.string().trim().max(3000)).optional(),
  diferenciais: z.array(diferencialSchema).max(4).default([]),
  servicos_ricos: z.array(servicoRicoSchema).max(8).default([]),
  depoimentos: z.array(depoimentoSchema).max(12).default([]),
  videos: z.array(videoSchema).max(6).default([]),
  whatsapp: z
    .preprocess(
      (v) => (typeof v === 'string' ? v.replace(/\D/g, '') : v),
      z
        .string()
        .regex(/^[0-9]{10,13}$/, 'informe DDD + número (ex: 67999999999)')
        .optional()
        .or(z.literal(''))
    )
    .optional(),
  telefone: z
    .preprocess(
      (v) => (typeof v === 'string' ? v.replace(/\D/g, '') : v),
      z
        .string()
        .regex(/^[0-9]{10,13}$/, 'informe DDD + número (ex: 67999999999)')
        .optional()
        .or(z.literal(''))
    )
    .optional(),
  endereco_completo: z.preprocess((v) => (v == null ? '' : v), z.string().trim().max(300)).optional(),
  /** texto que o visitante leva pronto ao tocar em "WhatsApp" no site (F15) */
  mensagem_whatsapp: z.preprocess((v) => (v == null ? '' : v), z.string().trim().max(300)).optional(),
  google_maps_url: urlOpcional,
});

export type MicrositeInput = z.infer<typeof micrositeSchema>;
export type Diferencial = z.infer<typeof diferencialSchema>;
export type ServicoRico = z.infer<typeof servicoRicoSchema>;
export type Depoimento = z.infer<typeof depoimentoSchema>;
export type VideoMicrosite = z.infer<typeof videoSchema>;
