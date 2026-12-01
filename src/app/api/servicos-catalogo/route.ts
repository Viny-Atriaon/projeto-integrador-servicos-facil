import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { servicoCatalogoSchema } from '@/lib/validations/orcamentos';
import { sanitizeText } from '@/lib/security/sanitize';
import { logger } from '@/lib/logger';

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const { data, error } = await supabase
    .from('servicos_catalogo')
    .select('*')
    .eq('prestador_id', user.id)
    .order('nome');

  if (error) {
    logger.error('[servicos-catalogo:GET]', { message: error.message, code: error.code });
    return NextResponse.json({ error: 'Erro ao buscar serviços' }, { status: 500 });
  }

  return NextResponse.json({ servicos: data });
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  const bloqueio = await bloqueioDePacote(user.id, 'orcamentos.ativo');
  if (bloqueio) return bloqueio;

  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }

  const parsed = servicoCatalogoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message ?? 'Dados inválidos' }, { status: 422 });
  }

  const d = parsed.data;
  const { data, error } = await supabase
    .from('servicos_catalogo')
    .insert({
      prestador_id: user.id,
      nome:         sanitizeText(d.nome),
      descricao:    d.descricao ? sanitizeText(d.descricao) : null,
      unidade:      d.unidade,
      preco:        d.preco,
      ativo:        d.ativo ?? true,
    })
    .select()
    .single();

  if (error) {
    logger.error('[servicos-catalogo:POST]', { message: error.message, code: error.code });
    return NextResponse.json({ error: 'Erro ao criar serviço' }, { status: 500 });
  }

  return NextResponse.json({ servico: data }, { status: 201 });
}
