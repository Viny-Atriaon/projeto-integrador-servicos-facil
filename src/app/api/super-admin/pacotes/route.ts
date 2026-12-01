import { NextResponse, type NextRequest } from 'next/server';
import { requireSuperAdmin } from '@/lib/super-admin-auth';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { criarPacote, listarPacotes, schemaCriar } from '@/lib/pacotes/servico';

/**
 * GET  /api/super-admin/pacotes — todos os pacotes (qualquer status) com contagem de assinantes.
 * POST /api/super-admin/pacotes — cria pacote. Corpo: schemaCriar (src/lib/pacotes/servico.ts).
 * Exige super_admin com MFA (ADR-009). Erros no envelope padrão (docs/API.md).
 */
export async function GET(req: NextRequest) {
  const negado = await requireSuperAdmin();
  if (negado) return negado;
  try {
    return NextResponse.json({ pacotes: await listarPacotes() });
  } catch (e) {
    return tratarErro(e, requestIdDe(req), { rota: 'GET /api/super-admin/pacotes' });
  }
}

export async function POST(req: NextRequest) {
  const negado = await requireSuperAdmin();
  if (negado) return negado;
  const requestId = requestIdDe(req);
  const parsed = schemaCriar.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return respostaErro('ENTRADA_INVALIDA', parsed.error.errors[0]?.message ?? 'Dados inválidos.', requestId);
  }
  try {
    const criado = await criarPacote(parsed.data);
    return NextResponse.json({ pacote: criado }, { status: 201 });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'POST /api/super-admin/pacotes' });
  }
}
