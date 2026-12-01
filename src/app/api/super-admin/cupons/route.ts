import { NextResponse, type NextRequest } from 'next/server';
import { requestIdAtual, tratarErro } from '@/lib/api/erros';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin } from '@/lib/super-admin-auth';
import { z } from 'zod';

const schema = z.object({
  codigo: z.string().min(3).max(30).toUpperCase(),
  descricao: z.string().max(200).optional(),
  tipo_desconto: z.enum(['percentual', 'fixo']),
  valor_desconto: z.number().positive(),
  plano_ids: z.array(z.string().uuid()).optional().nullable(),
  uso_maximo: z.number().int().positive().optional().nullable(),
  valido_ate: z.string().datetime().optional().nullable(),
  ativo: z.boolean().default(true),
});

export async function GET() {
  const deny = await requireSuperAdmin();
  if (deny) return deny;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('cupons')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return tratarErro(error, await requestIdAtual());
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const deny = await requireSuperAdmin();
  if (deny) return deny;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0]?.message }, { status: 400 });

  const admin = createAdminClient();
  const { data, error } = await admin.from('cupons').insert(parsed.data).select().single();
  if (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'Código de cupom já existe' }, { status: 409 });
    return tratarErro(error, await requestIdAtual());
  }
  return NextResponse.json(data, { status: 201 });
}
