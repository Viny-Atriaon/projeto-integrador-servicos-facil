-- =====================================================================
-- ServiçosFácil — Sistema de Cotação Múltipla (Jobs Marketplace)
-- =====================================================================

create type job_status as enum ('aberto', 'em_negociacao', 'fechado', 'cancelado', 'expirado');
create type cotacao_status as enum ('enviada', 'aceita', 'recusada');

-- =====================================================================
-- JOBS — pedidos de orçamento postados por clientes
-- =====================================================================
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  categoria_id uuid not null references public.categorias(id),

  titulo text not null check (length(titulo) between 5 and 120),
  descricao text not null check (length(descricao) between 20 and 5000),
  orcamento_min numeric(10,2) check (orcamento_min >= 0),
  orcamento_max numeric(10,2) check (orcamento_max >= 0),

  cidade text not null check (length(cidade) between 2 and 80),
  estado char(2) not null,
  latitude numeric(10,7),
  longitude numeric(10,7),

  urgencia text check (urgencia in ('urgente', 'esta_semana', 'flexivel')),
  prazo_dias int check (prazo_dias between 1 and 365),

  fotos text[] default '{}'::text[] check (array_length(fotos, 1) is null or array_length(fotos, 1) <= 5),

  status job_status not null default 'aberto',
  cotacoes_count int not null default 0,
  expira_em timestamptz not null default (now() + interval '30 days'),

  prestador_escolhido uuid references public.prestadores(id),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_jobs_aberto on public.jobs(status, created_at desc) where status = 'aberto';
create index idx_jobs_categoria on public.jobs(categoria_id, status);
create index idx_jobs_cliente on public.jobs(cliente_id, created_at desc);

-- =====================================================================
-- COTAÇÕES — propostas dos prestadores aos jobs
-- =====================================================================
create table public.cotacoes (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  prestador_id uuid not null references public.prestadores(id) on delete cascade,

  valor numeric(10,2) not null check (valor > 0),
  prazo_dias int not null check (prazo_dias between 1 and 365),
  mensagem text not null check (length(mensagem) between 10 and 2000),

  status cotacao_status not null default 'enviada',

  created_at timestamptz not null default now(),

  unique (job_id, prestador_id)
);

create index idx_cotacoes_job on public.cotacoes(job_id, valor asc);
create index idx_cotacoes_prestador on public.cotacoes(prestador_id, created_at desc);

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.jobs enable row level security;
alter table public.cotacoes enable row level security;

create policy "jobs_select_publico" on public.jobs
  for select using (
    status = 'aberto'
    or auth.uid() = cliente_id
    or exists (select 1 from cotacoes where job_id = id and prestador_id in (select id from prestadores where user_id = auth.uid()))
    or is_admin()
  );

create policy "jobs_insert_cliente" on public.jobs
  for insert with check (auth.uid() = cliente_id);

create policy "jobs_update_cliente" on public.jobs
  for update using (auth.uid() = cliente_id) with check (auth.uid() = cliente_id);

create policy "cotacoes_select_part" on public.cotacoes
  for select using (
    exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
    or exists (select 1 from jobs where id = job_id and cliente_id = auth.uid())
    or is_admin()
  );

create policy "cotacoes_insert_prest" on public.cotacoes
  for insert with check (
    exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
    and exists (select 1 from jobs where id = job_id and status = 'aberto')
  );

create policy "cotacoes_update_part" on public.cotacoes
  for update using (
    exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
    or exists (select 1 from jobs where id = job_id and cliente_id = auth.uid())
  );

-- =====================================================================
-- TRIGGERS
-- =====================================================================
create or replace function on_nova_cotacao()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_cliente uuid;
  v_titulo text;
  v_prest_nome text;
begin
  select cliente_id, titulo into v_cliente, v_titulo
  from jobs where id = new.job_id;

  select nome_exibicao into v_prest_nome
  from prestadores where id = new.prestador_id;

  -- Atualiza contador
  update jobs set cotacoes_count = cotacoes_count + 1 where id = new.job_id;

  -- Notifica cliente
  if v_cliente is not null then
    insert into notificacoes (user_id, tipo, titulo, mensagem, link)
    values (
      v_cliente,
      'novo_lead',
      'Nova cotação recebida!',
      v_prest_nome || ' cotou seu pedido: ' || v_titulo,
      '/jobs/' || new.job_id
    );
  end if;
  return new;
end;
$$;

create trigger trg_nova_cotacao after insert on public.cotacoes
  for each row execute function on_nova_cotacao();

create trigger trg_jobs_updated_at before update on public.jobs
  for each row execute function update_updated_at();
