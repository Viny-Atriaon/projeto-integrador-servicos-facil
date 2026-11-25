-- A tabela de credenciais dos gateways estava aberta para a chave pública.
-- Só a chave de serviço (que ignora RLS) acessa esta tabela, então RLS sem política nenhuma é o certo:
-- anon e authenticated não leem nem gravam.

alter table public.gateway_configs enable row level security;

revoke all on table public.gateway_configs from anon, authenticated;
