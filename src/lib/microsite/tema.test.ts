import { describe, expect, it } from 'vitest';
import { ajustarContraste, contraste, lerTema, misturar, normalizarSecoes, PALETAS, resolverTema, SECOES, TEMA_PADRAO, textoSobre } from './tema';

describe('contraste (WCAG)', () => {
  it('bate com os valores de referência', () => {
    expect(contraste('#ffffff', '#000000')).toBeCloseTo(21, 1);
    expect(contraste('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contraste('#767676', '#ffffff')).toBeCloseTo(4.54, 1);
  });
  it('escolhe texto branco no escuro e escuro no claro', () => {
    expect(textoSobre('#1a3c5e')).toBe('#ffffff');
    expect(textoSobre('#fde047')).toBe('#0f172a');
  });
  it('ajusta só o necessário até o mínimo', () => {
    const amarelo = '#facc15';
    const ajustado = ajustarContraste(amarelo, '#ffffff', 4.5);
    expect(contraste(ajustado, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(ajustarContraste('#1a3c5e', '#ffffff', 4.5)).toBe('#1a3c5e');
    expect(misturar('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
});

describe('resolverTema', () => {
  const todos = ['claro', 'escuro'] as const;

  it('em qualquer paleta, modo e layout: texto, títulos e links legíveis (≥ 4,5)', () => {
    for (const p of PALETAS) {
      for (const modo of todos) {
        for (const layout of ['classico', 'moderno', 'minimalista', 'impacto'] as const) {
          const { vars } = resolverTema({ primaria: p.primaria, destaque: p.destaque }, { ...TEMA_PADRAO, modo, layout });
          for (const sup of [vars['--mx-fundo'], vars['--mx-superficie']]) {
            expect(contraste(vars['--mx-texto']!, sup!)).toBeGreaterThanOrEqual(4.5);
            expect(contraste(vars['--mx-titulo']!, sup!)).toBeGreaterThanOrEqual(4.5);
            expect(contraste(vars['--mx-link']!, sup!)).toBeGreaterThanOrEqual(4.5);
          }
          expect(contraste(vars['--mx-primaria-texto']!, vars['--mx-primaria']!)).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it('cor livre clara demais é corrigida e o editor recebe o aviso', () => {
    const r = resolverTema({ primaria: '#fef08a', destaque: '#fde68a' }, TEMA_PADRAO);
    expect(contraste(r.vars['--mx-titulo']!, r.vars['--mx-superficie']!)).toBeGreaterThanOrEqual(4.5);
    expect(r.ajustes.length).toBeGreaterThan(0);
  });

  it('as cores do prestador chegam de fato nas variáveis (o "cor não pega")', () => {
    const r = resolverTema({ primaria: '#123456', destaque: '#abcdef' }, TEMA_PADRAO);
    expect(r.vars['--mx-primaria']).toBe('#123456');
    expect(r.vars['--mx-destaque']).toBe('#abcdef');
    expect(r.vars['--mx-hero-de']).toBe('#123456');
    expect(r.vars['--mx-superficie']).not.toBe('#ffffff'); // superfície tingida com a cor da marca
  });

  it('cor inválida não quebra', () => {
    expect(resolverTema({ primaria: 'vermelho', destaque: '' }, TEMA_PADRAO).vars['--mx-primaria']).toBe('#1a3c5e');
  });
});

describe('normalizarSecoes', () => {
  it('sem repetição, completa e na ordem pedida', () => {
    const r = normalizarSecoes([
      { id: 'contato', visivel: false },
      { id: 'contato', visivel: true },
      { id: 'sobre', visivel: true },
    ]);
    expect(r).toHaveLength(SECOES.length);
    expect(r[0]).toEqual({ id: 'contato', visivel: false });
    expect(r[1]!.id).toBe('sobre');
    expect(new Set(r.map((s) => s.id)).size).toBe(SECOES.length);
  });
  it('tema padrão já vem com todas as seções visíveis e efeito suave', () => {
    expect(TEMA_PADRAO.secoes.map((s) => s.id)).toEqual([...SECOES]);
    expect(TEMA_PADRAO.efeitos).toBe('suave');
  });
});

describe('lerTema', () => {
  it('valor gravado estranho vira o padrão; válido passa', () => {
    expect(lerTema(null)).toEqual(TEMA_PADRAO);
    expect(lerTema({ layout: 'hackeado' })).toEqual(TEMA_PADRAO);
    expect(lerTema({ layout: 'moderno', modo: 'escuro' })).toMatchObject({ layout: 'moderno', modo: 'escuro', fonte: 'moderna' });
    expect(lerTema({ layout: 'moderno', extra: 1 })).toEqual(TEMA_PADRAO);
  });
});
