-- F18 — ordens de serviço (OS) e agenda do prestador.
-- Orçamento fechado vira OS (no máximo uma por orçamento); OS tem data/hora, endereço, valor e status.
-- Só o dono lê e escreve (RLS). Datas coerentes e status fechado garantidos no banco.

create table if not exists public.ordens_servico (
  id uuid primary key default gen_random_uuid(),
  prestador_id uuid not null references public.profiles(id) on delete cascade,
  orcamento_id uuid unique references public.orcamentos(id) on delete set null,
  cliente_id uuid references public.clientes_crm(id) on delete set null,
  cliente_nome text not null check (char_length(cliente_nome) between 2 and 120),
  cliente_telefone text check (char_length(cliente_telefone) <= 20),
  titulo text not null check (char_length(titulo) between 2 and 160),
  descricao text check (char_length(descricao) <= 2000),
  endereco text check (char_length(endereco) <= 300),
  status text not null default 'agendada' check (status in ('agendada', 'em_andamento', 'concluida', 'cancelada')),
  inicio_em timestamptz,
  fim_em timestamptz,
  valor numeric(10,2) not null default 0 check (valor >= 0),
  observacoes text check (char_length(observacoes) <= 2000),
  concluida_em timestamptz,
  lembrete_enviado_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ordens_servico_datas check (fim_em is null or inicio_em is null or fim_em >= inicio_em)
);

create index if not exists idx_os_dono_inicio on public.ordens_servico (prestador_id, inicio_em);
create index if not exists idx_os_dono_status on public.ordens_servico (prestador_id, status);

drop trigger if exists trg_os_updated_at on public.ordens_servico;
create trigger trg_os_updated_at before update on public.ordens_servico
  for each row execute function public.set_updated_at();

-- concluir carimba a data; reabrir limpa
create or replace function public.ordens_servico_status()
returns trigger language plpgsql as $$
begin
  if NEW.status = 'concluida' and (TG_OP = 'INSERT' or OLD.status is distinct from 'concluida') then
    NEW.concluida_em := coalesce(NEW.concluida_em, now());
  elsif NEW.status <> 'concluida' then
    NEW.concluida_em := null;
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_os_status on public.ordens_servico;
create trigger trg_os_status before insert or update on public.ordens_servico
  for each row execute function public.ordens_servico_status();

-- OS de orçamento/cliente de OUTRO prestador não entra (o id viria do navegador)
create or replace function public.ordens_servico_posse()
returns trigger language plpgsql as $$
begin
  if NEW.orcamento_id is not null and not exists (select 1 from public.orcamentos o where o.id = NEW.orcamento_id and o.prestador_id = NEW.prestador_id) then
    raise exception 'ORCAMENTO_DE_OUTRO' using errcode = 'P0001';
  end if;
  if NEW.cliente_id is not null and not exists (select 1 from public.clientes_crm c where c.id = NEW.cliente_id and c.prestador_id = NEW.prestador_id) then
    raise exception 'CLIENTE_DE_OUTRO' using errcode = 'P0001';
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_os_posse on public.ordens_servico;
create trigger trg_os_posse before insert or update on public.ordens_servico
  for each row execute function public.ordens_servico_posse();

alter table public.ordens_servico enable row level security;

drop policy if exists "os_dono" on public.ordens_servico;
create policy "os_dono" on public.ordens_servico
  for all to authenticated
  using (prestador_id = auth.uid())
  with check (prestador_id = auth.uid());

revoke all on public.ordens_servico from anon;
grant select, insert, update, delete on public.ordens_servico to authenticated;

comment on table public.ordens_servico is 'Ordens de serviço e agenda do prestador (F18)';
