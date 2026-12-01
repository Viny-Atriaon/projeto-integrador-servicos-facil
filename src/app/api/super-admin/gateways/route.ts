import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin } from '@/lib/super-admin-auth';
import { requestIdDe, tratarErro } from '@/lib/api/erros';
import { CAMPOS_GATEWAY, urlWebhook } from '@/lib/cobranca/campos';
import { gateway, IDS_GATEWAY } from '@/lib/cobranca/nucleo';
import '@/lib/cobranca/gateways';

/**
 * GET /api/super-admin/gateways — os 5 gateways de cobrança recorrente: campos de conexão, se está
 * conectado/ativo, se o adaptador já existe e a URL do webhook a cadastrar no gateway.
 * As credenciais nunca voltam (ficam cifradas no banco).
 */
export async function GET(req: NextRequest) {
  const negado = await requireSuperAdmin();
  if (negado) return negado;
  try {
    const admin = createAdminClient();
    const { data: linhas, error } = await admin.from('gateway_configs').select('provider, ativo, updated_at');
    if (error) throw error;
    const base = process.env.NEXT_PUBLIC_SITE_URL ?? req.nextUrl.origin;
    const porId = new Map((linhas ?? []).map((l) => [l.provider, l]));
    return NextResponse.json(
      IDS_GATEWAY.map((id) => ({
        provider: id,
        displayName: CAMPOS_GATEWAY[id].nome,
        ajuda: CAMPOS_GATEWAY[id].ajuda,
        fields: CAMPOS_GATEWAY[id].campos,
        disponivel: gateway(id) !== null,
        urlWebhook: urlWebhook(base, id),
        ativo: porId.get(id)?.ativo ?? false,
        configured: porId.has(id),
        updatedAt: porId.get(id)?.updated_at ?? null,
      })),
    );
  } catch (e) {
    return tratarErro(e, requestIdDe(req), { rota: 'GET /api/super-admin/gateways' });
  }
}
