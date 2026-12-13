# ADR-006: Runner de migrations próprio
> Data: 2026-11-15 · Status: aceito · Decisor: Vinicius Dourado

## Contexto
O Supabase CLI é bloqueado pelo Device Guard desta máquina. Em junho as migrations 016–018 foram
aplicadas com scripts avulsos de Node que foram apagados depois: quatro tabelas e duas colunas de
produção não existiam no repositório (violada) e não havia registro do que foi aplicado.

## Decisão
- `scripts/db/migrate.mjs` (Node + `pg`, devDependency) aplica os arquivos de `supabase/migrations/`
  em ordem, cada um numa transação, com `lock_timeout` e `statement_timeout`, sob advisory lock
  (anti-concorrência — ), e registra nome + sha256 em `ops.schema_migrations`.
- O schema `ops` não é exposto pela API do Supabase (só `public` é) e não dá grant a `anon`.
- Migration já registrada com hash diferente do arquivo = erro.
- Linha de base: 001–018 foram marcadas como aplicadas em 2026-11-15 (`baseline`), depois de conferir
  o schema de produção coluna a coluna contra os arquivos.
- Conexão por variáveis de ambiente (`SF_DB_URL`); nada de senha no repositório.

## Alternativas rejeitadas
- Voltar a scripts avulsos — sem histórico, sem trava, foi o que gerou a lacuna.
- `supabase db push` por outra máquina — dependência de máquina extra para todo deploy.

## Consequências
- O registro de migrations do Supabase CLI (`supabase_migrations`) não é usado; se um dia o CLI voltar,
  importa-se a lista de `ops.schema_migrations`.
