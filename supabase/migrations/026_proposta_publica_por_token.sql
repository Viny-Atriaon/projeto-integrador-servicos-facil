-- orçamentos legíveis por qualquer um.
-- As políticas orcamentos_share_read / itens_share_read liberavam SELECT de TODO orçamento com
-- share_token preenchido — e o token nasce preenchido em todos (default). Com a chave pública dava para
-- listar orçamentos de todos os prestadores (nome, e-mail e telefone dos clientes). Em produção havia 0
-- orçamentos no momento da correção: nada vazou.
--
-- Correção: a leitura pública passa a ser SÓ pelo token exato, por função SECURITY DEFINER que devolve
-- um orçamento por vez (sem listar), e as políticas abertas saem.

drop policy if exists "orcamentos_share_read" on public.orcamentos;
drop policy if exists "itens_share_read" on public.orcamento_itens;

-- Proposta pública pelo token (32 hex). Devolve null se não existir.
create or replace function public.proposta_publica(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', o.id,
    'numero', o.numero,
    'status', o.status,
    'cliente_nome', o.cliente_nome,
    'cliente_email', o.cliente_email,
    'cliente_telefone', o.cliente_telefone,
    'validade_dias', o.validade_dias,
    'observacoes', o.observacoes,
    'condicoes_pagamento', o.condicoes_pagamento,
    'desconto_percent', o.desconto_percent,
    'created_at', o.created_at,
    'visualizado_em', o.visualizado_em,
    'itens', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'descricao', i.descricao, 'unidade', i.unidade,
        'quantidade', i.quantidade, 'preco_unitario', i.preco_unitario, 'ordem', i.ordem
      ) order by i.ordem)
      from public.orcamento_itens i where i.orcamento_id = o.id
    ), '[]'::jsonb),
    'prestador', (
      select jsonb_build_object(
        'nome', p.nome, 'email', p.email, 'telefone', p.telefone, 'cidade', p.cidade, 'estado', p.estado,
        'logo_proposta_url', p.logo_proposta_url, 'empresa_nome', p.empresa_nome,
        'empresa_cnpj', p.empresa_cnpj, 'empresa_endereco', p.empresa_endereco
      )
      from public.profiles p where p.id = o.prestador_id
    )
  )
  from public.orcamentos o
  where p_token ~ '^[0-9a-f]{32}$'
    and o.share_token = p_token
  limit 1;
$$;

-- Primeira abertura pelo cliente: marca visualizado (uma vez). Nada além disso muda.
create or replace function public.marcar_proposta_vista(p_token text)
returns void
language sql
volatile
security definer
set search_path = public
as $$
  update public.orcamentos
     set visualizado_em = now()
   where p_token ~ '^[0-9a-f]{32}$'
     and share_token = p_token
     and visualizado_em is null;
$$;

revoke all on function public.proposta_publica(text) from public;
revoke all on function public.marcar_proposta_vista(text) from public;
grant execute on function public.proposta_publica(text) to anon, authenticated;
grant execute on function public.marcar_proposta_vista(text) to anon, authenticated;
