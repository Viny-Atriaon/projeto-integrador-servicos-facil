import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin } from '@/lib/super-admin-auth';
import { encrypt } from '@/lib/payments/encryption';
import { CAMPOS_GATEWAY } from '@/lib/cobranca/campos';
import { IDS_GATEWAY } from '@/lib/cobranca/nucleo';
import type { IdGateway } from '@/lib/cobranca/tipos';

/**
 * PUT    /api/super-admin/gateways/:id — grava as credenciais (cifradas, AES-256-GCM) e liga/desliga.
 * DELETE /api/super-admin/gateways/:id — desconecta (apaga as credenciais).
 * Os campos aceitos vêm de src/lib/cobranca/campos.ts; campo desconhecido = 422.
 */
type Ctx = { params: Promise<{ provider: string }> };

function esquema(id: IdGateway) {
  const forma: Record<string, z.ZodTypeAny> = { ativo: z.boolean().default(true) };
  for (const c of CAMPOS_GATEWAY[id].campos) {
    let s: z.ZodTypeAny = c.opcoes ? z.enum(c.opcoes as [string, ...string[]]) : z.string().trim().min(4).max(500);
    // opcional em branco = ausente (a tela manda "" quando não preenchido)
    if (c.opcional) s = z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), s.optional());
    forma[c.key] = s;
  }
  return z.object(forma).strict();
}

async function idValido(ctx: Ctx) {
  const { provider } = await ctx.params;
  return (IDS_GATEWAY as string[]).includes(provider) ? (provider as IdGateway) : null;
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  const negado = await requireSuperAdmin();
  if (negado) return negado;
  const requestId = requestIdDe(req);
  const id = await idValido(ctx);
  if (!id) return respostaErro('NAO_ENCONTRADO', 'Gateway desconhecido.', requestId);

  const parsed = esquema(id).safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const campo = parsed.error.errors[0]?.path.join('.');
    const nome = CAMPOS_GATEWAY[id].campos.find((c) => c.key === campo)?.label ?? campo;
    return respostaErro('ENTRADA_INVALIDA', `Confira o campo "${nome}".`, requestId);
  }
  const { ativo, ...segredos } = parsed.data as { ativo: boolean } & Record<string, string>;

  try {
    const admin = createAdminClient();
    const { error } = await admin.from('gateway_configs').upsert(
      { provider: id, ativo, config_encrypted: { encrypted: encrypt(segredos) }, updated_at: new Date().toISOString() },
      { onConflict: 'provider' },
    );
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'PUT gateways', gateway: id });
  }
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const negado = await requireSuperAdmin();
  if (negado) return negado;
  const requestId = requestIdDe(req);
  const id = await idValido(ctx);
  if (!id) return respostaErro('NAO_ENCONTRADO', 'Gateway desconhecido.', requestId);
  try {
    const admin = createAdminClient();
    const { error } = await admin.from('gateway_configs').delete().eq('provider', id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'DELETE gateways', gateway: id });
  }
}
