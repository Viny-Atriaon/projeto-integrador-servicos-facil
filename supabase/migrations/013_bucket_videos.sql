-- =====================================================================
-- ServiçosFácil — Bucket de vídeos do microsite
-- =====================================================================
-- Permite o prestador subir vídeos curtos (depoimentos / galeria de
-- serviços) sem depender do YouTube. Limite de 50MB por arquivo para
-- evitar gargalo de armazenamento e manter o carregamento rápido.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'videos',
  'videos',
  true,
  52428800, -- 50MB
  array['video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- VÍDEOS — leitura pública (site é público)
create policy "videos_public_read" on storage.objects
  for select using (bucket_id = 'videos');

-- VÍDEOS — usuário só envia no próprio diretório (auth.uid() como pasta)
create policy "videos_user_insert" on storage.objects
  for insert with check (
    bucket_id = 'videos'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "videos_user_update" on storage.objects
  for update using (
    bucket_id = 'videos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "videos_user_delete" on storage.objects
  for delete using (
    bucket_id = 'videos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
