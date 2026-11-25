-- Aplicada em produção em 2026-06-18 por script avulso; versionada retroativamente em 2026-11-15
-- (ADR-006). Idempotente: rodar de novo não muda nada.
-- Cor de fundo atrás da logo no microsite (logo com transparência some em fundo escuro).

alter table public.microsites
  add column if not exists logo_fundo_cor text default '#ffffff';
