import type { Tables } from '@/types/database';

export type Regiao = Tables<'regioes'>;

/** Região ativa no contexto do visitante (single source of truth) */
export interface RegiaoAtiva {
  id: string;
  slug: string;
  uf: string;
  municipio: string;
  regiao: string | null;
  nomeExibicao: string;
  /** Como a região foi definida */
  origem: 'ip' | 'gps' | 'manual' | 'default';
}

export const COOKIE_REGIAO = 'sf_regiao';

/** Região default quando nada é detectado (Corumbá — onde o projeto nasceu) */
export const REGIAO_DEFAULT: RegiaoAtiva = {
  id: '',
  slug: 'corumba-ms',
  uf: 'MS',
  municipio: 'Corumbá',
  regiao: null,
  nomeExibicao: 'Corumbá, MS',
  origem: 'default',
};
