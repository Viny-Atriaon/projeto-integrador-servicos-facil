-- =====================================================================
-- ServiçosFácil — Features Avançadas
-- =====================================================================
-- 1. PATROCÍNIOS — banners, destaques pagos, pins
-- 2. AVALIAÇÕES — ampliar tabela existente para suportar mais
-- 3. FAVORITOS — clientes salvam prestadores
-- 4. FOTOS — tabela dedicada com ordem e descrição
-- 5. LEADS — solicitações de orçamento
-- 6. VERIFICAÇÃO — selo verificado com KYC
-- =====================================================================

-- =====================================================================
-- 1. PATROCÍNIOS
-- =====================================================================
create type patrocinio_tipo as enum (
  'destaque_premium',  -- Card destacado em todo o site (selo ⭐)
  'banner_hero',        -- Banner abaixo do hero da home
  'banner_categoria',   -- Banner exclusivo em uma categoria
  'banner_sidebar',     -- Banner lateral em buscar/perfil
  'pin_cidade',         -- 1ª posição em uma cidade específica
  'boost_7d'            -- Boost de 7 dias (fica no topo)
);

create type patrocinio_status as enum (
  'pendente_pagamento',
  'ativo',
  'pausado',
  'expirado',
  'cancelado'
);

create table public.patrocinios (
  id uuid primary key default gen_random_uuid(),
  prestador_id uuid not null references public.prestadores(id) on delete cascade,
  tipo patrocinio_tipo not null,

  -- Targeting opcional
  slot_categoria_id uuid references public.categorias(id),
  slot_cidade text check (length(slot_cidade) <= 80),

  -- Conteúdo do banner (opcional, default = perfil)
  banner_url text check (length(banner_url) <= 500),
  banner_titulo text check (length(banner_titulo) <= 100),
  banner_subtitulo text check (length(banner_subtitulo) <= 200),
  link_url text check (length(link_url) <= 500),

  -- Período do contrato
  data_inicio date not null,
  data_fim date not null check (data_fim > data_inicio),

  -- Financeiro
  valor_pago numeric(10,2) not null check (valor_pago >= 0),
  metodo_pagamento text,
  contrato_url text, -- PDF do contrato

  -- Status e métricas
  status patrocinio_status not null default 'pendente_pagamento',
  impressoes integer not null default 0,
  cliques integer not null default 0,

  -- Aprovação manual pelo admin
  aprovado_por uuid references public.profiles(id),
  aprovado_em timestamptz,
  notas_admin text check (length(notas_admin) <= 1000),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.patrocinios is 'Sistema de patrocínios e banners pagos';
create index idx_patrocinios_ativo on public.patrocinios(tipo, status, data_inicio, data_fim) where status = 'ativo';
create index idx_patrocinios_prestador on public.patrocinios(prestador_id, status);
create index idx_patrocinios_categoria on public.patrocinios(slot_categoria_id) where status = 'ativo';
create index idx_patrocinios_cidade on public.patrocinios(slot_cidade) where status = 'ativo';

create trigger trg_patrocinios_updated_at before update on public.patrocinios
  for each row execute function update_updated_at();

-- Log de impressões/cliques (auditoria) — agregar para métricas
create table public.patrocinio_eventos (
  id uuid primary key default gen_random_uuid(),
  patrocinio_id uuid not null references public.patrocinios(id) on delete cascade,
  tipo text not null check (tipo in ('impressao', 'clique')),
  ip_hash text,
  user_agent_hash text,
  referer text,
  created_at timestamptz not null default now()
);

create index idx_patrocinio_eventos_id_tipo on public.patrocinio_eventos(patrocinio_id, tipo, created_at desc);

-- =====================================================================
-- 2. AMPLIAÇÃO DA TABELA AVALIAÇÕES (adicionar campos)
-- =====================================================================
alter table public.avaliacoes add column if not exists titulo text check (length(titulo) <= 80);
alter table public.avaliacoes add column if not exists servico_realizado text check (length(servico_realizado) <= 120);
alter table public.avaliacoes add column if not exists tempo_resposta_estrelas smallint check (tempo_resposta_estrelas between 1 and 5);
alter table public.avaliacoes add column if not exists qualidade_estrelas smallint check (qualidade_estrelas between 1 and 5);
alter table public.avaliacoes add column if not exists preco_estrelas smallint check (preco_estrelas between 1 and 5);
alter table public.avaliacoes add column if not exists recomenda boolean;
alter table public.avaliacoes add column if not exists resposta_prestador text check (length(resposta_prestador) <= 1000);
alter table public.avaliacoes add column if not exists resposta_em timestamptz;

-- View para média do prestador
create or replace view public.v_prestador_rating as
select
  prestador_id,
  count(*)::int as total_avaliacoes,
  round(avg(nota)::numeric, 2) as media_geral,
  round(avg(tempo_resposta_estrelas)::numeric, 2) as media_tempo_resposta,
  round(avg(qualidade_estrelas)::numeric, 2) as media_qualidade,
  round(avg(preco_estrelas)::numeric, 2) as media_preco,
  (count(*) filter (where recomenda = true))::int as total_recomenda,
  (count(*) filter (where recomenda = false))::int as total_nao_recomenda
from public.avaliacoes
where aprovado = true
group by prestador_id;

-- =====================================================================
-- 3. FAVORITOS
-- =====================================================================
create table public.favoritos (
  user_id uuid not null references public.profiles(id) on delete cascade,
  prestador_id uuid not null references public.prestadores(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, prestador_id)
);

create index idx_favoritos_user on public.favoritos(user_id, created_at desc);

-- =====================================================================
-- 4. FOTOS DO TRABALHO (galeria)
-- =====================================================================
create table public.prestador_fotos (
  id uuid primary key default gen_random_uuid(),
  prestador_id uuid not null references public.prestadores(id) on delete cascade,
  url text not null check (length(url) <= 500),
  legenda text check (length(legenda) <= 200),
  ordem smallint not null default 0,
  created_at timestamptz not null default now()
);

create index idx_prestador_fotos on public.prestador_fotos(prestador_id, ordem);

-- =====================================================================
-- 5. LEADS — solicitações de orçamento
-- =====================================================================
create type lead_status as enum ('novo', 'visualizado', 'respondido', 'convertido', 'descartado');

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  prestador_id uuid not null references public.prestadores(id) on delete cascade,

  -- Dados do solicitante
  nome text not null check (length(nome) between 2 and 120),
  telefone text not null check (telefone ~ '^[0-9]{10,13}$'),
  email citext,

  -- Detalhes do serviço
  descricao text not null check (length(descricao) between 10 and 2000),
  urgencia text check (urgencia in ('urgente', 'esta_semana', 'flexivel')),
  orcamento_estimado text,

  status lead_status not null default 'novo',
  visualizado_em timestamptz,
  respondido_em timestamptz,

  ip_hash text,
  created_at timestamptz not null default now()
);

