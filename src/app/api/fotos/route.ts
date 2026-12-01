import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { z } from 'zod';
import { requestIdDe, tratarErro } from '@/lib/api/erros';

const schema = z.object({
  prestador_id: z.string().uuid(),
  url: z.string().url().max(500),
  legenda: z.string().trim().max(200).optional(),
  ordem: z.number().int().min(0).max(99).default(0),
});

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Validação' }, { status: 400 });

  // Verificar se o usuário é dono do prestador
  const { data: own } = await supabase
    .from('prestadores')
    .select('id')
    .eq('id', parsed.data.prestador_id)
    .eq('user_id', user.id)
    .single();

  if (!own) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });

  // O limite de fotos é do pacote (`fotos.max_por_anuncio`) e quem garante é o gatilho no banco, à
  // prova de dois envios ao mesmo tempo (ADR-004). Antes era um 10 fixo aqui.
  const { data, error } = await supabase
    .from('prestador_fotos')
    .insert(parsed.data)
    .select()
    .single();

  if (error) return tratarErro(error, requestIdDe(req), { rota: 'POST /api/fotos' });
  return NextResponse.json({ foto: data }, { status: 201 });
}
