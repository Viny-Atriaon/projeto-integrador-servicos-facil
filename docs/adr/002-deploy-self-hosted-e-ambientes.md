# ADR-002: Deploy self-hosted e separação de ambientes
> Data: 2026-11-15 · Status: aceito · Decisor: Vinicius Dourado

## Contexto
Desde 2026-06-18 o app roda no servidor Windows da Atriaon (`C:\atriaon\servicos-facil`, `next start`
na porta 3003, tarefa `\Atriaon\ServicoSupervisor`, Cloudflare Tunnel). O banco, a autenticação e os
arquivos ficam no Supabase Cloud (plano Free, região us-east-2 / Ohio — conferido em 2026-11-15; a anotação antiga dizia São Paulo). A doc antiga (`docs/ARQUITETURA.md`,
`docs/DEPLOY.md`) descreve Vercel + Upstash + Sentry, que nunca foram usados.

## Decisão
1. Produção = pasta `C:\atriaon\servicos-facil`, que só recebe código por `git pull` da `main`.
   Desenvolvimento = clone em `servicos-facil`, branch `develop`.
2. Deploy manual por roteiro único em `docs/OPERACOES.md` (Solo → simplificado):
   pull → install só se o lockfile mudou → build com prioridade baixa → reinício pela tarefa → smoke.
3. Banco de desenvolvimento: um 2º projeto Supabase (Free). Até ele existir, migrations são
   validadas num Postgres descartável local com os esquemas do Supabase simulados
   (`scripts/db/shim-supabase.sql`) e aplicadas em produção só se forem aditivas, com snapshot antes.
4. Keep-alive diário do Supabase continua (o Free pausa por inatividade — ).

## Alternativas rejeitadas
- Voltar para Vercel — o servidor já existe, custo zero e túnel pronto; mudar agora é risco sem dor medida.
- Supabase local via Docker para dev — sobe ~10 containers numa máquina que já é o teto de produção.

## Consequências
- `npm install`/build disputam CPU com outros sistemas: sempre `BelowNormal` e um de cada vez.
- Enquanto não houver banco de dev, fica como pendência com exceção registrada no ESTADO.
