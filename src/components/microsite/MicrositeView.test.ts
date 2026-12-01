import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';

// next/font e next/image só funcionam dentro do build do Next: troca por equivalentes simples
vi.mock('./fontes', () => ({
  CLASSES_FONTES: 'fontes',
  PILHA_FONTES: { moderna: { titulo: 'a', texto: 'a' }, elegante: { titulo: 'b', texto: 'a' }, amigavel: { titulo: 'c', texto: 'c' }, forte: { titulo: 'd', texto: 'a' } },
}));
vi.mock('next/image', () => ({ default: (p: { src: string; alt: string }) => createElement('img', { src: p.src, alt: p.alt }) }));
vi.mock('./microsite.css', () => ({}));

import { MicrositeView } from './MicrositeView';
import { LAYOUTS, TEMA_PADRAO } from '@/lib/microsite/tema';

const m = {
  cor_primaria: '#123456',
  cor_destaque: '#ff8800',
  banner_url: 'https://x.supabase.co/banner.jpg?a="b")',
  logo_url: 'https://x.supabase.co/logo.png',
  headline: 'Título do prestador',
  subtitulo: 'Sub',
  sobre: 'Texto <script>alert(1)</script>',
  diferenciais: [{ icone: '✨', titulo: 'Rápido', descricao: 'd' }],
  servicos_ricos: [{ titulo: 'Serviço', descricao: 'x', imagem_url: 'https://x.supabase.co/s.jpg' }],
  depoimentos: [{ nome: 'Ana', texto: 'Muito bom', nota: 5 }],
  videos: [{ titulo: 'V', youtube_id: 'abcdefghijk' }],
  whatsapp: '67999999999',
  telefone: '6733333333',
  google_maps_url: 'https://maps.google.com/x',
  endereco_completo: 'Rua A, 1',
};
const prestador = { nome_exibicao: 'Fulano', cidade: 'Campo Grande', estado: 'MS', categoria: { nome: 'Eletricista', emoji: '⚡' } };

describe('MicrositeView', () => {
  it.each(LAYOUTS)('renderiza o layout %s com as cores do prestador nas variáveis', (layout) => {
    const html = renderToStaticMarkup(createElement(MicrositeView, { prestador, m, tema: { ...TEMA_PADRAO, layout }, homeServicosFacil: 'https://servico.atriaon.com.br' }));
    expect(html).toContain(`data-mx-layout="${layout}"`);
    expect(html).toContain('--mx-primaria:#123456');
    expect(html).toContain('Título do prestador');
    // texto do prestador sai escapado (o React escapa; nada de HTML cru)
    expect(html).not.toContain('<script>alert(1)</script>');
    // aspas/parêntese da URL do banner não fecham o url() do CSS
    expect(html).not.toMatch(/url\("[^"]*"b"\)/);
  });

  it('segue a ordem do tema, esconde seção oculta e marca o nível de efeito', () => {
    const tema = {
      ...TEMA_PADRAO,
      efeitos: 'nenhum' as const,
      secoes: [
        { id: 'depoimentos' as const, visivel: true },
        { id: 'sobre' as const, visivel: false },
        { id: 'servicos' as const, visivel: true },
      ],
    };
    const html = renderToStaticMarkup(createElement(MicrositeView, { prestador, m, tema, homeServicosFacil: 'x' }));
    expect(html).toContain('data-mx-efeitos="nenhum"');
    expect(html.indexOf('O que dizem nossos clientes')).toBeLessThan(html.indexOf('Nossos serviços'));
    expect(html).not.toContain('>Sobre<');
    // seções que não vieram na lista entram no fim, visíveis
    expect(html).toContain('Onde estamos');
  });

  it('pré-visualização não tem barra flutuante nem mapa', () => {
    const html = renderToStaticMarkup(createElement(MicrositeView, { prestador, m, tema: TEMA_PADRAO, homeServicosFacil: 'x', preview: true }));
    expect(html).not.toContain('Ligar agora');
    expect(html).not.toContain('output=embed');
  });
});
