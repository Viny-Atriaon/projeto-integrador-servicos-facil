-- Regressão da migration 026 (proposta pública só pelo token). Só no Postgres descartável.
\set ON_ERROR_STOP 1
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('88888888-8888-8888-8888-888888888888', 'orc@teste.invalid', '{"role":"prestador","nome":"Prestador Orc"}'),
  ('99999999-9999-9999-9999-999999999999', 'intruso@teste.invalid', '{"role":"prestador","nome":"Intruso"}');
insert into public.orcamentos (prestador_id, cliente_nome, cliente_email, numero, status, share_token) values
  ('88888888-8888-8888-8888-888888888888', 'Cliente Um', 'um@cliente.invalid', 'ORC-1', 'enviado', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'),
  ('88888888-8888-8888-8888-888888888888', 'Cliente Dois', 'dois@cliente.invalid', 'ORC-2', 'enviado', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');
insert into public.orcamento_itens (orcamento_id, descricao, quantidade, preco_unitario)
select id, 'Serviço de teste', 2, 50 from public.orcamentos where numero = 'ORC-1';

-- 1. visitante (anon) não lista orçamento nem item
set local role anon;
do $$ begin
  if (select count(*) from public.orcamentos) <> 0 then raise exception 'FALHOU 1: anon lista orçamentos'; end if;
  if (select count(*) from public.orcamento_itens) <> 0 then raise exception 'FALHOU 1b: anon lista itens'; end if;
  raise notice 'ok 1: visitante não lista orçamentos nem itens';
end $$;

-- 2. pelo token exato vem UM orçamento com itens; token errado/malformado não vem nada
do $$
declare p jsonb;
begin
  p := public.proposta_publica('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
  if p is null or p->>'numero' <> 'ORC-1' or jsonb_array_length(p->'itens') <> 1 then raise exception 'FALHOU 2: proposta pelo token'; end if;
  if public.proposta_publica('cccccccccccccccccccccccccccccccc') is not null then raise exception 'FALHOU 2b: token inexistente'; end if;
  if public.proposta_publica('%') is not null or public.proposta_publica('') is not null then raise exception 'FALHOU 2c: token malformado'; end if;
  raise notice 'ok 2: só o token exato abre a proposta';
end $$;

-- 3. marcar vista: só pelo token, uma vez; anon não altera mais nada
select public.marcar_proposta_vista('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
reset role;
do $$ begin
  if (select visualizado_em from public.orcamentos where numero = 'ORC-1') is null then raise exception 'FALHOU 3: não marcou'; end if;
  if (select visualizado_em from public.orcamentos where numero = 'ORC-2') is not null then raise exception 'FALHOU 3b: marcou o outro'; end if;
  raise notice 'ok 3: marca visualizado só da proposta do token';
end $$;

-- 4. outro prestador logado também não vê
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
select set_config('request.jwt.claims', '{"sub":"99999999-9999-9999-9999-999999999999"}', true);
do $$ begin
  if (select count(*) from public.orcamentos) <> 0 then raise exception 'FALHOU 4: outro prestador vê orçamentos'; end if;
  raise notice 'ok 4: outro prestador não vê orçamentos alheios';
end $$;

rollback;
