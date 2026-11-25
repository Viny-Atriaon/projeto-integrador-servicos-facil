-- =====================================================================
-- ServiçosFácil — Microsite do prestador (site próprio)
-- =====================================================================
-- Plano premium: servicosfacil.com.br/[slug] com site configurável.
-- Config em JSONB validado pela aplicação (Zod) + RLS por dono.
-- =====================================================================

create type microsite_plano as enum ('nenhum', 'basico', 'premium');

create table public.microsites (
  id uuid primary key default gen_random_uuid(),
  prestador_id uuid not null unique references public.prestadores(id) on delete cascade,

  plano microsite_plano not null default 'nenhum',
  ativo boolean not null default false,

  -- Identidade visual
  cor_primaria text not null default '#1a3c5e' check (cor_primaria ~ '^#[0-9a-fA-F]{6}$'),
  cor_destaque text not null default '#2ecc71' check (cor_destaque ~ '^#[0-9a-fA-F]{6}$'),
  banner_url text check (length(banner_url) <= 500),
  logo_url text check (length(logo_url) <= 500),

  -- Conteúdo (estruturado, validado por Zod na app)
  headline text check (length(headline) <= 120),
  subtitulo text check (length(subtitulo) <= 250),
  sobre text check (length(sobre) <= 3000),

  -- 4 diferenciais: [{ icone, titulo, descricao }]
  diferenciais jsonb not null default '[]'::jsonb,
  -- até 8 serviços ricos: [{ imagem_url, titulo, descricao }]
  servicos_ricos jsonb not null default '[]'::jsonb,
  -- depoimentos: [{ nome, texto, nota }]
  depoimentos jsonb not null default '[]'::jsonb,
  -- vídeos: [{ titulo, youtube_id }]
  videos jsonb not null default '[]'::jsonb,

  -- Contato / ações
  whatsapp text check (whatsapp ~ '^[0-9]{10,13}$'),
  telefone text check (telefone ~ '^[0-9]{10,13}$'),
  endereco_completo text check (length(endereco_completo) <= 300),
  -- localização: link do Google Meu Negócio OU coords do endereço
  google_maps_url text check (length(google_maps_url) <= 500),
  latitude numeric(10,7),
  longitude numeric(10,7),

  -- Domínio personalizado (premium)
  dominio_personalizado text unique check (dominio_personalizado ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
  dominio_verificado boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.microsites is 'Site próprio configurável do prestador (planos básico/premium)';
create index idx_microsites_prestador on public.microsites(prestador_id);
create index idx_microsites_dominio on public.microsites(dominio_personalizado) where dominio_personalizado is not null;

create trigger trg_microsites_updated_at before update on public.microsites
  for each row execute function update_updated_at();

-- =====================================================================
-- TUTORIAIS (aba treinamento — vídeos que o admin sobe)
-- =====================================================================
create table public.tutoriais (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (length(titulo) between 3 and 120),
  descricao text check (length(descricao) <= 1000),
  youtube_id text not null check (length(youtube_id) between 5 and 20),
  categoria text check (length(categoria) <= 50),
  ordem smallint not null default 0,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create index idx_tutoriais_ativo_ordem on public.tutoriais(ativo, ordem);

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.microsites enable row level security;
alter table public.tutoriais enable row level security;

-- Microsite: leitura pública se ativo; dono e admin sempre
create policy "microsites_select_publico" on public.microsites
  for select using (
    ativo = true
    or exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
    or is_admin()
  );

create policy "microsites_insert_dono" on public.microsites
  for insert with check (
    exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
  );

create policy "microsites_update_dono" on public.microsites
  for update using (
    exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
    or is_admin()
  ) with check (
    exists (select 1 from prestadores where id = prestador_id and user_id = auth.uid())
    or is_admin()
  );

-- Tutoriais: leitura para autenticados; escrita só admin
create policy "tutoriais_select_auth" on public.tutoriais
  for select using (ativo = true or is_admin());

create policy "tutoriais_admin_all" on public.tutoriais
  for all using (is_admin()) with check (is_admin());

-- =====================================================================
-- Seed: alguns tutoriais de exemplo
-- =====================================================================
insert into public.tutoriais (titulo, descricao, youtube_id, categoria, ordem) values
  ('Como criar seu anúncio', 'Passo a passo para publicar seu primeiro anúncio.', 'dQw4w9WgXcQ', 'Primeiros passos', 1),
  ('Configurando seu site próprio', 'Aprenda a montar seu microsite profissional.', 'dQw4w9WgXcQ', 'Microsite', 2),
  ('Como receber mais orçamentos', 'Dicas para aumentar suas conversões.', 'dQw4w9WgXcQ', 'Vendas', 3)
on conflict do nothing;
