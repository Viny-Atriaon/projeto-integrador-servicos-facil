-- =====================================================================
-- ServiçosFácil — Chat interno + Notificações
-- =====================================================================

-- =====================================================================
-- 1. CONVERSAS
-- =====================================================================
create table public.conversas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  prestador_id uuid not null references public.prestadores(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete set null,

  ultima_mensagem text,
  ultima_mensagem_em timestamptz default now(),
  ultima_mensagem_de uuid references public.profiles(id),

  cliente_unread integer not null default 0,
  prestador_unread integer not null default 0,

  arquivado_cliente boolean not null default false,
  arquivado_prestador boolean not null default false,

  created_at timestamptz not null default now(),

  unique (cliente_id, prestador_id)
);

create index idx_conversas_cliente on public.conversas(cliente_id, ultima_mensagem_em desc);
create index idx_conversas_prestador on public.conversas(prestador_id, ultima_mensagem_em desc);

-- =====================================================================
-- 2. MENSAGENS
-- =====================================================================
create table public.mensagens (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references public.conversas(id) on delete cascade,
  remetente_id uuid not null references public.profiles(id) on delete cascade,
  texto text not null check (length(texto) between 1 and 2000),
  lida boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_mensagens_conversa on public.mensagens(conversa_id, created_at desc);

-- =====================================================================
-- 3. NOTIFICAÇÕES
-- =====================================================================
create type notificacao_tipo as enum (
  'nova_mensagem',
  'novo_lead',
  'nova_avaliacao',
  'anuncio_aprovado',
  'anuncio_bloqueado',
  'patrocinio_ativo',
  'patrocinio_expirando'
);

create table public.notificacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tipo notificacao_tipo not null,
  titulo text not null check (length(titulo) <= 120),
  mensagem text check (length(mensagem) <= 500),
  link text check (length(link) <= 500),
  lida boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_notificacoes_user on public.notificacoes(user_id, lida, created_at desc);

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.conversas enable row level security;
alter table public.mensagens enable row level security;
alter table public.notificacoes enable row level security;

create policy "conversas_select_part" on public.conversas
  for select using (
    auth.uid() = cliente_id
    or exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
  );

create policy "conversas_insert_cliente" on public.conversas
  for insert with check (auth.uid() = cliente_id);

create policy "conversas_update_part" on public.conversas
  for update using (
    auth.uid() = cliente_id
    or exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
  );

create policy "mensagens_select_conv" on public.mensagens
  for select using (
    exists (
      select 1 from conversas c
      where c.id = conversa_id
        and (c.cliente_id = auth.uid()
          or exists (select 1 from prestadores p where p.id = c.prestador_id and p.user_id = auth.uid()))
    )
  );

create policy "mensagens_insert_part" on public.mensagens
  for insert with check (
    auth.uid() = remetente_id
    and exists (
      select 1 from conversas c
      where c.id = conversa_id
        and (c.cliente_id = auth.uid()
          or exists (select 1 from prestadores p where p.id = c.prestador_id and p.user_id = auth.uid()))
    )
  );

create policy "notificacoes_select_own" on public.notificacoes
  for select using (auth.uid() = user_id);

create policy "notificacoes_update_own" on public.notificacoes
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- =====================================================================
-- TRIGGERS
-- =====================================================================
create or replace function on_nova_mensagem()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_conv conversas%rowtype;
  v_destinatario uuid;
begin
  select * into v_conv from conversas where id = new.conversa_id;

  -- Atualiza conversa
  if v_conv.cliente_id = new.remetente_id then
    v_destinatario := (select p.user_id from prestadores p where p.id = v_conv.prestador_id);
    update conversas set
      ultima_mensagem = left(new.texto, 200),
      ultima_mensagem_em = new.created_at,
      ultima_mensagem_de = new.remetente_id,
      prestador_unread = prestador_unread + 1
    where id = new.conversa_id;
  else
    v_destinatario := v_conv.cliente_id;
    update conversas set
      ultima_mensagem = left(new.texto, 200),
      ultima_mensagem_em = new.created_at,
      ultima_mensagem_de = new.remetente_id,
      cliente_unread = cliente_unread + 1
    where id = new.conversa_id;
  end if;

  -- Cria notificação para o destinatário
  if v_destinatario is not null then
    insert into notificacoes (user_id, tipo, titulo, mensagem, link)
    values (
      v_destinatario,
      'nova_mensagem',
      'Nova mensagem',
      left(new.texto, 100),
      '/chat/' || new.conversa_id
    );
  end if;

  return new;
end;
$$;

create trigger trg_nova_mensagem after insert on public.mensagens
  for each row execute function on_nova_mensagem();

-- Notifica novo lead
create or replace function on_novo_lead()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
  v_nome text;
begin
  select p.user_id, p.nome_exibicao into v_user, v_nome
  from prestadores p where p.id = new.prestador_id;

  if v_user is not null then
    insert into notificacoes (user_id, tipo, titulo, mensagem, link)
    values (
      v_user,
      'novo_lead',
      'Novo pedido de orçamento!',
      new.nome || ' solicitou um orçamento',
      '/leads'
    );
  end if;
  return new;
end;
$$;

create trigger trg_novo_lead after insert on public.leads
  for each row execute function on_novo_lead();
