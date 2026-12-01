/**
 * Planos de patrocínio — fonte única de verdade.
 * Usado em /patrocinar (catálogo) e referenciado no checkout.
 */
import { Crown, Target, Layout, MapPin, Zap, type LucideIcon } from 'lucide-react';

export type PlanoId =
  | 'destaque_premium'
  | 'banner_hero'
  | 'banner_categoria'
  | 'banner_sidebar'
  | 'pin_cidade'
  | 'boost_7d';

export interface Plano {
  id: PlanoId;
  icon: LucideIcon;
  nome: string;
  preco: number;
  dias: number;
  color: string;
  desc: string;
  benefits: string[];
  /** Tipo de referência usado na tabela transacoes */
  referenciaTipo: 'patrocinio' | 'boost';
}

export const PLANOS: Plano[] = [
  {
    id: 'destaque_premium', icon: Crown, nome: 'Destaque Premium',
    preco: 199, dias: 30, color: 'amber', referenciaTipo: 'patrocinio',
    desc: 'Apareça em destaque em todas as buscas. Selo ⭐ Patrocinado.',
    benefits: ['Banner destacado em todos os cards', 'Prioridade nas buscas', 'Selo de patrocinador', '30 dias garantidos'],
  },
  {
    id: 'banner_hero', icon: Target, nome: 'Banner Hero',
    preco: 299, dias: 30, color: 'fuchsia', referenciaTipo: 'patrocinio',
    desc: 'Banner gigante na home. Máxima visibilidade.',
    benefits: ['Posição #1 na home', 'Banner customizado', 'Link direto pro perfil', 'Métricas em tempo real'],
  },
  {
    id: 'banner_categoria', icon: Layout, nome: 'Banner Categoria',
    preco: 99, dias: 30, color: 'sky', referenciaTipo: 'patrocinio',
    desc: 'Banner exclusivo dentro de uma categoria.',
    benefits: ['Banner dedicado', 'Audiência segmentada', 'Visualizações qualificadas'],
  },
  {
    id: 'banner_sidebar', icon: Layout, nome: 'Banner Lateral',
    preco: 149, dias: 30, color: 'violet', referenciaTipo: 'patrocinio',
    desc: 'Lateral em buscar e perfis.',
    benefits: ['Centenas de páginas', 'CPM baixo', 'Sempre presente'],
  },
  {
    id: 'pin_cidade', icon: MapPin, nome: 'Pin na Cidade',
    preco: 79, dias: 30, color: 'green', referenciaTipo: 'patrocinio',
    desc: '1ª posição em uma cidade específica.',
    benefits: ['1º lugar local', 'Aumenta conversão 3x', 'Domínio local'],
  },
  {
    id: 'boost_7d', icon: Zap, nome: 'Boost 7 Dias',
    preco: 29, dias: 7, color: 'orange', referenciaTipo: 'boost',
    desc: 'Impulso rápido por 7 dias.',
    benefits: ['Topo da categoria', 'Sem compromisso', 'Melhor custo'],
  },
];
