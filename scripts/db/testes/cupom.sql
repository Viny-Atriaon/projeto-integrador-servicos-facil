-- Regressão da migration 024 (reserva de cupom). Só no Postgres descartável.
\set ON_ERROR_STOP 1
begin;
insert into public.planos (nome, slug, valor_mensal, status) values ('Pro C', 'pro-cupom', 50, 'publicado'), ('Outro C', 'outro-cupom', 50, 'publicado');
insert into public.cupons (codigo, tipo_desconto, valor_desconto, uso_maximo, plano_ids)
select 'BEMVINDO', 'percentual', 20, 2, array[id] from public.planos where slug = 'pro-cupom';

do $$ declare p uuid := (select id from public.planos where slug = 'pro-cupom'); o uuid := (select id from public.planos where slug = 'outro-cupom'); n int; begin
  if (select count(*) from public.reservar_cupom('bemvindo', p)) <> 1 then raise exception 'FALHOU 1: minúscula/1º uso'; end if;
  if (select count(*) from public.reservar_cupom(' BEMVINDO ', p)) <> 1 then raise exception 'FALHOU 2: 2º uso'; end if;
  if (select count(*) from public.reservar_cupom('BEMVINDO', p)) <> 0 then raise exception 'FALHOU 3: passou do uso máximo'; end if;
  if (select count(*) from public.reservar_cupom('BEMVINDO', o)) <> 0 then raise exception 'FALHOU 4: valeu para outro pacote'; end if;
  perform public.liberar_cupom((select id from public.cupons where codigo = 'BEMVINDO'));
  if (select count(*) from public.reservar_cupom('BEMVINDO', p)) <> 1 then raise exception 'FALHOU 5: liberar não devolveu o uso'; end if;
  raise notice 'ok: cupom respeita uso máximo, pacote, maiúsculas e devolução';
end $$;
rollback;
