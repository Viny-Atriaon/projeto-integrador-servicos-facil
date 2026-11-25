-- Reserva de cupom no checkout de assinatura: confere validade, pacote e limite de uso
-- e soma o uso numa única instrução — dois checkouts ao mesmo tempo não passam do `uso_maximo`.
-- Devolve o cupom reservado ou nada (código inválido, vencido, de outro pacote ou esgotado).
-- Só o servidor chama (chave de serviço).

create or replace function public.reservar_cupom(p_codigo text, p_plano uuid)
returns table (id uuid, tipo_desconto text, valor_desconto numeric)
language sql security definer set search_path = public as $$
  update public.cupons c
     set uso_atual = c.uso_atual + 1
   where upper(c.codigo) = upper(trim(p_codigo))
     and c.ativo
     and (c.valido_ate is null or c.valido_ate > now())
     and (c.uso_maximo is null or c.uso_atual < c.uso_maximo)
     and (c.plano_ids is null or cardinality(c.plano_ids) = 0 or p_plano = any (c.plano_ids))
  returning c.id, c.tipo_desconto, c.valor_desconto;
$$;
revoke all on function public.reservar_cupom(text, uuid) from public, anon, authenticated;

-- Checkout que falhou no gateway devolve o uso reservado.
create or replace function public.liberar_cupom(p_cupom uuid)
returns void language sql security definer set search_path = public as $$
  update public.cupons set uso_atual = greatest(uso_atual - 1, 0) where id = p_cupom;
$$;
revoke all on function public.liberar_cupom(uuid) from public, anon, authenticated;
