-- Regressão (migration 020a) e do MFA no is_admin (migration 021).
-- Rodar SÓ no Postgres descartável com shim + migrations: psql -v ON_ERROR_STOP=1 -f scripts/db/testes/cobranca.sql
\set ON_ERROR_STOP 1
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('33333333-3333-3333-3333-333333333333', 'cobranca@teste.invalid', '{"role":"prestador","nome":"Prestador Cobranca"}'),
  ('44444444-4444-4444-4444-444444444444', 'admin-mfa@teste.invalid', '{"role":"prestador","nome":"Admin MFA"}');
update public.profiles set role = 'prestador' where id = '33333333-3333-3333-3333-333333333333';
update public.profiles set role = 'admin' where id = '44444444-4444-4444-4444-444444444444';
insert into public.categorias (nome, slug) values ('Teste C', 'teste-cobranca') on conflict do nothing;
insert into public.prestadores (user_id, categoria_id, nome_exibicao, slug, descricao, telefone, cidade, estado)
select '33333333-3333-3333-3333-333333333333', id, 'Anuncio Cobranca', 'anuncio-cobranca', 'Descricao de teste com tamanho suficiente', '11999990000', 'Cidade', 'SP'
  from public.categorias where slug = 'teste-cobranca';
insert into public.planos (nome, slug, valor_mensal) values ('Pro Teste', 'pro-teste-cobranca', 49.9);
select set_config('teste.prestador', (select id::text from public.prestadores where slug = 'anuncio-cobranca'), true);
select set_config('teste.plano', (select id::text from public.planos where slug = 'pro-teste-cobranca'), true);

set local role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);

-- 1. patrocínio criado já ativo → nasce aguardando pagamento
insert into public.patrocinios (prestador_id, tipo, data_inicio, data_fim, valor_pago, status, impressoes, aprovado_em)
values (current_setting('teste.prestador')::uuid, 'boost_7d', current_date, current_date + 7, 49, 'ativo', 500, now());
do $$ declare r record; begin
  select status, impressoes, aprovado_em into r from public.patrocinios where prestador_id = current_setting('teste.prestador')::uuid;
  if r.status <> 'pendente_pagamento' or r.impressoes <> 0 or r.aprovado_em is not null then raise exception 'FALHOU 1: %', r; end if;
  raise notice 'ok 1: patrocínio do usuário nasce aguardando pagamento';
end $$;

-- 2. ativar o próprio patrocínio sem pagar → erro
do $$ begin
  begin
    update public.patrocinios set status = 'ativo' where prestador_id = current_setting('teste.prestador')::uuid;
    raise exception 'FALHOU 2: usuário ativou patrocínio sem pagar';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'COBRANCA_STATUS_NAO_PERMITIDO' then raise; end if;
    raise notice 'ok 2: usuário não ativa patrocínio';
  end;
end $$;

-- 3. assinatura inserida já ativa → pendente; transação inserida como paga → pendente
insert into public.assinaturas (user_id, plano_id, status, valor_pago, expira_em)
values ('44444444-4444-4444-4444-444444444444', current_setting('teste.plano')::uuid, 'ativa', 0, now() + interval '1 year');
insert into public.transacoes (user_id, referencia_tipo, referencia_id, descricao, valor, provider, metodo, status, pago_em)
values ('33333333-3333-3333-3333-333333333333', 'assinatura', gen_random_uuid(), 'teste', 49.9, 'stripe', 'pix', 'pago', now());
reset role;
do $$ declare a record; t record; begin
  select user_id, status, expira_em into a from public.assinaturas where plano_id = current_setting('teste.plano')::uuid;
  select status, pago_em into t from public.transacoes where descricao = 'teste' order by created_at desc limit 1;
  if a.status <> 'pendente_pagamento' or a.expira_em is not null or a.user_id <> '33333333-3333-3333-3333-333333333333' then raise exception 'FALHOU 3a: %', a; end if;
  if t.status <> 'pendente' or t.pago_em is not null then raise exception 'FALHOU 3b: %', t; end if;
  raise notice 'ok 3: assinatura e transação do usuário entram pendentes e no nome dele';
end $$;

-- 4. admin SEM MFA (aal1) não é admin para o banco; COM MFA (aal2) é
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', true);
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","aal":"aal1"}', true);
do $$ begin
  if public.is_admin() then raise exception 'FALHOU 4a: admin sem MFA passou como admin'; end if;
  raise notice 'ok 4a: admin sem MFA não é admin para o banco';
end $$;
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","aal":"aal2"}', true);
update public.patrocinios set status = 'ativo', aprovado_em = now() where prestador_id = current_setting('teste.prestador')::uuid;
reset role;
do $$ begin
  if (select status from public.patrocinios where prestador_id = current_setting('teste.prestador')::uuid) <> 'ativo' then
    raise exception 'FALHOU 4b: admin com MFA não aprovou';
  end if;
  raise notice 'ok 4b: admin com MFA aprova patrocínio';
end $$;

-- 5. dono pausa e retoma o patrocínio já aprovado
set local role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","aal":"aal1"}', true);
update public.patrocinios set status = 'pausado' where prestador_id = current_setting('teste.prestador')::uuid;
update public.patrocinios set status = 'ativo' where prestador_id = current_setting('teste.prestador')::uuid;
reset role;
do $$ begin
  if (select status from public.patrocinios where prestador_id = current_setting('teste.prestador')::uuid) <> 'ativo' then
    raise exception 'FALHOU 5';
  end if;
  raise notice 'ok 5: dono pausa e retoma patrocínio pago';
end $$;

rollback;
