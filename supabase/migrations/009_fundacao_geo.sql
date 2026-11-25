-- =====================================================================
-- ServiçosFácil — Fundação Geo
-- =====================================================================
-- Sistema geo-segmentado: região é a fonte única que alimenta
-- banner principal, banners destaque, listagem de cards e busca.
-- Hierarquia: estado (UF) → município → região/bairro (opcional)
-- Fallback em cascata: região → cidade → estado → Brasil
-- =====================================================================

create table public.regioes (
  id uuid primary key default gen_random_uuid(),
  uf char(2) not null check (uf ~ '^[A-Z]{2}$'),
  municipio text not null check (length(municipio) between 2 and 80),
  -- regiao = bairro / região administrativa (ex: Taguatinga). null = município inteiro
  regiao text check (length(regiao) <= 80),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  nome_exibicao text not null,
  latitude numeric(10, 7),
  longitude numeric(10, 7),
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

comment on table public.regioes is 'Regiões geográficas (UF → município → bairro/RA). Fonte única de segmentação.';
create index idx_regioes_uf_municipio on public.regioes (uf, municipio) where ativo = true;
create index idx_regioes_busca on public.regioes using gin (to_tsvector('portuguese', nome_exibicao));

-- Vincula prestador a uma região
alter table public.prestadores add column if not exists regiao_id uuid references public.regioes(id);
create index if not exists idx_prestadores_regiao on public.prestadores (regiao_id)
  where status = 'ativo' and deleted_at is null;

-- Vincula patrocínio a uma região (substitui/complementa slot_cidade)
alter table public.patrocinios add column if not exists slot_regiao_id uuid references public.regioes(id);
create index if not exists idx_patrocinios_regiao on public.patrocinios (slot_regiao_id, tipo, status)
  where status = 'ativo';

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.regioes enable row level security;

create policy "regioes_select_publico" on public.regioes
  for select using (ativo = true or is_admin());

create policy "regioes_admin_all" on public.regioes
  for all using (is_admin()) with check (is_admin());

-- =====================================================================
-- FUNÇÃO: limite de 5 banners ativos por região + tipo
-- =====================================================================
create or replace function checar_limite_banner_regiao()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_count int;
begin
  if NEW.status = 'ativo'
     and NEW.tipo in ('banner_hero', 'destaque_premium')
     and NEW.slot_regiao_id is not null then
    select count(*) into v_count
    from patrocinios
    where slot_regiao_id = NEW.slot_regiao_id
      and tipo = NEW.tipo
      and status = 'ativo'
      and id <> NEW.id
      and current_date between data_inicio and data_fim;
    if v_count >= 5 then
      raise exception 'LIMITE_REGIAO: região já tem 5 banners ativos deste tipo';
    end if;
  end if;
  return NEW;
end;
$$;

create trigger trg_limite_banner_regiao
  before insert or update on public.patrocinios
  for each row execute function checar_limite_banner_regiao();

-- =====================================================================
-- FUNÇÃO: banners ativos por região (rotação aleatória, máx 5)
-- =====================================================================
create or replace function get_banners_regiao(
  p_tipo patrocinio_tipo,
  p_regiao_id uuid default null,
  p_categoria_id uuid default null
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
    and p.status = 'ativo' and p.deleted_at is null
    -- segmentação por região (null = nacional)
    and (p_regiao_id is null or pat.slot_regiao_id = p_regiao_id or pat.slot_regiao_id is null)
    and (p_categoria_id is null or pat.slot_categoria_id = p_categoria_id)
  order by random()
  limit 5;
$$;

-- =====================================================================
-- FUNÇÃO: listar prestadores com FALLBACK EM CASCATA
-- região → município → UF → Brasil. Retorna nível usado.
-- =====================================================================
create or replace function listar_prestadores_geo(
  p_regiao_id uuid default null,
  p_uf text default null,
  p_municipio text default null,
  p_categoria_slug text default null,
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
  is_patrocinado boolean,
  latitude numeric,
  longitude numeric,
  nivel_fallback text
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_nivel text;
begin
  -- decide o nível de fallback que TEM resultado
  if p_regiao_id is not null and exists (
    select 1 from prestadores pr where pr.regiao_id = p_regiao_id
      and pr.status = 'ativo' and pr.deleted_at is null
  ) then
    v_nivel := 'regiao';
  elsif p_municipio is not null and exists (
    select 1 from prestadores pr where pr.cidade ilike p_municipio
      and pr.status = 'ativo' and pr.deleted_at is null
  ) then
    v_nivel := 'municipio';
  elsif p_uf is not null and exists (
    select 1 from prestadores pr where pr.estado = upper(p_uf)
      and pr.status = 'ativo' and pr.deleted_at is null
  ) then
    v_nivel := 'uf';
  else
    v_nivel := 'brasil';
  end if;

  return query
  with patrocinados as (
    select distinct pr.id
    from patrocinios pp
    inner join prestadores pr on pr.id = pp.prestador_id
    where pp.tipo = 'destaque_premium' and pp.status = 'ativo'
      and current_date between pp.data_inicio and pp.data_fim
  )
  select
    p.id, p.slug, p.nome_exibicao, p.descricao, p.servicos,
    p.categoria_id, c.nome, c.emoji,
    p.cidade, p.estado, p.logo_url, p.destaque, p.visualizacoes,
    (p.verificacao_status = 'aprovada'),
    coalesce(r.media_geral, 0),
    coalesce(r.total_avaliacoes, 0),
    (patro.id is not null),
    p.latitude, p.longitude,
    v_nivel
  from prestadores p
  inner join categorias c on c.id = p.categoria_id
  left join v_prestador_rating r on r.prestador_id = p.id
  left join patrocinados patro on patro.id = p.id
  where p.status = 'ativo' and p.deleted_at is null
    and (
      (v_nivel = 'regiao' and p.regiao_id = p_regiao_id) or
      (v_nivel = 'municipio' and p.cidade ilike p_municipio) or
      (v_nivel = 'uf' and p.estado = upper(p_uf)) or
      (v_nivel = 'brasil')
    )
    and (p_categoria_slug is null or c.slug = p_categoria_slug)
    and (
      p_busca is null
      or to_tsvector('portuguese', p.nome_exibicao || ' ' || p.descricao) @@ plainto_tsquery('portuguese', p_busca)
      or p.nome_exibicao ilike '%' || p_busca || '%'
    )
  order by
    (patro.id is not null) desc,
    p.destaque desc,
    random() * p.rotation_score desc
  limit p_limit offset p_offset;
end;
$$;
