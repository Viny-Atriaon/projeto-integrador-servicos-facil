-- Regressão da migration 030 (financeiro — F19). Só no Postgres descartável.
\set ON_ERROR_STOP 1
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('12121212-0000-0000-0000-000000000012', 'fin-a@teste.invalid', '{"role":"prestador","nome":"Fin A"}'),
  ('34343434-0000-0000-0000-000000000034', 'fin-b@teste.invalid', '{"role":"prestador","nome":"Fin B"}');

set local role authenticated;
select set_config('request.jwt.claim.sub', '12121212-0000-0000-0000-000000000012', true);
select set_config('request.jwt.claims', '{"sub":"12121212-0000-0000-0000-000000000012"}', true);

-- 1. serviço concluído gera "a receber" uma vez só
insert into public.ordens_servico (prestador_id, cliente_nome, titulo, valor) values ('12121212-0000-0000-0000-000000000012', 'Cliente', 'Pintura', 500);
update public.ordens_servico set status = 'concluida' where titulo = 'Pintura';
update public.ordens_servico set status = 'em_andamento' where titulo = 'Pintura';
update public.ordens_servico set status = 'concluida' where titulo = 'Pintura';
do $$ begin
  if (select count(*) from public.lancamentos where tipo = 'receita' and valor = 500 and status = 'pendente') <> 1 then
    raise exception 'FALHOU 1: a receber do serviço não é único';
  end if;
  raise notice 'ok 1: serviço concluído gera um único a receber';
end $$;

-- 2. usuário não apaga lançamento; pago exige data; pago não muda de valor; cancelado não volta
do $$
declare n int;
begin
  begin
    delete from public.lancamentos;
    raise exception 'FALHOU 2: apagou lançamento';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.lancamentos set status = 'pago' where valor = 500;
    raise exception 'FALHOU 2b: pago sem data';
  exception when check_violation then null;
  end;
  update public.lancamentos set status = 'pago', pago_em = current_date, forma = 'pix' where valor = 500;
  begin
    update public.lancamentos set valor = 1 where descricao = 'Pintura';
    raise exception 'FALHOU 2c: mudou valor de pago';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'LANCAMENTO_PAGO_IMUTAVEL' then raise; end if;
  end;
  update public.lancamentos set status = 'cancelado', pago_em = null where descricao = 'Pintura';
  begin
    update public.lancamentos set status = 'pendente' where descricao = 'Pintura';
    raise exception 'FALHOU 2d: cancelado voltou';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'LANCAMENTO_CANCELADO' then raise; end if;
  end;
  raise notice 'ok 2: sem apagar; pago coerente e imutável; cancelado definitivo';
end $$;

-- 3. lançamento ligado a serviço de outro prestador é recusado; outro prestador não vê nada
select set_config('teste.os', (select id::text from public.ordens_servico where titulo = 'Pintura'), true);
select set_config('request.jwt.claim.sub', '34343434-0000-0000-0000-000000000034', true);
select set_config('request.jwt.claims', '{"sub":"34343434-0000-0000-0000-000000000034"}', true);
do $$ begin
  if (select count(*) from public.lancamentos) <> 0 then raise exception 'FALHOU 3: vê lançamento alheio'; end if;
  begin
    insert into public.lancamentos (prestador_id, tipo, descricao, valor, ordem_id)
    values ('34343434-0000-0000-0000-000000000034', 'despesa', 'Roubada', 10, current_setting('teste.os')::uuid);
    raise exception 'FALHOU 3b: lançou em OS alheia';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'ORDEM_DE_OUTRO' then raise; end if;
  end;
  raise notice 'ok 3: outro prestador não vê nem usa serviço alheio';
end $$;

reset role;
set local role anon;
do $$ begin
  begin
    perform count(*) from public.lancamentos;
    raise exception 'FALHOU 4: anon leu';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok 4: visitante sem acesso';
end $$;

rollback;
