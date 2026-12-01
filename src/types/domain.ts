/**
 * Tipos de domínio derivados do schema do banco.
 * Centraliza shapes de joins e RPCs para eliminar `any` espalhado.
 */
import type { Database, Tables } from './database';

// ── RPCs ─────────────────────────────────────────────────────
export type PrestadorListItem =
  Database['public']['Functions']['listar_prestadores_aleatorio']['Returns'][number];

export type PrestadorNoRaio =
  Database['public']['Functions']['prestadores_no_raio']['Returns'][number];

export type PrestadorRating = Tables<'v_prestador_rating'>;

// ── Categoria embutida em joins (.select('*, categorias(...)')) ──
export interface CategoriaJoin {
  nome: string;
  emoji: string | null;
  slug?: string;
}

// ── Prestador resumido em joins ──────────────────────────────
export interface PrestadorJoinResumo {
  id?: string;
  slug?: string;
  nome_exibicao: string;
  logo_url?: string | null;
  verificacao_status?: string | null;
  user_id?: string;
}

export interface ProfileJoinResumo {
  nome: string;
  avatar_url?: string | null;
}

// ── Card de prestador (UI) ───────────────────────────────────
export interface PrestadorCardData {
  id: string;
  slug: string;
  nome_exibicao: string;
  descricao: string;
  categoria_nome: string;
  categoria_emoji: string | null;
  cidade: string;
  estado: string;
  logo_url: string | null;
  destaque: boolean;
  verificado?: boolean;
  rating?: number;
  total_avaliacoes?: number;
  is_patrocinado?: boolean;
}

export type Urgencia = 'urgente' | 'esta_semana' | 'flexivel';

// ── Conversa na listagem de chat (com joins) ─────────────────
export interface ConversaListItem {
  id: string;
  cliente_id: string;
  prestador_id: string;
  ultima_mensagem: string | null;
  ultima_mensagem_em: string;
  cliente_unread: number;
  prestador_unread: number;
  cliente: { nome: string; avatar_url: string | null } | null;
  prestadores: { nome_exibicao: string; logo_url: string | null; user_id: string } | null;
}

// ── Cotação com prestador embutido (join) ────────────────────
export interface CotacaoComPrestador {
  id: string;
  valor: number;
  prazo_dias: number;
  mensagem: string;
  prestadores: {
    id: string;
    slug: string;
    nome_exibicao: string;
    logo_url: string | null;
    verificacao_status: string | null;
  } | null;
}
