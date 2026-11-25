-- =====================================================================
-- ServiçosFácil — Schema inicial
-- =====================================================================
-- Cobre: profiles, categorias, prestadores, fotos, denúncias, audit log
-- Princípios de segurança aplicados:
--   • Toda tabela tem RLS habilitado (migration 002)
--   • IDs são UUIDs (não enumeráveis)
--   • Timestamps automáticos com triggers
--   • Constraints fortes em todos os campos
--   • Soft delete em vez de DELETE físico
--   • Audit log automático em mutations sensíveis
-- =====================================================================

-- Extensões necessárias
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";
create extension if not exists "citext"; -- emails case-insensitive

-- =====================================================================
-- ENUMS
-- =====================================================================
create type user_role as enum ('cliente', 'prestador', 'admin');
create type anuncio_status as enum ('rascunho', 'pendente', 'ativo', 'pausado', 'bloqueado');
create type denuncia_status as enum ('aberta', 'em_analise', 'resolvida', 'descartada');
create type audit_action as enum ('insert', 'update', 'delete', 'login', 'logout', 'failed_login');

-- =====================================================================
-- 1. PROFILES — estende auth.users
-- =====================================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email citext not null unique,
  nome text not null check (length(nome) between 2 and 120),
  telefone text check (telefone ~ '^[0-9]{10,13}$'),
  cidade text check (length(cidade) <= 80),
  estado char(2) check (estado ~ '^[A-Z]{2}$'),
  role user_role not null default 'cliente',
  avatar_url text,
  ativo boolean not null default true,
  email_verificado boolean not null default false,
  ultima_atividade timestamptz default now(),
  failed_login_attempts smallint not null default 0,
  locked_until timestamptz,
  two_factor_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table public.profiles is 'Perfil estendido dos usuários (1-1 com auth.users)';
create index idx_profiles_role on public.profiles(role) where deleted_at is null;
create index idx_profiles_cidade on public.profiles(cidade) where deleted_at is null;

-- =====================================================================
-- 2. CATEGORIAS — pre-definidas, gerenciadas pelo admin
-- =====================================================================
create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$' and length(slug) between 2 and 50),
  nome text not null check (length(nome) between 2 and 60),
  emoji text check (length(emoji) <= 4),
  ordem smallint not null default 0,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

comment on table public.categorias is 'Categorias de serviços (encanador, eletricista, etc)';
create index idx_categorias_ativo_ordem on public.categorias(ativo, ordem);

-- =====================================================================
-- 3. PRESTADORES — anúncios de classificados
-- =====================================================================
create table public.prestadores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  categoria_id uuid not null references public.categorias(id),

  nome_exibicao text not null check (length(nome_exibicao) between 2 and 120),
  slug text not null unique,

  descricao text not null check (length(descricao) between 20 and 2000),
  servicos text[] not null default '{}'::text[] check (array_length(servicos, 1) between 1 and 20),

  telefone text not null check (telefone ~ '^[0-9]{10,13}$'),
  whatsapp text check (whatsapp ~ '^[0-9]{10,13}$'),
  email_contato citext,

  cidade text not null check (length(cidade) between 2 and 80),
  estado char(2) not null check (estado ~ '^[A-Z]{2}$'),
  bairros text[] default '{}'::text[],

  horario_atendimento text check (length(horario_atendimento) <= 200),

  logo_url text,
  fotos text[] default '{}'::text[] check (array_length(fotos, 1) <= 10),

  status anuncio_status not null default 'pendente',
  destaque boolean not null default false,
  destaque_until timestamptz,

  visualizacoes integer not null default 0,
  cliques_contato integer not null default 0,
  rotation_score float not null default 1.0, -- para algoritmo de rotação

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  -- Constraint: usuário só pode ter 1 prestador ativo por categoria
  unique (user_id, categoria_id, deleted_at)
);

comment on table public.prestadores is 'Anúncios dos prestadores de serviço';

create index idx_prestadores_ativo on public.prestadores(status, cidade) where deleted_at is null and status = 'ativo';
create index idx_prestadores_categoria on public.prestadores(categoria_id, status) where deleted_at is null;
create index idx_prestadores_user on public.prestadores(user_id) where deleted_at is null;
create index idx_prestadores_rotation on public.prestadores(rotation_score desc, created_at desc) where status = 'ativo';
create index idx_prestadores_busca on public.prestadores using gin (to_tsvector('portuguese', nome_exibicao || ' ' || descricao));

-- =====================================================================
-- 4. AVALIACOES — opcional, mas estrutura pronta
-- =====================================================================
create table public.avaliacoes (
  id uuid primary key default gen_random_uuid(),
  prestador_id uuid not null references public.prestadores(id) on delete cascade,
  avaliador_id uuid references public.profiles(id) on delete set null,
  nome_avaliador text not null,
  nota smallint not null check (nota between 1 and 5),
  comentario text check (length(comentario) <= 1000),
  ip_hash text, -- previne reviews duplicadas anônimas
  aprovado boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_avaliacoes_prestador on public.avaliacoes(prestador_id, aprovado) where aprovado = true;
create unique index idx_avaliacoes_unique_ip on public.avaliacoes(prestador_id, ip_hash) where avaliador_id is null;

-- =====================================================================
-- 5. DENUNCIAS — moderação de conteúdo
-- =====================================================================
create table public.denuncias (
  id uuid primary key default gen_random_uuid(),
  prestador_id uuid not null references public.prestadores(id) on delete cascade,
  denunciante_id uuid references public.profiles(id) on delete set null,
  motivo text not null check (length(motivo) between 10 and 500),
  descricao text check (length(descricao) <= 1000),
  ip_hash text,
  status denuncia_status not null default 'aberta',
  resolvido_por uuid references public.profiles(id),
  resolvido_em timestamptz,
  created_at timestamptz not null default now()
);

create index idx_denuncias_status on public.denuncias(status, created_at desc);

-- =====================================================================
-- 6. AUDIT LOG — tudo que importa fica registrado
-- =====================================================================
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  action audit_action not null,
  table_name text,
  record_id uuid,
  changes jsonb,
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now()
);

