-- Máquina de estados da assinatura (ADR-005). Fonte única: os webhooks de todos os
-- gateways traduzem o evento para um dos três tipos abaixo e chamam esta função; a rotina diária cuida do
-- tempo (carência vencida, fim de ciclo). Tudo numa transação, com a linha da assinatura travada.
--
--   pagamento_confirmado  qualquer estado vivo → ativa (estende o período)
--   pagamento_falhou      ativa → em_carencia (dias em configuracoes.cobranca.carencia_dias)
--   assinatura_cancelada  ativa com período pago → continua ativa até o fim e não renova;
--                         sem período pago → cancelada
-- Regras: evento repetido (provider + event_id) não faz nada; evento mais antigo que o último aplicado é
-- registrado mas não muda o estado (só para frente); cancelada/expirada não voltam.

create or replace function public.aplicar_evento_assinatura(
  p_assinatura  uuid,
  p_provider    text,
  p_event_id    text,
  p_tipo        text,
  p_ocorrido    timestamptz,
  p_periodo_fim timestamptz default null,
  p_dados       jsonb default '{}'::jsonb
) returns text
language plpgsql security definer set search_path = public as $$
declare
  a          public.assinaturas;
  v_evento   bigint;
  v_novo     text;
  v_carencia int;
  v_ciclo    interval;
begin
  if p_tipo not in ('pagamento_confirmado', 'pagamento_falhou', 'assinatura_cancelada') then
    raise exception 'EVENTO_DESCONHECIDO' using errcode = 'P0001', detail = p_tipo;
  end if;

  insert into public.assinatura_eventos (assinatura_id, provider, event_id, tipo, ocorrido_em, dados)
  values (p_assinatura, p_provider, p_event_id, p_tipo, p_ocorrido, coalesce(p_dados, '{}'::jsonb))
  on conflict (provider, event_id) do nothing
  returning id into v_evento;
  if v_evento is null then
    return 'duplicado';
  end if;

  select * into a from public.assinaturas where id = p_assinatura for update;
  if not found then
    raise exception 'ASSINATURA_NAO_ENCONTRADA' using errcode = 'P0001';
  end if;

  v_novo := a.status;
  v_ciclo := case when a.periodicidade = 'anual' then interval '1 year' else interval '1 month' end;

  if a.status in ('cancelada', 'expirada') then
    null; -- terminal
  elsif a.ultimo_evento_em is not null and p_ocorrido < a.ultimo_evento_em then
    null; -- fora de ordem: fica registrado em assinatura_eventos, sem efeito
  elsif p_tipo = 'pagamento_confirmado' then
    v_novo := 'ativa';
    update public.assinaturas
       set status = 'ativa',
           inicio_em = coalesce(inicio_em, p_ocorrido),
           expira_em = coalesce(p_periodo_fim, greatest(coalesce(expira_em, p_ocorrido), p_ocorrido) + v_ciclo),
           renovacao_em = coalesce(p_periodo_fim, greatest(coalesce(expira_em, p_ocorrido), p_ocorrido) + v_ciclo),
           carencia_ate = null,
           ultimo_evento_em = p_ocorrido
     where id = a.id;
  elsif p_tipo = 'pagamento_falhou' then
    if a.status = 'ativa' then
      select (valor #>> '{}')::int into v_carencia from public.configuracoes where chave = 'cobranca.carencia_dias';
      v_novo := 'em_carencia';
      update public.assinaturas
         set status = 'em_carencia',
             carencia_ate = p_ocorrido + make_interval(days => coalesce(v_carencia, 7)),
             ultimo_evento_em = p_ocorrido
       where id = a.id;
    else
      update public.assinaturas set ultimo_evento_em = p_ocorrido where id = a.id;
    end if;
  elsif p_tipo = 'assinatura_cancelada' then
    if a.status = 'ativa' and a.expira_em is not null and a.expira_em > p_ocorrido then
      -- já pagou o período: mantém até o fim e a rotina expira depois
      update public.assinaturas set cancelar_no_fim_do_ciclo = true, ultimo_evento_em = p_ocorrido where id = a.id;
    else
      v_novo := 'cancelada';
      update public.assinaturas set status = 'cancelada', cancelado_em = p_ocorrido, ultimo_evento_em = p_ocorrido where id = a.id;
    end if;
  end if;

  update public.assinatura_eventos set status_antes = a.status, status_depois = v_novo where id = v_evento;
  return v_novo;
end;
$$;
revoke all on function public.aplicar_evento_assinatura(uuid, text, text, text, timestamptz, timestamptz, jsonb) from public, anon, authenticated;

-- Rotina diária (chamada pelo servidor): o que depende só do relógio.
create or replace function public.rotina_cobranca(p_agora timestamptz default now())
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_suspensas  int;
  v_expiradas  int;
  v_atrasadas  int;
  v_abandonos  int;
begin
  -- carência vencida → suspensa (cai para o grátis; nada é apagado)
  with x as (
    update public.assinaturas set status = 'suspensa', ultimo_evento_em = p_agora
     where status = 'em_carencia' and carencia_ate < p_agora returning id
  ) select count(*) into v_suspensas from x;

  -- cancelou e o período pago acabou → expirada
  with x as (
    update public.assinaturas set status = 'expirada', cancelado_em = coalesce(cancelado_em, p_agora), ultimo_evento_em = p_agora
     where status = 'ativa' and cancelar_no_fim_do_ciclo and expira_em < p_agora returning id
  ) select count(*) into v_expiradas from x;

  -- período acabou há mais de 1 dia e o gateway não avisou pagamento → carência (o aviso pode ter se perdido;
  -- a reconciliação com o gateway corrige se ele tiver cobrado)
  with x as (
    update public.assinaturas
       set status = 'em_carencia',
           carencia_ate = p_agora + make_interval(days => coalesce((select (valor #>> '{}')::int from public.configuracoes where chave = 'cobranca.carencia_dias'), 7)),
           ultimo_evento_em = p_agora
     where status = 'ativa' and not cancelar_no_fim_do_ciclo and expira_em < p_agora - interval '1 day' returning id
  ) select count(*) into v_atrasadas from x;

  -- checkout aberto e nunca pago há mais de 7 dias → expirada
  with x as (
    update public.assinaturas set status = 'expirada', ultimo_evento_em = p_agora
     where status = 'pendente_pagamento' and created_at < p_agora - interval '7 days' returning id
  ) select count(*) into v_abandonos from x;

  return jsonb_build_object('suspensas', v_suspensas, 'expiradas', v_expiradas, 'atrasadas', v_atrasadas, 'abandonadas', v_abandonos);
end;
$$;
revoke all on function public.rotina_cobranca(timestamptz) from public, anon, authenticated;
