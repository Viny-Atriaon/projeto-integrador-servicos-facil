import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sanitizeText } from '@/lib/security/sanitize';
import { z } from 'zod';

const cotacaoSchema = z.object({
  job_id: z.string().uuid(),
  prestador_id: z.string().uuid(),
  valor: z.number().positive(),
  prazo_dias: z.number().int().min(1).max(365),
  mensagem: z.string().trim().min(10).max(2000),
});

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = cotacaoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message ?? 'Validação' }, { status: 400 });
  }
  const data = parsed.data;

  // Verifica que o prestador pertence ao usuário autenticado
  const { data: prestador } = await supabase
    .from('prestadores')
    .select('id')
    .eq('id', data.prestador_id)
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .single();

  if (!prestador) {
    return NextResponse.json({ error: 'Prestador não encontrado ou não autorizado' }, { status: 403 });
  }

  const { error } = await supabase.from('cotacoes').insert({
    job_id: data.job_id,
    prestador_id: data.prestador_id,
    valor: data.valor,
    prazo_dias: data.prazo_dias,
    mensagem: sanitizeText(data.mensagem),
  });

  if (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'Você já cotou esse pedido' }, { status: 409 });
    return NextResponse.json({ error: 'Erro' }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
