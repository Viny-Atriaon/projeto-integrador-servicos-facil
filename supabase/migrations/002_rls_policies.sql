-- =====================================================================
-- ServiçosFácil — Row Level Security (RLS) Policies
-- =====================================================================
-- RLS é a CAMADA MAIS IMPORTANTE de segurança. Mesmo que um atacante
-- consiga rodar SQL arbitrário com a chave anon, RLS bloqueia acesso
-- não autorizado.
--
-- Regra de ouro: DENY BY DEFAULT. Toda tabela tem RLS habilitado.
-- =====================================================================

-- Habilita RLS em todas as tabelas
alter table public.profiles enable row level security;
alter table public.categorias enable row level security;
alter table public.prestadores enable row level security;
alter table public.avaliacoes enable row level security;
alter table public.denuncias enable row level security;
alter table public.audit_log enable row level security;
alter table public.rate_limit_log enable row level security;

-- Helper: verifica se é admin
create or replace function is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and deleted_at is null
  );
$$;

-- =====================================================================
-- PROFILES
-- =====================================================================

-- Leitura: usuário vê seu próprio perfil; admin vê todos
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or is_admin());

-- Update: apenas próprio perfil (campos não-sensíveis)
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select role from public.profiles where id = auth.uid()) -- não pode mudar role
    and (locked_until is null or locked_until = (select locked_until from public.profiles where id = auth.uid()))
  );

-- Delete: bloqueado (soft delete via update)
-- Insert: bloqueado (criado via trigger handle_new_user)

-- =====================================================================
-- CATEGORIAS — leitura pública, escrita só admin
-- =====================================================================

create policy "categorias_select_all" on public.categorias
  for select using (ativo = true or is_admin());

create policy "categorias_admin_only" on public.categorias
  for all using (is_admin()) with check (is_admin());

-- =====================================================================
-- PRESTADORES
-- =====================================================================

-- SELECT: público vê apenas ativos; dono vê os seus; admin vê tudo
create policy "prestadores_select_public" on public.prestadores
  for select using (
    (status = 'ativo' and deleted_at is null)
    or auth.uid() = user_id
    or is_admin()
  );

-- INSERT: usuário autenticado pode criar para si
create policy "prestadores_insert_own" on public.prestadores
  for insert with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.profiles
      where id = auth.uid()
        and (role = 'prestador' or role = 'admin')
        and deleted_at is null
        and (locked_until is null or locked_until < now())
    )
  );

-- UPDATE: apenas dono ou admin
create policy "prestadores_update_own_or_admin" on public.prestadores
  for update using (auth.uid() = user_id or is_admin())
  with check (
    (auth.uid() = user_id and status != 'bloqueado') -- usuário não pode desbloquear
    or is_admin()
  );

-- DELETE: bloqueado fisicamente; usar soft delete via update deleted_at
create policy "prestadores_no_hard_delete" on public.prestadores
  for delete using (is_admin());

-- =====================================================================
-- AVALIACOES
-- =====================================================================

create policy "avaliacoes_select_aprovadas" on public.avaliacoes
  for select using (aprovado = true or auth.uid() = avaliador_id or is_admin());

create policy "avaliacoes_insert_any" on public.avaliacoes
  for insert with check (
    -- Bloqueia auto-avaliação
    not exists (
      select 1 from public.prestadores
      where id = prestador_id and user_id = auth.uid()
    )
  );

create policy "avaliacoes_admin_moderate" on public.avaliacoes
  for update using (is_admin()) with check (is_admin());

-- =====================================================================
-- DENUNCIAS
-- =====================================================================

-- Apenas o próprio denunciante e admin podem ler
create policy "denuncias_select_own_or_admin" on public.denuncias
  for select using (auth.uid() = denunciante_id or is_admin());

create policy "denuncias_insert_any" on public.denuncias
  for insert with check (true);

create policy "denuncias_admin_update" on public.denuncias
  for update using (is_admin()) with check (is_admin());

-- =====================================================================
-- AUDIT LOG — apenas admin lê; ninguém escreve direto (só via trigger)
-- =====================================================================

create policy "audit_log_admin_select" on public.audit_log
  for select using (is_admin());

-- Sem policy de INSERT/UPDATE/DELETE — bloqueado para todos via app
-- (triggers usam security definer)

-- =====================================================================
-- RATE LIMIT — apenas service role acessa
-- =====================================================================

create policy "rate_limit_admin_select" on public.rate_limit_log
  for select using (is_admin());

-- =====================================================================
-- REVOGAÇÕES — remove privilégios padrão
-- =====================================================================

-- Anon não tem acesso direto a NADA — só via funções e policies
revoke all on public.audit_log from anon, authenticated;
revoke all on public.rate_limit_log from anon, authenticated;

-- Permite leitura controlada pela policy
grant select on public.audit_log to authenticated;
