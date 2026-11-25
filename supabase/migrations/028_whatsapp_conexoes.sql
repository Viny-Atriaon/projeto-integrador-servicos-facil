-- F16/F17 (ADR-007, modos 2 e 3) — conexão do número do prestador e conversas do WhatsApp no painel.
--
-- Segurança:
--  * whatsapp_conexoes guarda tokens CIFRADOS (AES-256-GCM, mesma chave dos gateways). Ninguém com a
--    sessão do usuário lê esta tabela: só o servidor (service_role). O painel vê o estado por API.
--  * conversas e mensagens: o dono LÊ as dele; quem escreve é só o servidor (webhook assinado e envio
--    pela API), para nenhuma mensagem "recebida" ser forjada pelo navegador.

create table if not exists public.whatsapp_conexoes (
  id uuid primary key default gen_random_uuid(),
  prestador_id uuid not null unique references public.profiles(id) on delete cascade,
  modo text not null check (modo in ('oficial', 'nao_oficial')),
  ativo boolean not null default false,
  numero_exibicao text check (char_length(numero_exibicao) <= 30),
  config_encrypted text not null check (char_length(config_encrypted) <= 8192),
  ultimo_teste_ok boolean,
  ultimo_teste_em timestamptz,
  ultimo_evento_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.whatsapp_conversas (
  id uuid primary key default gen_random_uuid(),
  prestador_id uuid not null references public.profiles(id) on delete cascade,
  contato_wa text not null check (contato_wa ~ '^[0-9]{8,15}$'),
  contato_nome text check (char_length(contato_nome) <= 120),
  ultima_mensagem text check (char_length(ultima_mensagem) <= 200),
  ultima_mensagem_em timestamptz,
  ultima_entrada_em timestamptz,
  nao_lidas integer not null default 0 check (nao_lidas >= 0),
  created_at timestamptz not null default now(),
  unique (prestador_id, contato_wa)
);

create table if not exists public.whatsapp_mensagens (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references public.whatsapp_conversas(id) on delete cascade,
  prestador_id uuid not null references public.profiles(id) on delete cascade,
  direcao text not null check (direcao in ('entrada', 'saida')),
  externo_id text check (char_length(externo_id) <= 200),
  tipo text not null default 'texto' check (char_length(tipo) <= 30),
  texto text check (char_length(texto) <= 4096),
  status text check (char_length(status) <= 30),
  criada_em timestamptz not null default now(),
  -- o mesmo aviso chegando duas vezes não duplica a mensagem
  unique (prestador_id, externo_id)
);

create index if not exists idx_wa_conversas_dono on public.whatsapp_conversas (prestador_id, ultima_mensagem_em desc nulls last);
create index if not exists idx_wa_mensagens_conversa on public.whatsapp_mensagens (conversa_id, criada_em);

drop trigger if exists trg_whatsapp_conexoes_updated_at on public.whatsapp_conexoes;
create trigger trg_whatsapp_conexoes_updated_at
  before update on public.whatsapp_conexoes
  for each row execute function public.set_updated_at();

alter table public.whatsapp_conexoes enable row level security;
alter table public.whatsapp_conversas enable row level security;
alter table public.whatsapp_mensagens enable row level security;

-- conexões: nenhuma política para usuário = nenhum acesso pela sessão (só service_role)
revoke all on public.whatsapp_conexoes from anon, authenticated;

drop policy if exists "wa_conversas_dono_le" on public.whatsapp_conversas;
create policy "wa_conversas_dono_le" on public.whatsapp_conversas
  for select to authenticated using (prestador_id = auth.uid());
drop policy if exists "wa_mensagens_dono_le" on public.whatsapp_mensagens;
create policy "wa_mensagens_dono_le" on public.whatsapp_mensagens
  for select to authenticated using (prestador_id = auth.uid());

revoke all on public.whatsapp_conversas from anon, authenticated;
revoke all on public.whatsapp_mensagens from anon, authenticated;
grant select on public.whatsapp_conversas to authenticated;
grant select on public.whatsapp_mensagens to authenticated;

comment on table public.whatsapp_conexoes is 'Número de WhatsApp conectado pelo prestador (ADR-007) — tokens cifrados, só o servidor lê';
