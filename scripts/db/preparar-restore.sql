-- Prepara um Postgres 17 puro para receber o backup do ServiçosFácil (docs/OPERACOES.md › Backup).
-- O pg_dump por schema (-n public -n auth -n storage -n ops) não leva extensões nem papéis; sem eles,
-- tabelas com citext/earthdistance e defaults com extensions.gen_random_bytes não restauram.
-- Lista conferida contra pg_extension de produção em 2026-11-15. NUNCA rodar no banco real.

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
  if not exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then create role supabase_auth_admin nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'supabase_storage_admin') then create role supabase_storage_admin nologin; end if;
end $$;

create schema if not exists extensions;
create extension if not exists pgcrypto    schema extensions;
create extension if not exists "uuid-ossp" schema extensions;
create extension if not exists citext      schema public;
create extension if not exists cube        schema public;
create extension if not exists earthdistance schema public;
create extension if not exists unaccent    schema public;
