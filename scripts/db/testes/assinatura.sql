-- Regressão da máquina de estados (migration 023). Só no Postgres descartável.
\set ON_ERROR_STOP 1
begin;

insert into auth.users (id, email, raw_user_meta_data)
values ('77777777-7777-7777-7777-777777777777', 'assina@teste.invalid', '{"role":"prestador","nome":"Assinante"}');
insert into public.planos (nome, slug, valor_mensal, status, direitos)
values ('Pro M', 'pro-maquina', 49.9, 'publicado', '{"anuncios.max": 3}');
insert into public.assinaturas (user_id, plano_id, valor_pago, gateway, external_subscription_id)
select '77777777-7777-7777-7777-777777777777', id, 49.9, 'asaas', 'sub_teste_1' from public.planos where slug = 'pro-maquina';
select set_config('t.a', (select id::text from public.assinaturas where external_subscription_id = 'sub_teste_1'), true);

create temp table r (passo text, resultado text);
create or replace function pg_temp.st() returns text language sql as $$ select status from public.assinaturas where id = current_setting('t.a')::uuid $$;
create or replace function pg_temp.ev(p_id text, p_tipo text, p_quando timestamptz) returns text language sql as
  $$ select public.aplicar_evento_assinatura(current_setting('t.a')::uuid, 'asaas', p_id, p_tipo, p_quando) $$;

do $$ declare v text; begin
  -- 1. pagamento confirma: pendente → ativa, direitos do Pro valem
  v := pg_temp.ev('e1', 'pagamento_confirmado', '2026-01-01');
  if v <> 'ativa' or pg_temp.st() <> 'ativa' then raise exception 'FALHOU 1'; end if;
  raise notice 'ok 1: pagamento confirmado ativa a assinatura';

  -- 2. mesmo evento de novo: nada muda
  if pg_temp.ev('e1', 'pagamento_confirmado', '2026-01-01') <> 'duplicado' then raise exception 'FALHOU 2'; end if;
  if (select count(*) from public.assinatura_eventos where assinatura_id = current_setting('t.a')::uuid) <> 1 then raise exception 'FALHOU 2b'; end if;
  raise notice 'ok 2: webhook repetido não duplica efeito';

  -- 3. cobrança falha: ativa → em_carencia com 7 dias
  if pg_temp.ev('e2', 'pagamento_falhou', '2026-02-01') <> 'em_carencia' then raise exception 'FALHOU 3'; end if;
  if (select carencia_ate from public.assinaturas where id = current_setting('t.a')::uuid) <> '2026-02-08'::timestamptz then raise exception 'FALHOU 3b'; end if;
  raise notice 'ok 3: falha de cobrança abre 7 dias de carência';

  -- 4. evento mais antigo chegando depois: registrado, sem efeito
  if pg_temp.ev('e0', 'assinatura_cancelada', '2025-12-31') <> 'em_carencia' then raise exception 'FALHOU 4'; end if;
  raise notice 'ok 4: evento fora de ordem não volta o estado';

  -- 5. paga na carência: volta a ativa e limpa a carência
  if pg_temp.ev('e3', 'pagamento_confirmado', '2026-02-03') <> 'ativa' then raise exception 'FALHOU 5'; end if;
  if (select carencia_ate from public.assinaturas where id = current_setting('t.a')::uuid) is not null then raise exception 'FALHOU 5b'; end if;
  raise notice 'ok 5: pagamento na carência reativa';

  -- 6. cancela com período pago: continua ativa até o fim, sem renovar
  if pg_temp.ev('e4', 'assinatura_cancelada', '2026-02-10') <> 'ativa' then raise exception 'FALHOU 6'; end if;
  if not (select cancelar_no_fim_do_ciclo from public.assinaturas where id = current_setting('t.a')::uuid) then raise exception 'FALHOU 6b'; end if;
  raise notice 'ok 6: cancelamento mantém o período já pago';

  -- 7. rotina depois do fim do período: expirada; e não volta mais
  perform public.rotina_cobranca((select expira_em from public.assinaturas where id = current_setting('t.a')::uuid) + interval '1 hour');
  if pg_temp.st() <> 'expirada' then raise exception 'FALHOU 7: %', pg_temp.st(); end if;
  if pg_temp.ev('e5', 'pagamento_confirmado', '2026-04-01') <> 'expirada' then raise exception 'FALHOU 7b'; end if;
  raise notice 'ok 7: fim do período cancelado expira; expirada não volta';
end $$;

-- 8. carência vencida pela rotina → suspensa (e direitos voltam ao grátis)
insert into public.assinaturas (user_id, plano_id, valor_pago, gateway, external_subscription_id)
select '77777777-7777-7777-7777-777777777777', id, 49.9, 'asaas', 'sub_teste_2' from public.planos where slug = 'pro-maquina';
select set_config('t.a', (select id::text from public.assinaturas where external_subscription_id = 'sub_teste_2'), true);
do $$ begin
  perform pg_temp.ev('f1', 'pagamento_confirmado', now() - interval '20 days');
  perform pg_temp.ev('f2', 'pagamento_falhou', now() - interval '10 days');
  perform public.rotina_cobranca();
  if pg_temp.st() <> 'suspensa' then raise exception 'FALHOU 8: %', pg_temp.st(); end if;
  if (public.direitos_do_usuario('77777777-7777-7777-7777-777777777777') ->> 'anuncios.max')::int <> 1 then raise exception 'FALHOU 8b: suspensa ainda vale'; end if;
  raise notice 'ok 8: carência vencida suspende e o prestador volta ao grátis';

  -- 9. pagamento atrasado chegando depois da suspensão reativa
  if pg_temp.ev('f3', 'pagamento_confirmado', now()) <> 'ativa' then raise exception 'FALHOU 9'; end if;
  raise notice 'ok 9: pagamento depois da suspensão reativa';
end $$;

-- 10. o usuário não chama a máquina nem a rotina
set local role authenticated;
select set_config('request.jwt.claim.sub', '77777777-7777-7777-7777-777777777777', true);
do $$ begin
  begin
    perform public.aplicar_evento_assinatura(current_setting('t.a')::uuid, 'asaas', 'x', 'pagamento_confirmado', now());
    raise exception 'FALHOU 10';
  exception when insufficient_privilege then
    raise notice 'ok 10: só o servidor aplica evento de cobrança';
  end;
end $$;
reset role;

rollback;
