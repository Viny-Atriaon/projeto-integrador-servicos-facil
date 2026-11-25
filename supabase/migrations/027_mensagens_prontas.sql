-- F15 (ADR-007, modo 1) — mensagens prontas do prestador e mensagem do botão de WhatsApp do microsite.
-- Tabela nova nasce com RLS e só o dono lê/escreve  (nada de leitura aberta).

create table if not exists public.mensagens_prontas (
  id uuid primary key default gen_random_uuid(),
  prestador_id uuid not null references public.profiles(id) on delete cascade,
  titulo text not null check (char_length(titulo) between 2 and 60),
  situacao text not null default 'outro'
    check (situacao in ('primeiro_contato', 'orcamento', 'agendamento', 'cobranca', 'pos_venda', 'outro')),
  texto text not null check (char_length(texto) between 5 and 1000),
  ordem integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mensagens_prontas_dono on public.mensagens_prontas (prestador_id, situacao, ordem);

drop trigger if exists trg_mensagens_prontas_updated_at on public.mensagens_prontas;
create trigger trg_mensagens_prontas_updated_at
  before update on public.mensagens_prontas
  for each row execute function public.set_updated_at();

alter table public.mensagens_prontas enable row level security;

drop policy if exists "mensagens_prontas_dono" on public.mensagens_prontas;
create policy "mensagens_prontas_dono" on public.mensagens_prontas
  for all to authenticated
  using (prestador_id = auth.uid())
  with check (prestador_id = auth.uid());

revoke all on public.mensagens_prontas from anon;
grant select, insert, update, delete on public.mensagens_prontas to authenticated;

-- Teto por prestador (abuso/armazenamento): 50 mensagens.
create or replace function public.mensagens_prontas_teto()
returns trigger language plpgsql as $$
begin
  if (select count(*) from public.mensagens_prontas where prestador_id = NEW.prestador_id) >= 50 then
    raise exception 'LIMITE_MENSAGENS_PRONTAS' using errcode = 'P0001', detail = 'mensagens_prontas', hint = '50';
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_mensagens_prontas_teto on public.mensagens_prontas;
create trigger trg_mensagens_prontas_teto
  before insert on public.mensagens_prontas
  for each row execute function public.mensagens_prontas_teto();

-- Texto que o visitante do microsite já leva pronto ao tocar em "WhatsApp".
alter table public.microsites
  add column if not exists mensagem_whatsapp text check (char_length(mensagem_whatsapp) <= 300);

comment on table public.mensagens_prontas is 'Mensagens prontas de WhatsApp do prestador (ADR-007, modo 1)';
