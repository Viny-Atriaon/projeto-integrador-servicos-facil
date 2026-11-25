-- Pacotes v2 e direitos de acesso (ADR-004) + base da cobrança recorrente (ADR-005).
-- Expand/contract: `planos.ativo` continua existindo e passa a ser derivado de `status`, para o
-- código antigo seguir funcionando até a F6 trocar as leituras. Remoção de `ativo`/`acessos` só
-- numa migration futura, depois que nada mais ler essas colunas.

-- ── Pacotes ───────────────────────────────────────────────────────────────────────────────
alter table public.planos
  add column if not exists status        text not null default 'rascunho',
  add column if not exists direitos      jsonb not null default '{}'::jsonb,
  add column if not exists padrao_gratis boolean not null default false,
  add column if not exists dias_teste    integer not null default 0,
  add column if not exists destaque      boolean not null default false,
  add column if not exists publicado_em  timestamptz,
  add column if not exists arquivado_em  timestamptz;

alter table public.planos drop constraint if exists planos_status_check;
alter table public.planos add constraint planos_status_check
  check (status in ('rascunho', 'publicado', 'oculto', 'arquivado'));
alter table public.planos drop constraint if exists planos_direitos_objeto_check;
alter table public.planos add constraint planos_direitos_objeto_check check (jsonb_typeof(direitos) = 'object');
alter table public.planos drop constraint if exists planos_dias_teste_check;
alter table public.planos add constraint planos_dias_teste_check check (dias_teste between 0 and 90);
-- O pacote grátis padrão é grátis de verdade e sempre visível para quem já está nele.
alter table public.planos drop constraint if exists planos_gratis_sem_valor_check;
alter table public.planos add constraint planos_gratis_sem_valor_check
  check (not padrao_gratis or (valor_mensal = 0 and coalesce(valor_anual, 0) = 0 and status <> 'arquivado'));

create unique index if not exists uq_planos_um_padrao_gratis on public.planos (padrao_gratis) where padrao_gratis;
create index if not exists idx_planos_status_ordem on public.planos (status, ordem);

update public.planos set status = case when ativo then 'publicado' else 'oculto' end where status = 'rascunho' and created_at < now();

create or replace function public.planos_sincroniza_ativo()
returns trigger language plpgsql as $$
begin
  NEW.ativo := NEW.status = 'publicado';
  if NEW.status = 'publicado' and NEW.publicado_em is null then NEW.publicado_em := now(); end if;
  if NEW.status = 'arquivado' and NEW.arquivado_em is null then NEW.arquivado_em := now(); end if;
  return NEW;
end;
$$;
drop trigger if exists trg_planos_sincroniza_ativo on public.planos;
create trigger trg_planos_sincroniza_ativo before insert or update on public.planos
  for each row execute function public.planos_sincroniza_ativo();

-- Quem já assina um pacote oculto continua enxergando o pacote dele.
drop policy if exists planos_select on public.planos;
create policy planos_select on public.planos for select using (
  status = 'publicado'
  or is_admin()
  or exists (select 1 from public.assinaturas a where a.plano_id = planos.id and a.user_id = auth.uid())
);

-- ── Assinaturas ───────────────────────────────────────────────────────────────────────────
alter type payment_provider add value if not exists 'asaas';

alter table public.assinaturas
  add column if not exists gateway_customer_id      text,
  add column if not exists metodo                   text,
  add column if not exists em_teste_ate             timestamptz,
  add column if not exists carencia_ate             timestamptz,
  add column if not exists cancelar_no_fim_do_ciclo boolean not null default false,
  add column if not exists proximo_plano_id         uuid references public.planos(id),
  add column if not exists ultimo_evento_em         timestamptz;

alter table public.assinaturas drop constraint if exists assinaturas_status_check;
alter table public.assinaturas add constraint assinaturas_status_check
  check (status in ('pendente_pagamento', 'ativa', 'em_carencia', 'suspensa', 'cancelada', 'expirada'));
alter table public.assinaturas drop constraint if exists assinaturas_gateway_check;
alter table public.assinaturas add constraint assinaturas_gateway_check
  check (gateway in ('asaas', 'stripe', 'mercadopago', 'paypal', 'pagarme', 'pagbank'));
alter table public.assinaturas drop constraint if exists assinaturas_metodo_check;
alter table public.assinaturas add constraint assinaturas_metodo_check
  check (metodo is null or metodo in ('pix', 'boleto', 'cartao'));

create unique index if not exists uq_assinaturas_externa
  on public.assinaturas (gateway, external_subscription_id) where external_subscription_id is not null;
create index if not exists idx_assinaturas_user_status on public.assinaturas (user_id, status);
create index if not exists idx_assinaturas_carencia on public.assinaturas (carencia_ate) where status = 'em_carencia';

-- Eventos do gateway: append-only, um por (provider, event_id) — webhook repetido não duplica efeito.
create table if not exists public.assinatura_eventos (
  id            bigint generated always as identity primary key,
  assinatura_id uuid references public.assinaturas(id) on delete set null,
  provider      text not null,
  event_id      text not null,
  tipo          text not null,
  status_antes  text,
  status_depois text,
  ocorrido_em   timestamptz,
  recebido_em   timestamptz not null default now(),
  dados         jsonb not null default '{}'::jsonb,
  unique (provider, event_id)
);
create index if not exists idx_assinatura_eventos_assinatura on public.assinatura_eventos (assinatura_id, recebido_em desc);
alter table public.assinatura_eventos enable row level security;
revoke all on table public.assinatura_eventos from anon, authenticated;

