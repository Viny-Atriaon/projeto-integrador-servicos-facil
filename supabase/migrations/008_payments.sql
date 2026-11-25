-- =====================================================================
-- ServiçosFácil — Sistema de Pagamentos Multi-Gateway
-- =====================================================================
-- Suporta: Mercado Pago, Pagar.me, PagBank, Stripe
-- Cada gateway implementa o mesmo "contrato" via adapters em src/lib/payments
-- =====================================================================

create type payment_provider as enum ('mercadopago', 'pagarme', 'pagbank', 'stripe');
create type payment_method as enum ('pix', 'boleto', 'cartao_credito', 'cartao_debito');
create type payment_status as enum (
  'pendente',      -- aguardando ação do usuário
  'processando',   -- gateway processando
  'pago',          -- confirmado
  'falhou',        -- recusado/timeout
  'cancelado',     -- usuário desistiu
  'estornado',     -- reembolso emitido
  'expirado'       -- não pago a tempo
);

-- =====================================================================
-- TRANSAÇÕES (intent de pagamento + status)
-- =====================================================================
create table public.transacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,

  -- O que está sendo pago
  referencia_tipo text not null check (referencia_tipo in ('patrocinio', 'boost', 'plano_mensal', 'lead_credito')),
  referencia_id uuid not null,
  descricao text not null check (length(descricao) <= 200),

  -- Valor
  valor numeric(10,2) not null check (valor > 0),
  taxa numeric(10,2) not null default 0,
  valor_liquido numeric(10,2) generated always as (valor - taxa) stored,

  -- Gateway
  provider payment_provider not null,
  metodo payment_method not null,
  external_id text,                  -- ID da transação no gateway
  external_payment_url text,         -- URL de checkout / QR PIX

  -- Status
  status payment_status not null default 'pendente',

  -- Datas
  expira_em timestamptz default (now() + interval '1 day'),
  pago_em timestamptz,
  cancelado_em timestamptz,

  -- Webhook log
  webhook_payload jsonb,
  webhook_recebido_em timestamptz,

  -- Anti-fraude
  ip_hash text,
  user_agent_hash text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_transacoes_user on public.transacoes(user_id, created_at desc);
create index idx_transacoes_status on public.transacoes(status) where status in ('pendente', 'processando');
create index idx_transacoes_external on public.transacoes(provider, external_id);
create index idx_transacoes_referencia on public.transacoes(referencia_tipo, referencia_id);

create trigger trg_transacoes_updated_at before update on public.transacoes
  for each row execute function update_updated_at();

-- =====================================================================
-- WEBHOOK LOG (idempotência + auditoria)
-- =====================================================================
create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider payment_provider not null,
  external_event_id text,            -- ID único do gateway (idempotência)
  evento_tipo text,                  -- payment.created, payment.approved, etc
  payload jsonb not null,
  signature_valid boolean,
  processado boolean not null default false,
  processado_em timestamptz,
  erro text,
  created_at timestamptz not null default now(),

  unique (provider, external_event_id)
);

create index idx_webhook_unprocessed on public.webhook_events(processado, created_at) where processado = false;

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.transacoes enable row level security;
alter table public.webhook_events enable row level security;

create policy "transacoes_select_own" on public.transacoes
  for select using (auth.uid() = user_id or is_admin());

create policy "transacoes_insert_own" on public.transacoes
  for insert with check (auth.uid() = user_id);

-- Webhooks só admin lê; ninguém escreve via API (apenas service role)
create policy "webhook_events_admin_select" on public.webhook_events
  for select using (is_admin());

-- =====================================================================
-- TRIGGER: quando transação fica "paga", ativa o patrocínio referenciado
-- =====================================================================
create or replace function on_transacao_paga()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if NEW.status = 'pago' and OLD.status != 'pago' then
    -- Ativar patrocínio se for esse o tipo
    if NEW.referencia_tipo in ('patrocinio', 'boost') then
      update patrocinios
      set status = 'ativo'
      where id = NEW.referencia_id and status = 'pendente_pagamento';

      -- Notificar usuário
      insert into notificacoes (user_id, tipo, titulo, mensagem, link)
      values (
        NEW.user_id,
        'patrocinio_ativo',
        'Patrocínio ativado!',
        'Seu pagamento foi confirmado e o patrocínio já está rodando.',
        '/dashboard'
      );
    end if;
  end if;
  return NEW;
end;
$$;

create trigger trg_transacao_paga after update on public.transacoes
  for each row execute function on_transacao_paga();