create index idx_leads_prestador on public.leads(prestador_id, status, created_at desc);

-- =====================================================================
-- 6. VERIFICAÇÃO (KYC)
-- =====================================================================
create type verificacao_status as enum ('nao_solicitada', 'pendente', 'aprovada', 'rejeitada');

alter table public.prestadores add column if not exists verificacao_status verificacao_status not null default 'nao_solicitada';
alter table public.prestadores add column if not exists verificacao_solicitada_em timestamptz;
alter table public.prestadores add column if not exists verificacao_aprovada_em timestamptz;
alter table public.prestadores add column if not exists verificacao_documento_url text;
alter table public.prestadores add column if not exists verificacao_notas text;

-- =====================================================================
-- 7. TAGS — flexibilidade para filtros avançados
-- =====================================================================
create table public.prestador_tags (
  prestador_id uuid not null references public.prestadores(id) on delete cascade,
  tag text not null check (tag ~ '^[a-z0-9-]+$' and length(tag) between 2 and 40),
  primary key (prestador_id, tag)
);

create index idx_prestador_tags_tag on public.prestador_tags(tag);

-- Tags sugeridas (constantes no app, mas podem ser livres)
-- Ex: 24h, fim-de-semana, emergencia, aceita-pix, com-nota-fiscal, agendamento-online

-- =====================================================================
-- RLS POLICIES (continua DENY BY DEFAULT)
-- =====================================================================
alter table public.patrocinios enable row level security;
alter table public.patrocinio_eventos enable row level security;
alter table public.favoritos enable row level security;
alter table public.prestador_fotos enable row level security;
alter table public.leads enable row level security;
alter table public.prestador_tags enable row level security;

-- PATROCÍNIOS
create policy "patrocinios_select_ativo_or_own" on public.patrocinios
  for select using (
    status = 'ativo'
    or exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
    or is_admin()
  );

create policy "patrocinios_insert_own" on public.patrocinios
  for insert with check (
    exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
  );

create policy "patrocinios_admin_update" on public.patrocinios
  for update using (is_admin() or exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid()))
  with check (
    -- Usuário só pode pausar, admin pode tudo
    is_admin()
    or (status in ('pausado', 'ativo', 'cancelado'))
  );

-- PATROCÍNIO EVENTOS — insert público (tracking), select só admin
create policy "patrocinio_eventos_insert_any" on public.patrocinio_eventos
  for insert with check (true);

create policy "patrocinio_eventos_select_admin" on public.patrocinio_eventos
  for select using (
    is_admin()
    or exists (
      select 1 from patrocinios p
      join prestadores pr on pr.id = p.prestador_id
      where p.id = patrocinio_id and pr.user_id = auth.uid()
    )
  );

