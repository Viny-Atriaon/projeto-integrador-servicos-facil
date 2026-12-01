/**
 * Fontes do microsite (F13). next/font hospeda os arquivos junto com o app (nenhum pedido ao Google no
 * navegador do visitante) e só carrega no microsite/editor, que são quem importa este módulo.
 * A "moderna" é a Inter do layout raiz (`--font-inter`).
 */
import { Montserrat, Nunito, Playfair_Display } from 'next/font/google';
import type { Fonte } from '@/lib/microsite/tema';

const playfair = Playfair_Display({ subsets: ['latin'], display: 'swap', preload: false, variable: '--mx-f-playfair' });
const nunito = Nunito({ subsets: ['latin'], display: 'swap', preload: false, variable: '--mx-f-nunito' });
const montserrat = Montserrat({ subsets: ['latin'], display: 'swap', preload: false, variable: '--mx-f-montserrat' });

/** classes que declaram as variáveis das fontes (vão na raiz do microsite) */
export const CLASSES_FONTES = `${playfair.variable} ${nunito.variable} ${montserrat.variable}`;

const SISTEMA = 'ui-sans-serif, system-ui, sans-serif';
const INTER = `var(--font-inter), ${SISTEMA}`;

export const PILHA_FONTES: Record<Fonte, { titulo: string; texto: string }> = {
  moderna: { titulo: INTER, texto: INTER },
  elegante: { titulo: `var(--mx-f-playfair), Georgia, serif`, texto: INTER },
  amigavel: { titulo: `var(--mx-f-nunito), ${SISTEMA}`, texto: `var(--mx-f-nunito), ${SISTEMA}` },
  forte: { titulo: `var(--mx-f-montserrat), ${SISTEMA}`, texto: INTER },
};