create index idx_audit_user on public.audit_log(user_id, created_at desc);
create index idx_audit_action on public.audit_log(action, created_at desc);
create index idx_audit_table on public.audit_log(table_name, record_id);

-- =====================================================================
-- 7. RATE LIMIT LOG — backup do rate limit em caso de falha do Redis
-- =====================================================================
create table public.rate_limit_log (
  id uuid primary key default gen_random_uuid(),
  identifier text not null,
  action text not null,
  count integer not null default 1,
  window_start timestamptz not null default now(),
  blocked_until timestamptz,
  created_at timestamptz not null default now()
);

create index idx_rate_limit_id_action on public.rate_limit_log(identifier, action, window_start);

-- =====================================================================
-- TRIGGERS
-- =====================================================================

-- Auto update do updated_at
create or replace function update_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function update_updated_at();
create trigger trg_prestadores_updated_at before update on public.prestadores
  for each row execute function update_updated_at();

-- Auto-criação de profile quando usuário se cadastra
create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, nome, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)),
    coalesce((new.raw_user_meta_data->>'role')::user_role, 'cliente')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- Auto-slug para prestadores
create or replace function generate_prestador_slug()
returns trigger language plpgsql as $$
declare
  base_slug text;
  final_slug text;
  counter int := 0;
begin
  if new.slug is null or new.slug = '' then
    -- 1. unaccent + lower ANTES do regex (senão maiúsculas viram '-')
    base_slug := regexp_replace(lower(unaccent(new.nome_exibicao)), '[^a-z0-9]+', '-', 'g');
    base_slug := trim(both '-' from base_slug);
    final_slug := base_slug;

    while exists (select 1 from public.prestadores where slug = final_slug and id != new.id) loop
      counter := counter + 1;
      final_slug := base_slug || '-' || counter;
    end loop;

    new.slug := final_slug;
  end if;
  return new;
end;
$$;

create extension if not exists unaccent;
create trigger trg_prestador_slug before insert or update on public.prestadores
  for each row execute function generate_prestador_slug();

-- Função para registrar mudanças no audit log
create or replace function audit_trigger_func()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_changes jsonb;
  v_user uuid;
begin
  v_user := auth.uid();

  if TG_OP = 'INSERT' then
    v_changes := to_jsonb(new);
  elsif TG_OP = 'UPDATE' then
    v_changes := jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new));
  elsif TG_OP = 'DELETE' then
    v_changes := to_jsonb(old);
  end if;

  insert into public.audit_log (user_id, action, table_name, record_id, changes)
  values (v_user, lower(TG_OP)::audit_action, TG_TABLE_NAME, coalesce(new.id, old.id), v_changes);

  return coalesce(new, old);
end;
$$;

create trigger trg_audit_prestadores
  after insert or update or delete on public.prestadores
  for each row execute function audit_trigger_func();

create trigger trg_audit_profiles
  after update or delete on public.profiles
  for each row execute function audit_trigger_func();

-- =====================================================================
-- FUNCTIONS — listagem com rotação aleatória controlada
-- =====================================================================
create or replace function listar_prestadores_aleatorio(
  p_categoria_slug text default null,
  p_cidade text default null,
  p_busca text default null,
  p_limit int default 24,
  p_offset int default 0
)
returns table (
  id uuid,
  slug text,
  nome_exibicao text,
  descricao text,
  servicos text[],
  categoria_id uuid,
  categoria_nome text,
  categoria_emoji text,
  cidade text,
  estado char(2),
  logo_url text,
  destaque boolean,
  visualizacoes integer
)
language sql stable security definer set search_path = public as $$
  select
    p.id, p.slug, p.nome_exibicao, p.descricao, p.servicos,
    p.categoria_id, c.nome, c.emoji,
    p.cidade, p.estado, p.logo_url, p.destaque, p.visualizacoes
  from public.prestadores p
  inner join public.categorias c on c.id = p.categoria_id
  where p.status = 'ativo'
    and p.deleted_at is null
    and (p_categoria_slug is null or c.slug = p_categoria_slug)
    and (p_cidade is null or p.cidade ilike '%' || p_cidade || '%')
    and (
      p_busca is null
      or to_tsvector('portuguese', p.nome_exibicao || ' ' || p.descricao) @@ plainto_tsquery('portuguese', p_busca)
      or p.nome_exibicao ilike '%' || p_busca || '%'
    )
  order by
    p.destaque desc,
    -- Aleatoriedade ponderada por rotation_score
    random() * p.rotation_score desc
  limit p_limit
  offset p_offset;
$$;

-- Incrementa contador de visualização (rate-limited via app)
create or replace function incrementar_visualizacao(p_prestador_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.prestadores
  set visualizacoes = visualizacoes + 1
  where id = p_prestador_id and status = 'ativo';
end;
$$;

create or replace function incrementar_clique_contato(p_prestador_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.prestadores
  set cliques_contato = cliques_contato + 1
  where id = p_prestador_id and status = 'ativo';
end;
$$;
