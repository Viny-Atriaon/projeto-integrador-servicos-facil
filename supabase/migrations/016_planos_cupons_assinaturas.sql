-- Aplicada em produção em 2026-06-21 por script avulso; versionada retroativamente em 2026-11-15
-- (ADR-006) a partir do schema real de produção, coluna a coluna. Idempotente.
-- Pacotes de assinatura, cupons de desconto e assinaturas dos prestadores.

alter type payment_provider add value if not exists 'paypal';

create table if not exists public.planos (
  id              uuid primary key default gen_random_uuid(),
  nome            text not null check (length(nome) between 2 and 80),
  slug            text not null unique check (slug ~ '^[a-z0-9-]+$'),
  descricao       text check (length(descricao) <= 500),
  valor_mensal    numeric not null check (valor_mensal >= 0),
  valor_anual     numeric check (valor_anual >= 0),
  features        jsonb not null default '[]'::jsonb,
  acessos         jsonb not null default '{}'::jsonb,
  gateways_ativos text[] not null default array['mercadopago', 'pagbank', 'stripe', 'paypal'],
  ativo           boolean not null default true,
  ordem           integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists idx_planos_ativo on public.planos (ativo, ordem);

create table if not exists public.cupons (
  id             uuid primary key default gen_random_uuid(),
  codigo         text not null unique check (length(codigo) between 3 and 30),
  descricao      text check (length(descricao) <= 200),
  tipo_desconto  text not null check (tipo_desconto in ('percentual', 'fixo')),
  valor_desconto numeric not null check (valor_desconto > 0),
  plano_ids      uuid[],
  uso_maximo     integer check (uso_maximo > 0),
  uso_atual      integer not null default 0,
  valido_ate     timestamptz,
  ativo          boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists idx_cupons_codigo on public.cupons (codigo) where ativo = true;

create table if not exists public.assinaturas (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references public.profiles(id) on delete cascade,
  plano_id                 uuid not null references public.planos(id),
  cupom_id                 uuid references public.cupons(id),
  status                   text not null default 'pendente_pagamento'
                           check (status in ('pendente_pagamento', 'ativa', 'cancelada', 'expirada', 'suspensa')),
  periodicidade            text not null default 'mensal' check (periodicidade in ('mensal', 'anual')),
  valor_pago               numeric not null check (valor_pago >= 0),
  gateway                  text check (gateway in ('mercadopago', 'pagbank', 'stripe', 'paypal', 'pagarme')),
  external_subscription_id text,
  inicio_em                timestamptz,
  expira_em                timestamptz,
  cancelado_em             timestamptz,
  renovacao_em             timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);
create index if not exists idx_assinaturas_user on public.assinaturas (user_id);
create index if not exists idx_assinaturas_plano on public.assinaturas (plano_id);
create index if not exists idx_assinaturas_status on public.assinaturas (status) where status = 'ativa';

alter table public.transacoes add column if not exists assinatura_id uuid references public.assinaturas(id);

alter table public.transacoes drop constraint if exists transacoes_referencia_tipo_check;
alter table public.transacoes add constraint transacoes_referencia_tipo_check
  check (referencia_tipo in ('patrocinio', 'boost', 'plano_mensal', 'lead_credito', 'assinatura'));

alter table public.planos enable row level security;
alter table public.cupons enable row level security;
alter table public.assinaturas enable row level security;

drop policy if exists planos_select on public.planos;
create policy planos_select on public.planos for select using (ativo = true or is_admin());
drop policy if exists planos_admin_write on public.planos;
create policy planos_admin_write on public.planos for all using (is_admin()) with check (is_admin());

drop policy if exists cupons_admin_all on public.cupons;
create policy cupons_admin_all on public.cupons for all using (is_admin()) with check (is_admin());

drop policy if exists assinaturas_select on public.assinaturas;
create policy assinaturas_select on public.assinaturas for select using (auth.uid() = user_id or is_admin());
drop policy if exists assinaturas_insert_own on public.assinaturas;
create policy assinaturas_insert_own on public.assinaturas for insert with check (auth.uid() = user_id);
drop policy if exists assinaturas_admin_write on public.assinaturas;
create policy assinaturas_admin_write on public.assinaturas for all using (is_admin()) with check (is_admin());

drop trigger if exists trg_planos_updated_at on public.planos;
create trigger trg_planos_updated_at before update on public.planos
  for each row execute function update_updated_at();
drop trigger if exists trg_cupons_updated_at on public.cupons;
create trigger trg_cupons_updated_at before update on public.cupons
  for each row execute function update_updated_at();
drop trigger if exists trg_assinaturas_updated_at on public.assinaturas;
create trigger trg_assinaturas_updated_at before update on public.assinaturas
  for each row execute function update_updated_at();

-- Pagamento confirmado ativa o patrocínio (como antes) e agora também a assinatura.
create or replace function public.on_transacao_paga()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if NEW.status = 'pago' and OLD.status != 'pago' then
    if NEW.referencia_tipo in ('patrocinio', 'boost') then
      update patrocinios set status = 'ativo'
        where id = NEW.referencia_id and status = 'pendente_pagamento';
      insert into notificacoes (user_id, tipo, titulo, mensagem, link)
      values (NEW.user_id, 'patrocinio_ativo', 'Patrocínio ativado!',
              'Seu pagamento foi confirmado e o patrocínio já está rodando.', '/dashboard');
    end if;

    if NEW.referencia_tipo = 'assinatura' and NEW.assinatura_id is not null then
      update assinaturas
        set status = 'ativa',
            inicio_em = now(),
            expira_em = case when periodicidade = 'anual' then now() + interval '1 year' else now() + interval '1 month' end,
            renovacao_em = case when periodicidade = 'anual' then now() + interval '1 year' else now() + interval '1 month' end
        where id = NEW.assinatura_id and status = 'pendente_pagamento';
      insert into notificacoes (user_id, tipo, titulo, mensagem, link)
      values (NEW.user_id, 'assinatura_ativa', 'Assinatura ativada!',
              'Seu pagamento foi confirmado. Bem-vindo ao ServiçosFácil!', '/dashboard');
    end if;
  end if;
  return NEW;
end;
$$;
