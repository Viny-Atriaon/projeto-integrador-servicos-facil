-- Regressão da migration 025 (tema do microsite — ADR-010). Só no Postgres descartável.
\set ON_ERROR_STOP 1
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('77777777-7777-7777-7777-777777777777', 'tema@teste.invalid', '{"role":"prestador","nome":"Prestador Tema"}');
update public.profiles set role = 'prestador' where id = '77777777-7777-7777-7777-777777777777';
insert into public.categorias (nome, slug) values ('Teste Tema', 'teste-tema') on conflict do nothing;
insert into public.prestadores (user_id, categoria_id, nome_exibicao, slug, descricao, telefone, cidade, estado)
select '77777777-7777-7777-7777-777777777777', id, 'Anuncio Tema', 'anuncio-tema', 'Descricao de teste com tamanho suficiente', '11999990000', 'Cidade', 'SP'
  from public.categorias where slug = 'teste-tema';

-- 1. microsite antigo (sem tema) nasce com {} — a aplicação lê como tema padrão
insert into public.microsites (prestador_id) select id from public.prestadores where slug = 'anuncio-tema';
do $$ begin
  if (select tema from public.microsites m join public.prestadores p on p.id = m.prestador_id where p.slug = 'anuncio-tema') <> '{}'::jsonb then
    raise exception 'FALHOU 1: tema padrão';
  end if;
  raise notice 'ok 1: tema padrão = {}';
end $$;

-- 2. tema válido grava; lista e texto grande são recusados
update public.microsites set tema = '{"layout":"moderno","modo":"escuro"}'
 where prestador_id = (select id from public.prestadores where slug = 'anuncio-tema');
do $$ begin
  begin
    update public.microsites set tema = '["x"]' where prestador_id = (select id from public.prestadores where slug = 'anuncio-tema');
    raise exception 'FALHOU 2a: aceitou lista';
  exception when check_violation then null;
  end;
  begin
    update public.microsites set tema = jsonb_build_object('lixo', repeat('x', 5000)) where prestador_id = (select id from public.prestadores where slug = 'anuncio-tema');
    raise exception 'FALHOU 2b: aceitou tema enorme';
  exception when check_violation then null;
  end;
  raise notice 'ok 2: tema objeto pequeno passa; lista e lixo grande barrados';
end $$;

rollback;
