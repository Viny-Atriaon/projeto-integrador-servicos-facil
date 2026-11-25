-- F13 (ADR-010) — tema do microsite: layout, modo claro/escuro, fonte, cantos e paleta escolhida.
-- As cores continuam em cor_primaria/cor_destaque; o tema diz COMO elas são aplicadas.
-- Validado pela aplicação (Zod, src/lib/microsite/tema.ts); aqui só a forma e um teto de tamanho, para
-- ninguém guardar lixo grande pela API do Supabase direto. Leitura com valor estranho cai no padrão.

alter table public.microsites
  add column if not exists tema jsonb not null default '{}'::jsonb;

alter table public.microsites
  drop constraint if exists microsites_tema_forma;

alter table public.microsites
  add constraint microsites_tema_forma check (jsonb_typeof(tema) = 'object' and length(tema::text) <= 2048);

comment on column public.microsites.tema is 'Tema visual do microsite (layout, modo, fonte, cantos, paleta) — ADR-010';
