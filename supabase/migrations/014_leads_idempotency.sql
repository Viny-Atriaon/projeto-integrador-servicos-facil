-- =====================================================================
-- 014 — Idempotência de Leads (anti-spam / anti-duplicate)
-- =====================================================================
-- Impede que o mesmo telefone envie mais de 1 lead para o mesmo
-- prestador no mesmo dia (baseado em created_at truncado por dia).
--
-- Proteção em camadas:
--   1. Middleware (rate-limit por IP)     — bloqueia flood
--   2. Este índice único (DB)            — bloqueia mesmo após bypass de rede
--
-- Nota: um lead rejeitado retorna HTTP 409 com mensagem amigável.
-- Se o prestador quiser um segundo contato, o lead do dia anterior
-- ainda fica disponível no painel.
-- =====================================================================

CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_idempotency
  ON public.leads (prestador_id, telefone, date_trunc('day', created_at AT TIME ZONE 'America/Sao_Paulo'));

-- Índice auxiliar para a consulta do painel (não duplica o acima)
CREATE INDEX IF NOT EXISTS idx_leads_ip_hash
  ON public.leads (ip_hash, created_at DESC)
  WHERE ip_hash IS NOT NULL;
