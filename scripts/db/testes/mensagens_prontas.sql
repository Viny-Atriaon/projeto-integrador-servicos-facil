-- Regressão da migration 027 (mensagens prontas — ADR-007, modo 1). Só no Postgres descartável.
\set ON_ERROR_STOP 1
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'msg-a@teste.invalid', '{"role":"prestador","nome":"Dono A"}'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'msg-b@teste.invalid', '{"role":"prestador","nome":"Dono B"}');

-- 1. dono cria a dele; não consegue criar em nome de outro
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-00000000000a', true);
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a"}', true);
insert into public.mensagens_prontas (prestador_id, titulo, texto) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'Oi', 'Olá, {cliente}!');
do $$ begin
  begin
    insert into public.mensagens_prontas (prestador_id, titulo, texto) values ('bbbbbbbb-0000-0000-0000-00000000000b', 'Falsa', 'mensagem falsa');
    raise exception 'FALHOU 1: criou em nome de outro';
  exception when insufficient_privilege or check_violation then null;
  end;
  raise notice 'ok 1: dono cria a dele e não cria em nome de outro';
end $$;

-- 2. outro dono não vê nem altera
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-00000000000b', true);
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-00000000000b"}', true);
do $$
declare n int;
begin
  if (select count(*) from public.mensagens_prontas) <> 0 then raise exception 'FALHOU 2: vê a do outro'; end if;
  update public.mensagens_prontas set texto = 'sequestrada' where titulo = 'Oi';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU 2b: alterou a do outro'; end if;
  raise notice 'ok 2: outro prestador não vê nem altera';
end $$;

-- 3. visitante não lê
reset role;
set local role anon;
do $$ begin
  begin
    perform count(*) from public.mensagens_prontas;
    raise exception 'FALHOU 3: anon leu';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok 3: visitante sem acesso';
end $$;

-- 4. teto de 50 por prestador
reset role;
insert into public.mensagens_prontas (prestador_id, titulo, texto)
select 'aaaaaaaa-0000-0000-0000-00000000000a', 'M' || g, 'texto ' || g from generate_series(2, 50) g;
do $$ begin
  begin
    insert into public.mensagens_prontas (prestador_id, titulo, texto) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'M51', 'texto 51');
    raise exception 'FALHOU 4: passou de 50';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'LIMITE_MENSAGENS_PRONTAS' then raise; end if;
  end;
  raise notice 'ok 4: teto de 50 mensagens';
end $$;

-- 5. mensagem do botão do microsite tem teto de 300
do $$ begin
  begin
    insert into public.categorias (nome, slug) values ('Cat Msg', 'cat-msg') on conflict do nothing;
    insert into public.prestadores (user_id, categoria_id, nome_exibicao, slug, descricao, telefone, cidade, estado)
    select 'aaaaaaaa-0000-0000-0000-00000000000a', id, 'Anuncio Msg', 'anuncio-msg', 'Descricao de teste com tamanho suficiente', '11999990000', 'Cidade', 'SP'
      from public.categorias where slug = 'cat-msg';
    insert into public.microsites (prestador_id, mensagem_whatsapp) select id, repeat('x', 301) from public.prestadores where slug = 'anuncio-msg';
    raise exception 'FALHOU 5: aceitou 301';
  exception when check_violation then null;
  end;
  raise notice 'ok 5: mensagem do microsite limitada a 300';
end $$;

rollback;
