-- =====================================================================
-- ServiçosFácil — Geolocalização + Mapas
-- =====================================================================
-- Extensões nativas Postgres para cálculos de distância
create extension if not exists cube;
create extension if not exists earthdistance;

-- Adicionar campos geo aos prestadores
alter table public.prestadores add column if not exists latitude numeric(10,7);
alter table public.prestadores add column if not exists longitude numeric(10,7);
alter table public.prestadores add column if not exists endereco_completo text check (length(endereco_completo) <= 500);
alter table public.prestadores add column if not exists raio_atendimento_km int not null default 20 check (raio_atendimento_km between 1 and 500);

-- Índice geoespacial para buscas rápidas por raio
create index if not exists idx_prestadores_geo on public.prestadores
  using gist (ll_to_earth(latitude, longitude))
  where latitude is not null and longitude is not null and status = 'ativo' and deleted_at is null;

-- Função para buscar prestadores num raio (em km)
create or replace function prestadores_no_raio(
  p_lat float,
  p_lng float,
  p_raio_km int default 25,
  p_categoria_slug text default null,
  p_busca text default null,
  p_limit int default 50,
  p_offset int default 0
)
returns table (
  id uuid,
  slug text,
  nome_exibicao text,
  descricao text,
  servicos text[],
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
  distancia_km numeric
)
language sql stable security definer set search_path = public as $$
  with patrocinados as (
    select distinct pr.id
    from patrocinios pat
    inner join prestadores pr on pr.id = pat.prestador_id
    where pat.tipo = 'destaque_premium' and pat.status = 'ativo'
      and current_date between pat.data_inicio and pat.data_fim
  )
  select
    p.id, p.slug, p.nome_exibicao, p.descricao, p.servicos,
    c.nome, c.emoji,
    p.cidade, p.estado, p.logo_url, p.destaque, p.visualizacoes,
    (p.verificacao_status = 'aprovada'),
    coalesce(r.media_geral, 0),
    coalesce(r.total_avaliacoes, 0),
    (patro.id is not null),
    p.latitude, p.longitude,
    round((earth_distance(ll_to_earth(p_lat, p_lng), ll_to_earth(p.latitude::float, p.longitude::float)) / 1000)::numeric, 2) as distancia_km
  from prestadores p
  inner join categorias c on c.id = p.categoria_id
  left join v_prestador_rating r on r.prestador_id = p.id
  left join patrocinados patro on patro.id = p.id
  where p.status = 'ativo'
    and p.deleted_at is null
    and p.latitude is not null
    and p.longitude is not null
    and earth_box(ll_to_earth(p_lat, p_lng), p_raio_km * 1000) @> ll_to_earth(p.latitude::float, p.longitude::float)
    and earth_distance(ll_to_earth(p_lat, p_lng), ll_to_earth(p.latitude::float, p.longitude::float)) <= p_raio_km * 1000
    and (p_categoria_slug is null or c.slug = p_categoria_slug)
    and (
      p_busca is null
      or to_tsvector('portuguese', p.nome_exibicao || ' ' || p.descricao) @@ plainto_tsquery('portuguese', p_busca)
      or p.nome_exibicao ilike '%' || p_busca || '%'
    )
  order by
    (patro.id is not null) desc,
    p.destaque desc,
    distancia_km asc
  limit p_limit
  offset p_offset;
$$;

-- View para o mapa: pin de todos os prestadores ativos com geo
create or replace view public.v_prestadores_mapa as
select
  p.id,
  p.slug,
  p.nome_exibicao,
  p.latitude,
  p.longitude,
  p.cidade,
  p.estado,
  c.nome as categoria_nome,
  c.emoji as categoria_emoji,
  (p.verificacao_status = 'aprovada') as verificado,
  p.destaque
from prestadores p
inner join categorias c on c.id = p.categoria_id
where p.status = 'ativo'
  and p.deleted_at is null
  and p.latitude is not null
  and p.longitude is not null;
