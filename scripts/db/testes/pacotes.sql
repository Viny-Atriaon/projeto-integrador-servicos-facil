-- Regressão da migration 022 (pacotes e direitos — ADR-004). Só no Postgres descartável.
\set ON_ERROR_STOP 1
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('55555555-5555-5555-5555-555555555555', 'pacote@teste.invalid', '{"role":"prestador","nome":"Prestador Pacote"}'),
  ('66666666-6666-6666-6666-666666666666', 'outro@teste.invalid', '{"role":"prestador","nome":"Outro"}');
update public.profiles set role = 'prestador' where id in ('55555555-5555-5555-5555-555555555555', '66666666-6666-6666-6666-666666666666');
insert into public.categorias (nome, slug) values ('Teste P1', 'teste-pacote-1'), ('Teste P2', 'teste-pacote-2') on conflict do nothing;

-- 1. pacote grátis padrão existe (seed da migration) e é o único
do $$ begin
  if (select count(*) from public.planos where padrao_gratis) <> 1 then raise exception 'FALHOU 1: grátis padrão'; end if;
  if ((select direitos from public.planos where padrao_gratis) ->> 'anuncios.max')::int <> 1 then raise exception 'FALHOU 1b'; end if;
  begin
    insert into public.planos (nome, slug, valor_mensal, padrao_gratis, status) values ('Outro grátis', 'outro-gratis', 0, true, 'publicado');
    raise exception 'FALHOU 1c: aceitou segundo grátis padrão';
  exception when unique_violation then null;
  end;
  raise notice 'ok 1: um único pacote grátis padrão, com 1 anúncio';
end $$;

-- 2. sem assinatura: vale o grátis → 1º anúncio entra, 2º é barrado
insert into public.prestadores (user_id, categoria_id, nome_exibicao, slug, descricao, telefone, cidade, estado)
select '55555555-5555-5555-5555-555555555555', id, 'Anuncio P1', 'anuncio-p1', 'Descricao de teste com tamanho suficiente', '11999990000', 'Cidade', 'SP'
  from public.categorias where slug = 'teste-pacote-1';
do $$ begin
  begin
    insert into public.prestadores (user_id, categoria_id, nome_exibicao, slug, descricao, telefone, cidade, estado)
    select '55555555-5555-5555-5555-555555555555', id, 'Anuncio P2', 'anuncio-p2', 'Descricao de teste com tamanho suficiente', '11999990000', 'Cidade', 'SP'
      from public.categorias where slug = 'teste-pacote-2';
    raise exception 'FALHOU 2: passou do limite do grátis';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'PLANO_LIMITE_ATINGIDO' then raise; end if;
    raise notice 'ok 2: grátis barra o 2º anúncio (PLANO_LIMITE_ATINGIDO)';
  end;
end $$;

-- 3. assinatura ativa de pacote pago com 3 anúncios → 2º entra
insert into public.planos (nome, slug, valor_mensal, status, direitos)
values ('Pro', 'pro-teste-pacote', 49.9, 'publicado', '{"anuncios.max": 3, "fotos.max_por_anuncio": 1, "crm.ativo": true}');
insert into public.assinaturas (user_id, plano_id, status, valor_pago, inicio_em, expira_em)
select '55555555-5555-5555-5555-555555555555', id, 'ativa', 49.9, now(), now() + interval '1 month'
  from public.planos where slug = 'pro-teste-pacote';
insert into public.prestadores (user_id, categoria_id, nome_exibicao, slug, descricao, telefone, cidade, estado)
select '55555555-5555-5555-5555-555555555555', id, 'Anuncio P2', 'anuncio-p2', 'Descricao de teste com tamanho suficiente', '11999990000', 'Cidade', 'SP'
  from public.categorias where slug = 'teste-pacote-2';
do $$ begin raise notice 'ok 3: assinatura ativa do Pro libera o 2º anúncio'; end $$;

-- 4. limite de fotos do pacote (Pro = 1 foto)
insert into public.prestador_fotos (prestador_id, url) select id, 'https://exemplo.invalid/1.webp' from public.prestadores where slug = 'anuncio-p1';
do $$ begin
  begin
    insert into public.prestador_fotos (prestador_id, url) select id, 'https://exemplo.invalid/2.webp' from public.prestadores where slug = 'anuncio-p1';
    raise exception 'FALHOU 4: passou do limite de fotos';
  exception when sqlstate 'P0001' then
    raise notice 'ok 4: limite de fotos por anúncio vem do pacote';
  end;
end $$;

-- 5. assinatura vencida não vale; carência vale
update public.assinaturas set expira_em = now() - interval '1 day' where user_id = '55555555-5555-5555-5555-555555555555';
do $$ begin
  if (public.direitos_do_usuario('55555555-5555-5555-5555-555555555555') ->> 'anuncios.max')::int <> 1 then
    raise exception 'FALHOU 5a: assinatura vencida ainda vale';
  end if;
end $$;
update public.assinaturas set status = 'em_carencia' where user_id = '55555555-5555-5555-5555-555555555555';
do $$ begin
  if (public.direitos_do_usuario('55555555-5555-5555-5555-555555555555') ->> 'anuncios.max')::int <> 3 then
    raise exception 'FALHOU 5b: carência não manteve o pacote';
  end if;
  raise notice 'ok 5: vencida cai no grátis; em carência mantém o pacote';
end $$;

-- 6. pacote oculto: some da vitrine, mas quem assina continua vendo
update public.planos set status = 'oculto' where slug = 'pro-teste-pacote';
set local role authenticated;
select set_config('request.jwt.claim.sub', '66666666-6666-6666-6666-666666666666', true);
do $$ begin
  if exists (select 1 from public.planos where slug = 'pro-teste-pacote') then raise exception 'FALHOU 6a: oculto visível para quem não assina'; end if;
end $$;
select set_config('request.jwt.claim.sub', '55555555-5555-5555-5555-555555555555', true);
do $$ begin
  if not exists (select 1 from public.planos where slug = 'pro-teste-pacote') then raise exception 'FALHOU 6b: assinante não vê o próprio pacote'; end if;
  if (public.meus_direitos() ->> 'anuncios.max')::int <> 3 then raise exception 'FALHOU 6c: meus_direitos'; end if;
  raise notice 'ok 6: pacote oculto some da vitrine e continua valendo para quem assina';
end $$;

-- 7. ninguém consulta os direitos de outra pessoa
do $$ begin
  begin
    perform public.direitos_do_usuario('66666666-6666-6666-6666-666666666666');
    raise exception 'FALHOU 7: usuário leu direitos de outro';
  exception when insufficient_privilege then
    raise notice 'ok 7: direitos_do_usuario fechado para a sessão do usuário';
  end;
end $$;
reset role;

-- 8. ativo é derivado do status (código antigo continua lendo `ativo`)
do $$ begin
  if (select ativo from public.planos where slug = 'pro-teste-pacote') then raise exception 'FALHOU 8: oculto com ativo=true'; end if;
  update public.planos set status = 'publicado' where slug = 'pro-teste-pacote';
  if not (select ativo from public.planos where slug = 'pro-teste-pacote') then raise exception 'FALHOU 8b'; end if;
  raise notice 'ok 8: coluna ativo acompanha o status';
end $$;

rollback;
