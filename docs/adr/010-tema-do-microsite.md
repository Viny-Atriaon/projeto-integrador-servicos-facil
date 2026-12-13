# ADR-010 — Tema do microsite por variáveis e contraste conferido

- **Status:** aceito · **Data:** 2026-11-15 · **Fase:** F13 · **Decisor:** Vinicius Dourado

## Contexto
Queixa do Vinicius: no construtor de microsite "a cor não pega". Diagnóstico (2026-11-15): as duas
cores do prestador entravam só em alguns pontos (faixa do topo, capa, títulos, alguns botões); fundo,
cartões, textos e bordas eram fixos (`bg-white`, `bg-gray-50`, `text-gray-*`). E a capa usava texto
branco sempre, ilegível com cor clara. Não havia layout, fonte nem modo escuro.

## Decisão
1. **Motor de tema puro** (`src/lib/microsite/tema.ts`): das duas cores + escolhas do prestador gera as
   variáveis `--mx-*` (fundo, superfície, borda, texto, texto suave, título, link, botões, capa, raio).
   Mesma função no servidor (site) e no navegador (editor) — o que se vê no editor é o que vai ao ar.
2. **Contraste WCAG conferido e corrigido sozinho:** texto, títulos e links ≥ 4,5:1 sobre fundo e
   superfície; texto sobre botão escolhido entre branco/tinta pelo maior contraste. Quando a cor do
   prestador precisa de ajuste, o editor avisa ("escurecemos um pouco só nos títulos"). Teste cobre todas
   as paletas × modos × layouts.
3. **CSS só com variáveis** (`src/components/microsite/microsite.css`): nenhuma cor fixa nos blocos.
   Layout por `data-mx-layout` (clássico, moderno, minimalista, impacto); modo claro/escuro; fontes
   (Inter, Playfair, Nunito, Montserrat via `next/font`, hospedadas junto com o app, sem chamada ao
   Google no navegador do visitante); cantos retos/suaves/redondos.
4. **Escolhas gravadas em `microsites.tema` (jsonb, migration 025)**, validadas por Zod estrito; o banco
   só garante objeto e ≤ 2 KB. Valor estranho na leitura vira o tema padrão — a página nunca quebra.
5. **Um componente de apresentação** (`MicrositeView`) sem acesso a dados, para o site público e para a
   pré-visualização ao vivo (F14).

## Alternativas rejeitadas
- Gerar classes Tailwind por cor (`bg-[#hex]`): o Tailwind só gera classes vistas no build — cor
  escolhida pelo usuário em tempo de execução não existiria no CSS (é uma das causas clássicas do "cor
  não pega").
- Deixar o prestador escolher toda cor (fundo, texto...): mais liberdade, muito mais site ilegível.
  Duas cores + modo cobrem o caso com contraste garantido.

## Consequências
- URL do banner entra num `url()` de CSS: aspas, barra invertida e quebra de linha são codificadas
  antes (teste cobre). Banner em `<img>` comum nos layouts que mostram a foto (o domínio pode estar fora
  da lista do `next/image`).
- Microsite de anúncio **pendente de moderação** continua 404 para visitante (a política de leitura de
  `prestadores` só mostra anúncio ativo). Comportamento mantido de propósito: não publicar conteúdo não
  moderado. Hoje os 2 microsites ativos são de anúncios pendentes (moderação = Vinicius).