-- ── Configuração da plataforma (super admin) ──────────────────────────────────────────────
create table if not exists public.configuracoes (
  chave          text primary key check (chave ~ '^[a-z0-9_.]+$'),
  valor          jsonb not null,
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid references auth.users(id)
);
alter table public.configuracoes enable row level security;
revoke all on table public.configuracoes from anon, authenticated;
insert into public.configuracoes (chave, valor) values ('cobranca.carencia_dias', '7'::jsonb)
  on conflict (chave) do nothing;

-- ── Direitos ──────────────────────────────────────────────────────────────────────────────
-- Fonte única de "o que este prestador pode usar agora". O código chama por RPC; os gatilhos de
-- limite chamam direto. Chave ausente = sem direito (falha fechada).
create or replace function public.direitos_do_usuario(p_user uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(
    (select p.direitos
       from public.assinaturas a
       join public.planos p on p.id = a.plano_id
      where a.user_id = p_user
        and (a.status = 'em_carencia'
             or (a.status = 'ativa' and (a.expira_em is null or a.expira_em > now()
                                         or (a.em_teste_ate is not null and a.em_teste_ate > now()))))
      order by a.inicio_em desc nulls last, a.created_at desc
      limit 1),
    (select p.direitos from public.planos p where p.padrao_gratis limit 1),
    '{}'::jsonb
  );
$$;
revoke all on function public.direitos_do_usuario(uuid) from public, anon, authenticated;

-- Versão para o próprio usuário logado (não deixa consultar o pacote de outra pessoa).
create or replace function public.meus_direitos()
returns jsonb language sql stable security definer set search_path = public as $$
  select public.direitos_do_usuario(auth.uid());
$$;
revoke all on function public.meus_direitos() from public, anon;
grant execute on function public.meus_direitos() to authenticated;

-- Limite de anúncios por pacote, conferido no banco sob trava por usuário: dois
-- cadastros ao mesmo tempo não passam do limite.
create or replace function public.checar_limite_anuncios()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_limite int;
  v_total  int;
begin
  perform pg_advisory_xact_lock(hashtextextended('limite_anuncios:' || NEW.user_id::text, 0));
  v_limite := coalesce((public.direitos_do_usuario(NEW.user_id) ->> 'anuncios.max')::int, 0);
  select count(*) into v_total from public.prestadores where user_id = NEW.user_id and deleted_at is null;
  if v_total >= v_limite then
    raise exception 'PLANO_LIMITE_ATINGIDO' using errcode = 'P0001', detail = 'anuncios.max', hint = v_limite::text;
  end if;
  return NEW;
end;
$$;
drop trigger if exists trg_limite_anuncios on public.prestadores;
create trigger trg_limite_anuncios before insert on public.prestadores
  for each row execute function public.checar_limite_anuncios();

-- Mesmo princípio para as fotos de cada anúncio (o dono da foto é o dono do anúncio).
create or replace function public.checar_limite_fotos()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_dono   uuid;
  v_limite int;
  v_total  int;
begin
  select user_id into v_dono from public.prestadores where id = NEW.prestador_id;
  if v_dono is null then
    return NEW; -- a FK/RLS cuidam de anúncio inexistente
  end if;
  perform pg_advisory_xact_lock(hashtextextended('limite_fotos:' || NEW.prestador_id::text, 0));
  v_limite := coalesce((public.direitos_do_usuario(v_dono) ->> 'fotos.max_por_anuncio')::int, 0);
  select count(*) into v_total from public.prestador_fotos where prestador_id = NEW.prestador_id;
  if v_total >= v_limite then
    raise exception 'PLANO_LIMITE_ATINGIDO' using errcode = 'P0001', detail = 'fotos.max_por_anuncio', hint = v_limite::text;
  end if;
  return NEW;
end;
$$;
drop trigger if exists trg_limite_fotos on public.prestador_fotos;
create trigger trg_limite_fotos before insert on public.prestador_fotos
  for each row execute function public.checar_limite_fotos();

-- ── Pacote grátis padrão (ADR-004: valores iniciais, o Vinicius ajusta no painel) ───────────
insert into public.planos (nome, slug, descricao, valor_mensal, valor_anual, status, padrao_gratis, ordem, features, direitos)
select 'Grátis', 'gratis', 'Para começar: seu anúncio no marketplace e um site simples.', 0, 0, 'publicado', true, 0,
       '["1 anúncio no marketplace", "Site próprio básico", "Orçamentos e clientes"]'::jsonb,
       -- orçamentos e CRM já eram livres para todos antes dos pacotes: continuam no grátis
       '{"anuncios.max": 1, "fotos.max_por_anuncio": 5, "microsite.ativo": true, "orcamentos.ativo": true, "crm.ativo": true}'::jsonb
where not exists (select 1 from public.planos where padrao_gratis);
