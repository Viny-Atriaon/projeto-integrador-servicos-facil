-- Regressão da migration 028 (conexões e conversas de WhatsApp — ADR-007). Só no Postgres descartável.
\set ON_ERROR_STOP 1
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('cccccccc-0000-0000-0000-00000000000c', 'wa-c@teste.invalid', '{"role":"prestador","nome":"Dono C"}'),
  ('dddddddd-0000-0000-0000-00000000000d', 'wa-d@teste.invalid', '{"role":"prestador","nome":"Dono D"}');
insert into public.whatsapp_conexoes (prestador_id, modo, config_encrypted) values ('cccccccc-0000-0000-0000-00000000000c', 'oficial', 'iv:tag:cifrado');
insert into public.whatsapp_conversas (prestador_id, contato_wa, contato_nome) values ('cccccccc-0000-0000-0000-00000000000c', '5567999990000', 'Maria');
insert into public.whatsapp_mensagens (conversa_id, prestador_id, direcao, externo_id, texto)
select id, prestador_id, 'entrada', 'wamid.1', 'Oi' from public.whatsapp_conversas where contato_wa = '5567999990000';

-- 1. o mesmo aviso duas vezes não duplica a mensagem
do $$ begin
  begin
    insert into public.whatsapp_mensagens (conversa_id, prestador_id, direcao, externo_id, texto)
    select id, prestador_id, 'entrada', 'wamid.1', 'Oi' from public.whatsapp_conversas where contato_wa = '5567999990000';
    raise exception 'FALHOU 1: duplicou';
  exception when unique_violation then null;
  end;
  raise notice 'ok 1: aviso repetido não duplica';
end $$;

-- 2. dono lê conversa e mensagem dele, mas não lê a conexão (tokens) nem escreve
set local role authenticated;
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-00000000000c', true);
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-00000000000c"}', true);
do $$ begin
  if (select count(*) from public.whatsapp_conversas) <> 1 then raise exception 'FALHOU 2: dono não vê a conversa'; end if;
  if (select count(*) from public.whatsapp_mensagens) <> 1 then raise exception 'FALHOU 2b: dono não vê a mensagem'; end if;
  begin
    perform count(*) from public.whatsapp_conexoes;
    raise exception 'FALHOU 2c: sessão leu a tabela de tokens';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.whatsapp_mensagens (conversa_id, prestador_id, direcao, texto)
    select id, prestador_id, 'entrada', 'forjada' from public.whatsapp_conversas limit 1;
    raise exception 'FALHOU 2d: sessão forjou mensagem recebida';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok 2: dono só lê; tokens e escrita só pelo servidor';
end $$;

-- 3. outro prestador não vê nada
select set_config('request.jwt.claim.sub', 'dddddddd-0000-0000-0000-00000000000d', true);
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-0000-0000-00000000000d"}', true);
do $$ begin
  if (select count(*) from public.whatsapp_conversas) <> 0 or (select count(*) from public.whatsapp_mensagens) <> 0 then
    raise exception 'FALHOU 3: outro prestador vê conversas alheias';
  end if;
  raise notice 'ok 3: outro prestador não vê conversas alheias';
end $$;

-- 4. visitante sem acesso
reset role;
set local role anon;
do $$ begin
  begin
    perform count(*) from public.whatsapp_conversas;
    raise exception 'FALHOU 4: anon leu';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok 4: visitante sem acesso';
end $$;

rollback;
