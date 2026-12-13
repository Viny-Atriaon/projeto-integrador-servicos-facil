# ADR-003: Posse e isolamento por prestador
> Data: 2026-11-15 · Status: aceito · Decisor: Vinicius Dourado

## Contexto
Cada prestador é um cliente pagante do SaaS e dono dos seus dados (clientes, orçamentos, OS,
finanças, conversas). Não há empresa com vários usuários no MVP. O app acessa o banco com a chave
pública (RLS) nas telas e com a chave de serviço em rotas de servidor.

## Decisão
- A unidade de isolamento é o usuário dono (`owner_id`/`user_id` = `auth.users.id`). Toda tabela de
  dado de negócio tem a coluna de dono, índice nela e RLS `auth.uid() = dono`.
- O dono vem SEMPRE da sessão (`auth.uid()` no banco, `supabase.auth.getUser()` no servidor), nunca
  do corpo, da query ou da URL.
- Rotas que usam a chave de serviço (que ignora RLS) filtram por dono explicitamente e passam por um
  helper de posse (`requireOwner`), coberto por teste com 2 contas.
- Tabela nova: RLS ligada no mesmo arquivo de migration; `anon` sem grant de escrita.

## Alternativas rejeitadas
- Conta "empresa" com vários usuários já no MVP — sem demanda medida; a coluna de dono permite
  migrar depois por expand/contract (adicionar `empresa_id`, preencher, trocar a política).
- Schema por prestador — custo operacional alto no Supabase e sem ganho no volume previsto.

## Consequências
- Funcionalidade de equipe (vários usuários por negócio) exige ADR novo e migração planejada.
