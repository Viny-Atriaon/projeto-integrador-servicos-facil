import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireSuperAdmin } from '@/lib/super-admin-auth';
import { exigirAdminApi } from '@/lib/auth/acesso';
import { createAdminClient } from '@/lib/supabase/admin';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';

/**
 * GET/PUT /api/super-admin/configuracoes — parâmetros da plataforma que o dono do SaaS decide
 * (ADR-005). Só chaves conhecidas, cada uma com o seu formato; o resto é recusado (422).
 *   cobranca.carencia_dias: 0–30 — dias que o pacote continua valendo depois de uma cobrança falhar.
 */
const CONFIGURAVEIS = {
  'cobranca.carencia_dias': z.number().int().min(0).max(30),
} as const;

const schemaPut = z
  .object(Object.fromEntries(Object.entries(CONFIGURAVEIS).map(([k, v]) => [k, v.optional()])) as Record<
    keyof typeof CONFIGURAVEIS,
    z.ZodOptional<z.ZodNumber>
  >)
  .strict();

export async function GET(req: NextRequest) {
  const negado = await requireSuperAdmin();
  if (negado) return negado;
  const admin = createAdminClient();
  const { data, error } = await admin.from('configuracoes').select('chave, valor, atualizado_em').in('chave', Object.keys(CONFIGURAVEIS));
  if (error) return tratarErro(error, requestIdDe(req));
  return NextResponse.json({ configuracoes: Object.fromEntries((data ?? []).map((c) => [c.chave, c.valor])) });
}

export async function PUT(req: NextRequest) {
  const quem = await exigirAdminApi('super_admin');
  if ('resposta' in quem) return quem.resposta;
  const requestId = requestIdDe(req);
  const parsed = schemaPut.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return respostaErro('ENTRADA_INVALIDA', parsed.error.errors[0]?.message ?? 'Valor inválido.', requestId);

  const linhas = Object.entries(parsed.data)
    .filter(([, v]) => v !== undefined)
    .map(([chave, valor]) => ({ chave, valor, atualizado_em: new Date().toISOString(), atualizado_por: quem.userId }));
  if (!linhas.length) return respostaErro('ENTRADA_INVALIDA', 'Nada para salvar.', requestId);

  const admin = createAdminClient();
  const { error } = await admin.from('configuracoes').upsert(linhas, { onConflict: 'chave' });
  if (error) return tratarErro(error, requestId);
  return NextResponse.json({ ok: true });
}
