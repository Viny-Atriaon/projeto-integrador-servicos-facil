-- Regressão (migration 020). Rodar SÓ no Postgres descartável com shim + migrations:
--   psql -v ON_ERROR_STOP=1 -f scripts/db/testes/moderacao.sql
-- Cada bloco simula o papel e o JWT que o PostgREST usa; qualquer falha aborta com a mensagem.
\set ON_ERROR_STOP 1
begin;

-- Dados: um prestador comum, um admin, uma categoria.
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'prestador@teste.invalid', '{"role":"prestador","nome":"Prestador Teste"}'),
  ('22222222-2222-2222-2222-222222222222', 'admin@teste.invalid', '{"role":"prestador","nome":"Admin Teste"}');
update public.profiles set role = 'prestador' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set role = 'admin' where id = '22222222-2222-2222-2222-222222222222';
insert into public.categorias (nome, slug) values ('Teste', 'teste-moderacao') on conflict do nothing;

-- ── Como o prestador logado ──
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);

-- 1. criar já ativo, com destaque e verificado → banco força pendente e zera o resto
insert into public.prestadores (user_id, categoria_id, nome_exibicao, slug, descricao, telefone, cidade, estado, status, destaque, verificacao_status, visualizacoes)
select '11111111-1111-1111-1111-111111111111', id, 'Anuncio Teste', 'anuncio-teste', 'Descricao de teste com tamanho suficiente', '11999990000', 'Cidade', 'SP', 'ativo', true, 'aprovada', 9999
  from public.categorias where slug = 'teste-moderacao';
do $$ declare r record; begin
  select status, destaque, verificacao_status, visualizacoes into r from public.prestadores where nome_exibicao = 'Anuncio Teste';
  if r.status <> 'pendente' or r.destaque or r.verificacao_status <> 'nao_solicitada' or r.visualizacoes <> 0 then
    raise exception 'FALHOU 1: insert não foi saneado: %', r;
  end if;
  raise notice 'ok 1: anúncio novo nasce pendente, sem destaque, sem selo, contadores zerados';
end $$;

-- 2. se aprovar sozinho → erro
do $$ begin
  begin
    update public.prestadores set status = 'ativo' where nome_exibicao = 'Anuncio Teste';
    raise exception 'FALHOU 2: dono conseguiu se aprovar';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'MODERACAO_STATUS_NAO_PERMITIDO' then raise; end if;
    raise notice 'ok 2: dono não muda pendente → ativo';
  end;
end $$;

-- 3. se dar destaque e selo numa edição comum → valores antigos mantidos, edição do texto passa
update public.prestadores set destaque = true, verificacao_status = 'aprovada', rotation_score = 99, descricao = 'Texto novo do anuncio de teste'
 where nome_exibicao = 'Anuncio Teste';
do $$ declare r record; begin
  select destaque, verificacao_status, rotation_score, descricao into r from public.prestadores where nome_exibicao = 'Anuncio Teste';
  if r.destaque or r.verificacao_status <> 'nao_solicitada' or r.rotation_score <> 1.0 or r.descricao <> 'Texto novo do anuncio de teste' then
    raise exception 'FALHOU 3: %', r;
  end if;
  raise notice 'ok 3: destaque/selo/rotation ignorados; texto atualizado';
end $$;

-- 4. pedir verificação pode
update public.prestadores set verificacao_status = 'pendente' where nome_exibicao = 'Anuncio Teste';
do $$ begin
  if (select verificacao_status from public.prestadores where nome_exibicao = 'Anuncio Teste') <> 'pendente' then
    raise exception 'FALHOU 4: dono não conseguiu pedir verificação';
  end if;
  raise notice 'ok 4: dono pede verificação';
end $$;

-- 5. avaliação publicada já aprovada e em nome de outro → aprovado=false, avaliador = quem enviou
--    (o ataque real: visitante sem login, com a chave pública, direto na API do Supabase)
reset role;
select set_config('teste.prestador', (select id::text from public.prestadores where nome_exibicao = 'Anuncio Teste'), true);
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
insert into public.avaliacoes (prestador_id, avaliador_id, nome_avaliador, nota, comentario, aprovado)
values (current_setting('teste.prestador')::uuid, '22222222-2222-2222-2222-222222222222', 'Fulano', 5,
        'Comentario de teste suficientemente longo', true);
reset role;
do $$ declare r record; begin
  select aprovado, avaliador_id into r from public.avaliacoes order by created_at desc limit 1;
  if r.aprovado or r.avaliador_id is not null then raise exception 'FALHOU 5: %', r; end if;
  raise notice 'ok 5: avaliação anônima entra não aprovada e sem se passar por outra pessoa';
end $$;

-- ── Como admin: moderação funciona ──
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
-- desde a migration 021, admin só vale com MFA verificado na sessão (aal2)
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","aal":"aal2"}', true);
update public.prestadores set status = 'ativo', verificacao_status = 'aprovada' where nome_exibicao = 'Anuncio Teste';
reset role;
do $$ declare r record; begin
  select status, verificacao_status into r from public.prestadores where nome_exibicao = 'Anuncio Teste';
  if r.status <> 'ativo' or r.verificacao_status <> 'aprovada' then raise exception 'FALHOU 6: admin não aprovou: %', r; end if;
  raise notice 'ok 6: admin aprova anúncio e verificação';
end $$;

-- ── Dono pausa e reativa um anúncio já aprovado ──
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
update public.prestadores set status = 'pausado' where nome_exibicao = 'Anuncio Teste';
update public.prestadores set status = 'ativo' where nome_exibicao = 'Anuncio Teste';
reset role;
do $$ begin
  if (select status from public.prestadores where nome_exibicao = 'Anuncio Teste') <> 'ativo' then
    raise exception 'FALHOU 7: dono não conseguiu pausar/reativar';
  end if;
  raise notice 'ok 7: dono pausa e reativa o que já foi aprovado';
end $$;

-- ── Microsite: plano e domínio verificado são da plataforma ──
insert into public.microsites (prestador_id, plano, dominio_personalizado, dominio_verificado)
values (current_setting('teste.prestador')::uuid, 'basico', 'meusite.teste.invalid', true);  -- como postgres: vale
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
update public.microsites set plano = 'premium', headline = 'Nova chamada' where prestador_id = current_setting('teste.prestador')::uuid;
update public.microsites set dominio_personalizado = 'outro.teste.invalid', dominio_verificado = true
 where prestador_id = current_setting('teste.prestador')::uuid;
reset role;
do $$ declare r record; begin
  select plano, headline, dominio_personalizado, dominio_verificado into r from public.microsites
   where prestador_id = current_setting('teste.prestador')::uuid;
  if r.plano <> 'basico' or r.headline <> 'Nova chamada' or r.dominio_personalizado <> 'outro.teste.invalid' or r.dominio_verificado then
    raise exception 'FALHOU 8: %', r;
  end if;
  raise notice 'ok 8: dono edita o site mas não vira premium; trocar o domínio tira a verificação';
end $$;

rollback;
