-- =====================================================================
-- ServiçosFácil — Configuração do Storage
-- =====================================================================
-- Buckets para logos e fotos dos prestadores, com policies estritas:
--   • Apenas o dono pode fazer upload no seu diretório
--   • Limite de 2MB por arquivo
--   • Apenas image/* permitido
--   • URL pública para leitura
-- =====================================================================

-- Bucket: avatars (logos dos prestadores e avatars dos usuários)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2 * 1024 * 1024, -- 2MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Bucket: fotos (galeria do prestador)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'fotos',
  'fotos',
  true,
  5 * 1024 * 1024, -- 5MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- =====================================================================
-- POLICIES de Storage
-- =====================================================================

-- AVATARS — leitura pública
create policy "avatars_public_read" on storage.objects
  for select using (bucket_id = 'avatars');

-- AVATARS — usuário só faz upload no seu próprio diretório (auth.uid() como pasta)
create policy "avatars_user_insert" on storage.objects
  for insert with check (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_user_update" on storage.objects
  for update using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_user_delete" on storage.objects
  for delete using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- FOTOS — leitura pública
create policy "fotos_public_read" on storage.objects
  for select using (bucket_id = 'fotos');

-- FOTOS — mesmas regras
create policy "fotos_user_insert" on storage.objects
  for insert with check (
    bucket_id = 'fotos'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "fotos_user_update" on storage.objects
  for update using (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "fotos_user_delete" on storage.objects
  for delete using (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
