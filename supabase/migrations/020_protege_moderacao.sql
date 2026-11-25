-- As políticas de RLS deixavam o dono gravar QUALQUER coluna da própria
-- linha, e a chave pública + a sessão do usuário falam direto com o banco (sem passar pela API):
--   prestadores: se aprovar sozinho (status 'ativo'), se dar selo de verificado e destaque pago,
--                inflar visualizações/cliques/rotation_score; criar anúncio já 'ativo'.
--   microsites:  se dar plano 'premium' e domínio verificado.
--   avaliacoes:  publicar avaliação já aprovada, em nome de outra pessoa.
-- Correção no banco, por gatilho: vale para a API, para server action e para chamada direta.
--
-- "Privilegiado" = admin (is_admin) ou conexão que não é de usuário final (service_role do servidor,
-- postgres das migrations). As funções são SECURITY INVOKER de propósito: current_user precisa ser o
-- papel de quem chamou.

create or replace function public.eh_privilegiado()
returns boolean language sql stable as $$
  select current_user not in ('authenticated', 'anon') or coalesce(public.is_admin(), false);
$$;

-- ── Anúncios ──────────────────────────────────────────────────────────────────────────────
-- Transições que o próprio prestador pode fazer; o resto é da moderação.
create or replace function public.prestadores_protege_moderacao()
returns trigger language plpgsql as $$
begin
  if public.eh_privilegiado() then
    return NEW;
  end if;

  if TG_OP = 'INSERT' then
    if NEW.status not in ('rascunho', 'pendente') then NEW.status := 'pendente'; end if;
    NEW.destaque := false;
    NEW.destaque_until := null;
    NEW.verificacao_status := 'nao_solicitada';
    NEW.verificacao_aprovada_em := null;
    NEW.verificacao_notas := null;
    NEW.visualizacoes := 0;
    NEW.cliques_contato := 0;
    NEW.rotation_score := 1.0;
    return NEW;
  end if;

  if NEW.status is distinct from OLD.status and not (
       (OLD.status = 'rascunho' and NEW.status = 'pendente')
    or (OLD.status = 'pendente' and NEW.status = 'rascunho')
    or (OLD.status = 'ativo'    and NEW.status = 'pausado')
    or (OLD.status = 'pausado'  and NEW.status = 'ativo')
  ) then
    raise exception 'MODERACAO_STATUS_NAO_PERMITIDO'
      using errcode = 'P0001', detail = OLD.status || ' -> ' || NEW.status;
  end if;

  -- Campos que só a plataforma escreve: mantém o valor anterior em silêncio (a tela do prestador
  -- manda o formulário inteiro e não deve quebrar por isso).
  NEW.user_id := OLD.user_id;
  NEW.destaque := OLD.destaque;
  NEW.destaque_until := OLD.destaque_until;
  NEW.verificacao_aprovada_em := OLD.verificacao_aprovada_em;
  NEW.verificacao_notas := OLD.verificacao_notas;
  NEW.visualizacoes := OLD.visualizacoes;
  NEW.cliques_contato := OLD.cliques_contato;
  NEW.rotation_score := OLD.rotation_score;
  -- Pedir verificação pode; aprovar a própria, não.
  if NEW.verificacao_status is distinct from OLD.verificacao_status
     and not (OLD.verificacao_status in ('nao_solicitada', 'rejeitada') and NEW.verificacao_status = 'pendente') then
    NEW.verificacao_status := OLD.verificacao_status;
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_prestadores_protege_moderacao on public.prestadores;
create trigger trg_prestadores_protege_moderacao before insert or update on public.prestadores
  for each row execute function public.prestadores_protege_moderacao();

-- ── Microsites ────────────────────────────────────────────────────────────────────────────
create or replace function public.microsites_protege_plano()
returns trigger language plpgsql as $$
begin
  -- Trocou o domínio = perde a verificação, para qualquer um (a verificação era do domínio anterior).
  if TG_OP = 'UPDATE' and NEW.dominio_personalizado is distinct from OLD.dominio_personalizado then
    NEW.dominio_verificado := false;
  end if;

  if public.eh_privilegiado() then
    return NEW;
  end if;

  if TG_OP = 'INSERT' then
    if NEW.plano = 'premium' then NEW.plano := 'basico'; end if;
    NEW.dominio_verificado := false;
  else
    NEW.plano := OLD.plano;
    if NEW.dominio_personalizado is not distinct from OLD.dominio_personalizado then
      NEW.dominio_verificado := OLD.dominio_verificado;
    end if;
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_microsites_protege_plano on public.microsites;
create trigger trg_microsites_protege_plano before insert or update on public.microsites
  for each row execute function public.microsites_protege_plano();

-- ── Avaliações ────────────────────────────────────────────────────────────────────────────
create or replace function public.avaliacoes_protege_moderacao()
returns trigger language plpgsql as $$
begin
  if public.eh_privilegiado() then
    return NEW;
  end if;
  NEW.aprovado := false;
  NEW.avaliador_id := auth.uid();
  NEW.resposta_prestador := null;
  NEW.resposta_em := null;
  return NEW;
end;
$$;

drop trigger if exists trg_avaliacoes_protege_moderacao on public.avaliacoes;
create trigger trg_avaliacoes_protege_moderacao before insert on public.avaliacoes
  for each row execute function public.avaliacoes_protege_moderacao();
