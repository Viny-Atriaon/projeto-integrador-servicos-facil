-- Mesmo defeito da #04, agora com dinheiro: pela chave pública + sessão, o
-- usuário criava patrocínio já 'ativo' (ou passava o seu para 'ativo'), inseria a própria assinatura
-- 'ativa' e transação com status de paga. Gatilhos BEFORE saneiam o que vem do usuário final; o fluxo
-- legítimo (checkout e webhook) usa a chave de serviço e não é afetado.

-- ── Patrocínios ───────────────────────────────────────────────────────────────────────────
create or replace function public.patrocinios_protege_cobranca()
returns trigger language plpgsql as $$
begin
  if public.eh_privilegiado() then
    return NEW;
  end if;

  if TG_OP = 'INSERT' then
    NEW.status := 'pendente_pagamento';
    NEW.impressoes := 0;
    NEW.cliques := 0;
    NEW.aprovado_por := null;
    NEW.aprovado_em := null;
    NEW.notas_admin := null;
    return NEW;
  end if;

  -- O dono pausa e retoma o que já foi pago/aprovado, ou cancela. Ativar é do pagamento ou do admin.
  if NEW.status is distinct from OLD.status and not (
       (OLD.status = 'ativo'   and NEW.status = 'pausado')
    or (OLD.status = 'pausado' and NEW.status = 'ativo' and OLD.aprovado_em is not null)
    or (NEW.status = 'cancelado' and OLD.status <> 'cancelado')
  ) then
    raise exception 'COBRANCA_STATUS_NAO_PERMITIDO'
      using errcode = 'P0001', detail = OLD.status || ' -> ' || NEW.status;
  end if;

  NEW.prestador_id := OLD.prestador_id;
  NEW.impressoes := OLD.impressoes;
  NEW.cliques := OLD.cliques;
  NEW.aprovado_por := OLD.aprovado_por;
  NEW.aprovado_em := OLD.aprovado_em;
  NEW.notas_admin := OLD.notas_admin;
  NEW.valor_pago := OLD.valor_pago;
  NEW.data_inicio := OLD.data_inicio;
  NEW.data_fim := OLD.data_fim;
  return NEW;
end;
$$;

drop trigger if exists trg_patrocinios_protege_cobranca on public.patrocinios;
create trigger trg_patrocinios_protege_cobranca before insert or update on public.patrocinios
  for each row execute function public.patrocinios_protege_cobranca();

-- ── Assinaturas ───────────────────────────────────────────────────────────────────────────
-- O usuário só registra a intenção; quem ativa é o webhook confirmado.
create or replace function public.assinaturas_protege_cobranca()
returns trigger language plpgsql as $$
begin
  if public.eh_privilegiado() then
    return NEW;
  end if;
  NEW.user_id := auth.uid();
  NEW.status := 'pendente_pagamento';
  NEW.inicio_em := null;
  NEW.expira_em := null;
  NEW.renovacao_em := null;
  NEW.cancelado_em := null;
  return NEW;
end;
$$;

drop trigger if exists trg_assinaturas_protege_cobranca on public.assinaturas;
create trigger trg_assinaturas_protege_cobranca before insert on public.assinaturas
  for each row execute function public.assinaturas_protege_cobranca();

-- ── Transações ────────────────────────────────────────────────────────────────────────────
create or replace function public.transacoes_protege_cobranca()
returns trigger language plpgsql as $$
begin
  if public.eh_privilegiado() then
    return NEW;
  end if;
  NEW.user_id := auth.uid();
  NEW.status := 'pendente';
  NEW.pago_em := null;
  NEW.cancelado_em := null;
  NEW.webhook_payload := null;
  NEW.webhook_recebido_em := null;
  return NEW;
end;
$$;

drop trigger if exists trg_transacoes_protege_cobranca on public.transacoes;
create trigger trg_transacoes_protege_cobranca before insert on public.transacoes
  for each row execute function public.transacoes_protege_cobranca();
