-- Papel de super admin no banco e MFA obrigatório para papel administrativo (ADR-009).
--
-- Antes: o super admin era "quem tem o e-mail X" (fixo em 3 arquivos do código) e o admin de moderação
-- era só `profiles.role = 'admin'`, sem segundo fator. Agora:
--   - `super_admin` é um valor do papel, dado por operação (não por cadastro) — ver docs/OPERACOES.md;
--   - is_admin() vale para admin e super_admin, e SÓ numa sessão com MFA verificado (aal2 no JWT).
--     Uma senha vazada sozinha não abre moderação nem as políticas de admin do banco.
-- As comparações usam role::text porque o valor novo do enum não pode ser usado na mesma transação
-- em que foi criado.

alter type user_role add value if not exists 'super_admin';

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (
       select 1 from public.profiles
        where id = auth.uid() and role::text in ('admin', 'super_admin') and deleted_at is null
     );
$$;

create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (
       select 1 from public.profiles
        where id = auth.uid() and role::text = 'super_admin' and deleted_at is null
     );
$$;
revoke all on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated;