-- FAVORITOS — usuário só vê e gerencia os seus
create policy "favoritos_select_own" on public.favoritos
  for select using (auth.uid() = user_id);
create policy "favoritos_insert_own" on public.favoritos
  for insert with check (auth.uid() = user_id);
create policy "favoritos_delete_own" on public.favoritos
  for delete using (auth.uid() = user_id);

-- FOTOS — leitura pública, escrita só do dono
create policy "fotos_select_public" on public.prestador_fotos
  for select using (true);
create policy "fotos_manage_own" on public.prestador_fotos
  for all using (
    exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
  ) with check (
    exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
  );

-- LEADS — só o dono do prestador vê
create policy "leads_select_own" on public.leads
  for select using (
    exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
    or is_admin()
  );
create policy "leads_insert_any" on public.leads
  for insert with check (true);
create policy "leads_update_own" on public.leads
  for update using (
    exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
  );

-- TAGS — leitura pública, escrita do dono
create policy "tags_select_public" on public.prestador_tags
  for select using (true);
create policy "tags_manage_own" on public.prestador_tags
  for all using (
    exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
  ) with check (
    exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
  );

-- =====================================================================
-- FUNCTIONS
-- =====================================================================

-- Buscar patrocínio ativo para um slot específico (com rotação aleatória)
create or replace function get_patrocinio_ativo(
  p_tipo patrocinio_tipo,
  p_categoria_id uuid default null,
  p_cidade text default null
)
returns table (
  id uuid,
  prestador_id uuid,
  banner_url text,
  banner_titulo text,
  banner_subtitulo text,
  link_url text,
  prestador_slug text,
  prestador_nome text,
  prestador_logo text,
  categoria_nome text,
  categoria_emoji text
)
language sql stable security definer set search_path = public as $$
  select
    pat.id, pat.prestador_id,
    pat.banner_url, pat.banner_titulo, pat.banner_subtitulo,
    coalesce(pat.link_url, '/prestador/' || p.slug),
    p.slug, p.nome_exibicao, p.logo_url,
    c.nome, c.emoji
  from public.patrocinios pat
  inner join public.prestadores p on p.id = pat.prestador_id
  inner join public.categorias c on c.id = p.categoria_id
  where pat.tipo = p_tipo
    and pat.status = 'ativo'
    and current_date between pat.data_inicio and pat.data_fim
    and (p_categoria_id is null or pat.slot_categoria_id = p_categoria_id)
    and (p_cidade is null or pat.slot_cidade = p_cidade or pat.slot_cidade is null)
    and p.status = 'ativo'
    and p.deleted_at is null
  order by random()
  limit 5;
$$;

-- Incrementar impressão (call do server-side via RPC)
create or replace function registrar_impressao_patrocinio(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.patrocinios set impressoes = impressoes + 1 where id = p_id;
  insert into public.patrocinio_eventos (patrocinio_id, tipo) values (p_id, 'impressao');
end;
$$;

create or replace function registrar_clique_patrocinio(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.patrocinios set cliques = cliques + 1 where id = p_id;
  insert into public.patrocinio_eventos (patrocinio_id, tipo) values (p_id, 'clique');
end;
$$;

-- Listar prestadores agora considera destaque_premium (patrocínio ativo)
-- DROP necessário pois o tipo de retorno mudou (adicionadas colunas verificado, rating, total_avaliacoes, is_patrocinado)
drop function if exists listar_prestadores_aleatorio(text, text, text, int, int);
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
  visualizacoes integer,
  verificado boolean,
  rating numeric,
  total_avaliacoes int,
  is_patrocinado boolean
)
language sql stable security definer set search_path = public as $$
  with patrocinados as (
    select distinct pr.id as prestador_id
    from patrocinios pat
    inner join prestadores pr on pr.id = pat.prestador_id
    where pat.tipo = 'destaque_premium'
      and pat.status = 'ativo'
      and current_date between pat.data_inicio and pat.data_fim
  )
  select
    p.id, p.slug, p.nome_exibicao, p.descricao, p.servicos,
    p.categoria_id, c.nome, c.emoji,
    p.cidade, p.estado, p.logo_url, p.destaque, p.visualizacoes,
    (p.verificacao_status = 'aprovada') as verificado,
    coalesce(r.media_geral, 0) as rating,
    coalesce(r.total_avaliacoes, 0) as total_avaliacoes,
    (patro.prestador_id is not null) as is_patrocinado
  from prestadores p
  inner join categorias c on c.id = p.categoria_id
  left join v_prestador_rating r on r.prestador_id = p.id
  left join patrocinados patro on patro.prestador_id = p.id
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
    -- Patrocinados primeiro, depois destaque, depois aleatório ponderado
    (patro.prestador_id is not null) desc,
    p.destaque desc,
    random() * p.rotation_score desc
  limit p_limit
  offset p_offset;
$$;
