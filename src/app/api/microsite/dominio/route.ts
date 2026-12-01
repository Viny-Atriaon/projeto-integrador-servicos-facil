import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { z } from 'zod';

/**
 * POST /api/microsite/dominio — prestador premium define seu domínio próprio.
 *
 * Fluxo:
 *   1. Prestador aponta CNAME do domínio para a plataforma.
 *   2. Salva aqui o domínio (dominio_verificado = false).
 *   3. Admin confere o DNS e marca como verificado em /admin/dominios.
 */
const schema = z.object({
  prestador_id: z.string().uuid(),
  dominio: z
    .string()
    .trim()
    .toLowerCase()
    .max(253)
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, 'Domínio inválido')
    .or(z.literal('')),
});

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const raw = await req.json().catch(() => null);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message ?? 'Validação falhou' },
      { status: 400 }
    );
  }
  const { prestador_id, dominio } = parsed.data;

  // Ownership + microsite premium
  const { data: prest } = await supabase
    .from('prestadores')
    .select('id')
    .eq('id', prestador_id)
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .single();
  if (!prest) {
    return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });
  }

  const { data: ms } = await supabase
    .from('microsites')
    .select('plano')
    .eq('prestador_id', prestador_id)
    .maybeSingle();

  if (!ms) {
    return NextResponse.json(
      { error: 'Configure seu site antes de definir um domínio.' },
      { status: 400 }
    );
  }
  // Antes: coluna microsites.plano === 'premium' (que o dono podia alterar).
  // Agora: o pacote da assinatura decide (ADR-004).
  const bloqueio = await bloqueioDePacote(user.id, 'microsite.dominio_proprio');
  if (bloqueio) return bloqueio;

  const { error } = await supabase
    .from('microsites')
    .update({
      dominio_personalizado: dominio === '' ? null : dominio,
      dominio_verificado: false,
    })
    .eq('prestador_id', prestador_id);

  if (error) {
    // 23505 = unique_violation (domínio já usado por outro prestador)
    const dup = (error as { code?: string }).code === '23505';
    return NextResponse.json(
      { error: dup ? 'Este domínio já está em uso.' : 'Erro ao salvar domínio.' },
      { status: dup ? 409 : 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
