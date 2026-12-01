import { NextResponse, type NextRequest } from 'next/server';
import { requestIdAtual, tratarErro } from '@/lib/api/erros';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin } from '@/lib/super-admin-auth';
import { z } from 'zod';

const schema = z.object({
  codigo: z.string().min(3).max(30).toUpperCase().optional(),
  descricao: z.string().max(200).optional().nullable(),
  tipo_desconto: z.enum(['percentual', 'fixo']).optional(),
  valor_desconto: z.number().positive().optional(),
  plano_ids: z.array(z.string().uuid()).optional().nullable(),
  uso_maximo: z.number().int().positive().optional().nullable(),
  valido_ate: z.string().datetime().optional().nullable(),
  ativo: z.boolean().optional(),
});

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const deny = await requireSuperAdmin();
  if (deny) return deny;

  const { id } = await params;
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0]?.message }, { status: 400 });

  const admin = createAdminClient();
  const { data, error } = await admin.from('cupons').update(parsed.data).eq('id', id).select().single();
  if (error) return tratarErro(error, await requestIdAtual());
  return NextResponse.json(data);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const deny = await requireSuperAdmin();
  if (deny) return deny;

  const { id } = await params;
  const admin = createAdminClient();
  const { error } = await admin.from('cupons').delete().eq('id', id);
  if (error) return tratarErro(error, await requestIdAtual());
  return new NextResponse(null, { status: 204 });
}
