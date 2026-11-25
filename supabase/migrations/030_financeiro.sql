-- F19 — financeiro do prestador: receitas e despesas, pendentes e pagas.
-- Regras (regra de dinheiro): registro financeiro NUNCA é apagado — não existe DELETE para o usuário;
-- desistir = status 'cancelado' (o histórico fica). Só o dono lê e escreve. Serviço concluído com valor
-- gera sozinho um "a receber" (uma vez por serviço).

create table if not exists public.lancamentos (
  id uuid primary key default gen_random_uuid(),
  prestador_id uuid not null references public.profiles(id) on delete cascade,
  tipo text not null check (tipo in ('receita', 'despesa')),
  status text not null default 'pendente' check (status in ('pendente', 'pago', 'cancelado')),
  descricao text not null check (char_length(descricao) between 2 and 160),
  categoria text check (char_length(categoria) <= 40),
  valor numeric(12,2) not null check (valor > 0),
  vencimento date not null default (now() at time zone 'America/Sao_Paulo')::date,
  pago_em date,
  forma text check (forma in ('pix', 'dinheiro', 'cartao', 'boleto', 'transferencia', 'outro')),
  ordem_id uuid references public.ordens_servico(id) on delete set null,
  cliente_id uuid references public.clientes_crm(id) on delete set null,
  cliente_nome text check (char_length(cliente_nome) <= 120),
  observacoes text check (char_length(observacoes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lancamentos_pago_coerente check ((status = 'pago') = (pago_em is not null))
);

create index if not exists idx_lanc_dono_venc on public.lancamentos (prestador_id, vencimento);
create index if not exists idx_lanc_dono_pago on public.lancamentos (prestador_id, pago_em) where pago_em is not null;
-- um "a receber" automático por serviço
create unique index if not exists uq_lanc_receita_da_os on public.lancamentos (ordem_id) where ordem_id is not null and tipo = 'receita';

drop trigger if exists trg_lanc_updated_at on public.lancamentos;
create trigger trg_lanc_updated_at before update on public.lancamentos
  for each row execute function public.set_updated_at();

-- posse: serviço e cliente têm que ser do mesmo prestador
create or replace function public.lancamentos_posse()
returns trigger language plpgsql as $$
begin
  if NEW.ordem_id is not null and not exists (select 1 from public.ordens_servico o where o.id = NEW.ordem_id and o.prestador_id = NEW.prestador_id) then
    raise exception 'ORDEM_DE_OUTRO' using errcode = 'P0001';
  end if;
  if NEW.cliente_id is not null and not exists (select 1 from public.clientes_crm c where c.id = NEW.cliente_id and c.prestador_id = NEW.prestador_id) then
    raise exception 'CLIENTE_DE_OUTRO' using errcode = 'P0001';
  end if;
  -- lançamento cancelado não volta (estorno = lançamento novo)
  if TG_OP = 'UPDATE' and OLD.status = 'cancelado' and NEW.status <> 'cancelado' then
    raise exception 'LANCAMENTO_CANCELADO' using errcode = 'P0001';
  end if;
  -- valor e tipo de lançamento já pago não mudam (corrigir = cancelar e lançar de novo)
  if TG_OP = 'UPDATE' and OLD.status = 'pago' and (NEW.valor <> OLD.valor or NEW.tipo <> OLD.tipo) then
    raise exception 'LANCAMENTO_PAGO_IMUTAVEL' using errcode = 'P0001';
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_lanc_posse on public.lancamentos;
create trigger trg_lanc_posse before insert or update on public.lancamentos
  for each row execute function public.lancamentos_posse();

-- serviço concluído com valor → "a receber" (uma vez; se já houver, nada muda)
create or replace function public.ordens_servico_gera_receita()
returns trigger language plpgsql as $$
begin
  if NEW.status = 'concluida' and (TG_OP = 'INSERT' or OLD.status is distinct from 'concluida') and NEW.valor > 0 then
    insert into public.lancamentos (prestador_id, tipo, descricao, categoria, valor, ordem_id, cliente_id, cliente_nome)
    values (NEW.prestador_id, 'receita', left(NEW.titulo, 160), 'Serviços', NEW.valor, NEW.id, NEW.cliente_id, NEW.cliente_nome)
    on conflict (ordem_id) where ordem_id is not null and tipo = 'receita' do nothing;
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_os_gera_receita on public.ordens_servico;
create trigger trg_os_gera_receita after insert or update on public.ordens_servico
  for each row execute function public.ordens_servico_gera_receita();

alter table public.lancamentos enable row level security;

drop policy if exists "lanc_dono" on public.lancamentos;
create policy "lanc_dono" on public.lancamentos
  for all to authenticated
  using (prestador_id = auth.uid())
  with check (prestador_id = auth.uid());

revoke all on public.lancamentos from anon, authenticated;
-- sem DELETE de propósito
grant select, insert, update on public.lancamentos to authenticated;

comment on table public.lancamentos is 'Financeiro do prestador (F19) — nunca apagado; cancelar mantém o histórico';
