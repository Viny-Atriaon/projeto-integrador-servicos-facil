-- =====================================================================
-- ServiçosFácil — Detecção automática de região por coordenadas
-- =====================================================================
-- Recebe lat/lng (vindo do GPS do navegador OU do geo-IP) e devolve a
-- região ativa mais próxima, via fórmula de Haversine. Sem PostGIS:
-- custo zero, usa apenas as colunas latitude/longitude de `regioes`.
-- =====================================================================

create or replace function public.regiao_mais_proxima(
  p_lat double precision,
  p_lng double precision
)
returns table (
  id uuid,
  slug text,
  uf text,
  municipio text,
  regiao text,
  nome_exibicao text,
  distancia_km double precision
)
language sql
stable
as $$
  select
    r.id,
    r.slug,
    r.uf,
    r.municipio,
    r.regiao,
    r.nome_exibicao,
    -- Haversine (raio médio da Terra = 6371 km)
    2 * 6371 * asin(
      sqrt(
        power(sin(radians(r.latitude - p_lat) / 2), 2) +
        cos(radians(p_lat)) * cos(radians(r.latitude)) *
        power(sin(radians(r.longitude - p_lng) / 2), 2)
      )
    ) as distancia_km
  from public.regioes r
  where r.ativo = true
    and r.latitude is not null
    and r.longitude is not null
  order by distancia_km asc
  limit 1;
$$;

comment on function public.regiao_mais_proxima is
  'Região ativa mais próxima de uma coordenada (Haversine) — usada na detecção automática por GPS/IP';
