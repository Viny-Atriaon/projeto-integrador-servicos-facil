import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { clienteCRMSchema } from '@/lib/validations/orcamentos';
import { sanitizeText } from '@/lib/security/sanitize';
import { logger } from '@/lib/logger';

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const { data, error } = await supabase
    .from('clientes_crm')
    .select('*')
    .eq('prestador_id', user.id)
    .order('nome');

  if (error) {
    logger.error('[clientes:GET]', { message: error.message, code: error.code });
    return NextResponse.json({ error: 'Erro ao buscar clientes' }, { status: 500 });
  }

  return NextResponse.json({ clientes: data });
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  const bloqueio = await bloqueioDePacote(user.id, 'crm.ativo');
  if (bloqueio) return bloqueio;

  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }

  const parsed = clienteCRMSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message ?? 'Dados inválidos' }, { status: 422 });
  }

  const d = parsed.data;
  const { data, error } = await supabase
    .from('clientes_crm')
    .insert({
      prestador_id: user.id,
      nome:         sanitizeText(d.nome),
      email:        d.email,
      telefone:     d.telefone,
      cpf_cnpj:     d.cpf_cnpj,
      endereco:     d.endereco ? sanitizeText(d.endereco) : null,
      cidade:       d.cidade   ? sanitizeText(d.cidade)   : null,
      estado:       d.estado   ?? null,
      observacoes:  d.observacoes ? sanitizeText(d.observacoes) : null,
    })
    .select()
    .single();

  if (error) {
    logger.error('[clientes:POST]', { message: error.message, code: error.code });
    return NextResponse.json({ error: 'Erro ao criar cliente' }, { status: 500 });
  }

  return NextResponse.json({ cliente: data }, { status: 201 });
}
