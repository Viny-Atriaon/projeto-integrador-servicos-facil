-- Regressão da migration 029 (ordens de serviço — F18). Só no Postgres descartável.
\set ON_ERROR_STOP 1
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('eeeeeeee-0000-0000-0000-00000000000e', 'os-e@teste.invalid', '{"role":"prestador","nome":"Dono E"}'),
  ('ffffffff-0000-0000-0000-00000000000f', 'os-f@teste.invalid', '{"role":"prestador","nome":"Dono F"}');
insert into public.orcamentos (id, prestador_id, cliente_nome, numero, status) values
  ('e0000000-0000-0000-0000-00000000000e', 'eeeeeeee-0000-0000-0000-00000000000e', 'Cliente E', 'ORC-E1', 'fechado'),
  ('f0000000-0000-0000-0000-00000000000f', 'ffffffff-0000-0000-0000-00000000000f', 'Cliente F', 'ORC-F1', 'fechado');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'eeeeeeee-0000-0000-0000-00000000000e', true);
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-0000-0000-00000000000e"}', true);

-- 1. dono cria OS do próprio orçamento; segunda OS do mesmo orçamento é recusada
insert into public.ordens_servico (prestador_id, orcamento_id, cliente_nome, titulo, inicio_em, fim_em, valor)
values ('eeeeeeee-0000-0000-0000-00000000000e', 'e0000000-0000-0000-0000-00000000000e', 'Cliente E', 'Instalação', now(), now() + interval '2 hours', 350);
do $$ begin
  begin
    insert into public.ordens_servico (prestador_id, orcamento_id, cliente_nome, titulo) values ('eeeeeeee-0000-0000-0000-00000000000e', 'e0000000-0000-0000-0000-00000000000e', 'Cliente E', 'De novo');
    raise exception 'FALHOU 1: duas OS do mesmo orçamento';
  exception when unique_violation then null;
  end;
  raise notice 'ok 1: uma OS por orçamento';
end $$;

-- 2. orçamento de outro prestador não vira OS minha
do $$ begin
  begin
    insert into public.ordens_servico (prestador_id, orcamento_id, cliente_nome, titulo) values ('eeeeeeee-0000-0000-0000-00000000000e', 'f0000000-0000-0000-0000-00000000000f', 'Cliente F', 'Roubada');
    raise exception 'FALHOU 2: OS de orçamento alheio';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'ORCAMENTO_DE_OUTRO' then raise; end if;
  end;
  raise notice 'ok 2: orçamento de outro prestador recusado';
end $$;

-- 3. concluir carimba a data; reabrir limpa; fim antes do início é recusado
do $$
declare v timestamptz;
begin
  update public.ordens_servico set status = 'concluida' where titulo = 'Instalação';
  select concluida_em into v from public.ordens_servico where titulo = 'Instalação';
  if v is null then raise exception 'FALHOU 3: não carimbou'; end if;
  update public.ordens_servico set status = 'agendada' where titulo = 'Instalação';
  if (select concluida_em from public.ordens_servico where titulo = 'Instalação') is not null then raise exception 'FALHOU 3b: não limpou'; end if;
  begin
    update public.ordens_servico set fim_em = inicio_em - interval '1 hour' where titulo = 'Instalação';
    raise exception 'FALHOU 3c: aceitou fim antes do início';
  exception when check_violation then null;
  end;
  raise notice 'ok 3: datas e conclusão coerentes';
end $$;

-- 4. outro prestador não vê nem mexe; visitante sem acesso
select set_config('request.jwt.claim.sub', 'ffffffff-0000-0000-0000-00000000000f', true);
select set_config('request.jwt.claims', '{"sub":"ffffffff-0000-0000-0000-00000000000f"}', true);
do $$
declare n int;
begin
  if (select count(*) from public.ordens_servico) <> 0 then raise exception 'FALHOU 4: vê OS alheia'; end if;
  update public.ordens_servico set status = 'cancelada';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU 4b: alterou OS alheia'; end if;
  raise notice 'ok 4: outro prestador não vê nem altera';
end $$;
reset role;
set local role anon;
do $$ begin
  begin
    perform count(*) from public.ordens_servico;
    raise exception 'FALHOU 5: anon leu';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok 5: visitante sem acesso';
end $$;

rollback;
