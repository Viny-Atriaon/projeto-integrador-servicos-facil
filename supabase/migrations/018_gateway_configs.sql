-- Aplicada em produção em 2026-06-21 por script avulso; versionada retroativamente em 2026-11-15
-- (ADR-006), reproduzindo o estado real — inclusive a falta de RLS, corrigida em 019.
-- Credenciais dos gateways de pagamento, cifradas em AES-256-GCM pela aplicação.

create table if not exists public.gateway_configs (
  provider         text primary key,
  ativo            boolean not null default true,
  config_encrypted jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create or replace function public.update_gateway_configs_updated_at()
returns trigger language plpgsql as $$
begin
  NEW.updated_at = now();
  return NEW;
end;
$$;

drop trigger if exists trg_gateway_configs_updated_at on public.gateway_configs;
create trigger trg_gateway_configs_updated_at before update on public.gateway_configs
  for each row execute function public.update_gateway_configs_updated_at();
