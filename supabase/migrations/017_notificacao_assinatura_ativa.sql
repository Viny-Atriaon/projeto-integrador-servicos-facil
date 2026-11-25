-- Aplicada em produção em 2026-06-21 por script avulso; versionada retroativamente em 2026-11-15
-- (ADR-006). Idempotente. Usada pelo gatilho on_transacao_paga (016).

alter type notificacao_tipo add value if not exists 'assinatura_ativa';
