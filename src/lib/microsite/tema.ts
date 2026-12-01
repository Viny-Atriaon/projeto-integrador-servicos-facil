/**
 * Motor de tema do microsite (F13, ADR-010). Função PURA: recebe as cores e as escolhas do prestador e
 * devolve as variáveis CSS que cada bloco do site usa (`--mx-*`). Conserta o "cor não pega": antes as
 * cores entravam só em alguns pontos e fundo/texto eram fixos (branco/cinza); agora cada superfície,
 * título, botão e borda deriva das duas cores — e o contraste é conferido (WCAG) e corrigido sozinho.
 *
 * Roda igual no servidor (site público) e no navegador (pré-visualização do editor).
 */
import { z } from 'zod';

// ── Cores ────────────────────────────────────────────────────────────────────────────────────

type RGB = [number, number, number];

export function hexParaRgb(hex: string): RGB {
  const h = /^#?([0-9a-f]{6})$/i.exec(hex.trim())?.[1] ?? '000000';
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function rgbParaHex([r, g, b]: RGB): string {
  return `#${[r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
}

/** Mistura `a` com `b`: t=0 → a, t=1 → b. */
export function misturar(a: string, b: string, t: number): string {
  const x = hexParaRgb(a);
  const y = hexParaRgb(b);
  return rgbParaHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

/** Luminância relativa (WCAG 2.x). */
export function luminancia(hex: string): number {
  const canal = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexParaRgb(hex);
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/** Razão de contraste WCAG entre duas cores (1 a 21). */
export function contraste(a: string, b: string): number {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number];
  return (l1 + 0.05) / (l2 + 0.05);
}

export const BRANCO = '#ffffff';
export const TINTA = '#0f172a'; // quase-preto (slate-900)

/** Texto que lê melhor sobre `fundo`: branco ou tinta escura. */
export function textoSobre(fundo: string): string {
  return contraste(BRANCO, fundo) >= contraste(TINTA, fundo) ? BRANCO : TINTA;
}

/** Texto que lê melhor sobre o conjunto de fundos (ex.: os dois lados de um degradê). */
export function textoSobreTodos(fundos: string[]): string {
  const pior = (cor: string) => Math.min(...fundos.map((f) => contraste(cor, f)));
  return pior(BRANCO) >= pior(TINTA) ? BRANCO : TINTA;
}

/**
 * Escurece ou clareia `cor` (na direção que aumenta o contraste) até atingir `minimo` contra `fundo`.
 * Mantém o matiz o máximo possível: só anda o necessário.
 */
export function ajustarContraste(cor: string, fundo: string, minimo: number): string {
  if (contraste(cor, fundo) >= minimo) return cor;
  const alvo = luminancia(fundo) > 0.4 ? '#000000' : BRANCO;
  for (let t = 0.05; t <= 1.0001; t += 0.05) {
    const c = misturar(cor, alvo, t);
    if (contraste(c, fundo) >= minimo) return c;
  }
  return alvo === BRANCO ? BRANCO : TINTA;
}

// ── Escolhas do prestador ────────────────────────────────────────────────────────────────────

export const LAYOUTS = ['classico', 'moderno', 'minimalista', 'impacto'] as const;
export const FONTES = ['moderna', 'elegante', 'amigavel', 'forte'] as const;
export const CANTOS = ['reto', 'suave', 'redondo'] as const;
export const MODOS = ['claro', 'escuro'] as const;

export type Layout = (typeof LAYOUTS)[number];
export type Fonte = (typeof FONTES)[number];

export const ROTULOS = {
  layout: { classico: 'Clássico', moderno: 'Moderno', minimalista: 'Minimalista', impacto: 'Impacto' },
  fonte: { moderna: 'Moderna', elegante: 'Elegante', amigavel: 'Amigável', forte: 'Forte' },
  cantos: { reto: 'Retos', suave: 'Suaves', redondo: 'Redondos' },
  modo: { claro: 'Claro', escuro: 'Escuro' },
} as const;

export const DESCRICAO_LAYOUT: Record<Layout, string> = {
  classico: 'Capa centralizada com degradê das suas cores.',
  moderno: 'Texto à esquerda e foto em destaque à direita.',
  minimalista: 'Muito espaço em branco, foco no texto.',
  impacto: 'Capa em tela cheia, letras grandes e fundo escuro.',
};

/** Paletas prontas: pares testados (texto sobre a primária com contraste ≥ 4,5). */
export const PALETAS = [
  { id: 'oceano', nome: 'Oceano', primaria: '#1a3c5e', destaque: '#2ecc71' },
  { id: 'confianca', nome: 'Confiança', primaria: '#1e40af', destaque: '#f59e0b' },
  { id: 'natureza', nome: 'Natureza', primaria: '#166534', destaque: '#84cc16' },
  { id: 'energia', nome: 'Energia', primaria: '#b91c1c', destaque: '#f97316' },
  { id: 'elegancia', nome: 'Elegância', primaria: '#111827', destaque: '#d4a017' },
  { id: 'beleza', nome: 'Beleza', primaria: '#9d174d', destaque: '#f472b6' },
  { id: 'lavanda', nome: 'Lavanda', primaria: '#5b21b6', destaque: '#a78bfa' },
  { id: 'terra', nome: 'Terra', primaria: '#78350f', destaque: '#d97706' },
] as const;

/** Seções do site, na ordem padrão (F14). A capa fica sempre no topo e o rodapé no fim. */
export const SECOES = ['diferenciais', 'sobre', 'servicos', 'videos', 'depoimentos', 'localizacao', 'contato'] as const;
export type Secao = (typeof SECOES)[number];
export const ROTULO_SECAO: Record<Secao, string> = {
  diferenciais: 'Diferenciais',
  sobre: 'Sobre',
  servicos: 'Serviços',
  videos: 'Vídeos',
  depoimentos: 'Depoimentos',
  localizacao: 'Onde estamos',
  contato: 'Chamada final (contato)',
};

export const EFEITOS = ['nenhum', 'suave', 'dinamico'] as const;
export const ROTULO_EFEITO = { nenhum: 'Sem efeitos', suave: 'Suaves', dinamico: 'Dinâmicos' } as const;

/**
 * Lista de seções sempre completa e sem repetição: o que vier gravado define ordem e visibilidade; seção
 * que faltar (ex.: criada depois) entra no fim, visível.
 */
export function normalizarSecoes(lista: { id: Secao; visivel: boolean }[] | undefined): { id: Secao; visivel: boolean }[] {
  const vistas = new Set<Secao>();
  const saida: { id: Secao; visivel: boolean }[] = [];
  for (const s of lista ?? []) {
    if (!vistas.has(s.id)) {
      vistas.add(s.id);
      saida.push({ id: s.id, visivel: s.visivel });
    }
  }
  for (const id of SECOES) if (!vistas.has(id)) saida.push({ id, visivel: true });
  return saida;
}

export const temaSchema = z
  .object({
    paleta: z.string().trim().max(30).default('personalizada'),
    layout: z.enum(LAYOUTS).default('classico'),
    modo: z.enum(MODOS).default('claro'),
    fonte: z.enum(FONTES).default('moderna'),
    cantos: z.enum(CANTOS).default('suave'),
    efeitos: z.enum(EFEITOS).default('suave'),
    secoes: z
      .array(z.object({ id: z.enum(SECOES), visivel: z.boolean() }).strict())
      .max(SECOES.length * 2)
      .optional()
      .transform(normalizarSecoes),
  })
  .strict();

export type Tema = z.infer<typeof temaSchema>;

export const TEMA_PADRAO: Tema = temaSchema.parse({});

/** Lê o tema gravado sem nunca quebrar a página: valor estranho vira o padrão. */
export function lerTema(bruto: unknown): Tema {
  const r = temaSchema.safeParse(bruto && typeof bruto === 'object' ? bruto : {});
  return r.success ? r.data : TEMA_PADRAO;
}

// ── Variáveis ────────────────────────────────────────────────────────────────────────────────

const RAIO = { reto: '0.25rem', suave: '0.875rem', redondo: '1.75rem' } as const;

export interface TemaResolvido {
  vars: Record<`--mx-${string}`, string>;
  /** avisos para o editor (ex.: "ajustamos a cor de destaque para ler melhor") */
  ajustes: string[];
}

export function resolverTema(cores: { primaria: string; destaque: string }, tema: Tema): TemaResolvido {
  const ajustes: string[] = [];
  const primaria = /^#[0-9a-f]{6}$/i.test(cores.primaria) ? cores.primaria : '#1a3c5e';
  const destaque = /^#[0-9a-f]{6}$/i.test(cores.destaque) ? cores.destaque : '#2ecc71';
  // "impacto" é escuro por natureza
  const escuro = tema.modo === 'escuro' || tema.layout === 'impacto';

  const fundo = escuro ? misturar(primaria, '#05070d', 0.88) : BRANCO;
  const superficie = escuro ? misturar(primaria, '#05070d', 0.78) : misturar(primaria, BRANCO, 0.955);
  const texto = escuro ? '#e5e7eb' : TINTA;
  const textoSuave = escuro ? '#a1a1aa' : '#475569';
  const borda = escuro ? misturar(primaria, '#ffffff', 0.12) : misturar(primaria, BRANCO, 0.86);

  // títulos e links coloridos precisam ler sobre o fundo E sobre a superfície alternada
  const piorFundo = contraste(TINTA, fundo) > contraste(TINTA, superficie) ? superficie : fundo;
  const baseTitulo = escuro ? misturar(primaria, BRANCO, 0.55) : primaria;
  const titulo = ajustarContraste(baseTitulo, escuro ? superficie : piorFundo, 4.5);
  if (!escuro && titulo !== primaria) ajustes.push('A cor principal estava clara demais para títulos: escurecemos um pouco só nos títulos.');
  const link = ajustarContraste(destaque, escuro ? superficie : piorFundo, 4.5);
  if (link !== destaque) ajustes.push('A cor de destaque não lia bem como texto: usamos um tom ajustado nos links e preços.');

  const heroDe = primaria;
  const heroAte = tema.layout === 'impacto' ? misturar(primaria, '#05070d', 0.55) : destaque;
  const heroTexto = textoSobreTodos([heroDe, heroAte]);
  if (Math.min(contraste(heroTexto, heroDe), contraste(heroTexto, heroAte)) < 4.5) {
    ajustes.push('Suas duas cores têm brilhos muito diferentes: o texto da capa ganhou uma sombra para continuar legível.');
  }

  return {
    ajustes,
    vars: {
      '--mx-primaria': primaria,
      '--mx-primaria-texto': textoSobre(primaria),
      '--mx-destaque': destaque,
      '--mx-destaque-texto': textoSobre(destaque),
      '--mx-destaque-suave': escuro ? misturar(destaque, '#05070d', 0.75) : misturar(destaque, BRANCO, 0.85),
      '--mx-fundo': fundo,
      '--mx-superficie': superficie,
      '--mx-borda': borda,
      '--mx-texto': texto,
      '--mx-texto-suave': textoSuave,
      '--mx-titulo': titulo,
      '--mx-link': link,
      '--mx-hero-de': heroDe,
      '--mx-hero-ate': heroAte,
      '--mx-hero-texto': heroTexto,
      '--mx-raio': RAIO[tema.cantos],
    },
  };
}
