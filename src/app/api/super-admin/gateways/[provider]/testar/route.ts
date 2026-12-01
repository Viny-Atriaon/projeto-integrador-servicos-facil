import { NextResponse, type NextRequest } from 'next/server';
import { requireSuperAdmin } from '@/lib/super-admin-auth';
import { requestIdDe, respostaErro } from '@/lib/api/erros';
import { credenciais, gateway } from '@/lib/cobranca/nucleo';
import '@/lib/cobranca/gateways';

/** POST /api/super-admin/gateways/:id/testar — chama o gateway com as credenciais salvas e diz se funcionou. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const negado = await requireSuperAdmin();
  if (negado) return negado;
  const requestId = requestIdDe(req);
  const g = gateway((await ctx.params).provider);
  if (!g) return respostaErro('NAO_ENCONTRADO', 'Este gateway ainda não tem integração pronta.', requestId);
  const c = await credenciais(g.id);
  if (!c) return respostaErro('ENTRADA_INVALIDA', 'Salve as credenciais (e deixe ativo) antes de testar.', requestId);
  const r = await g.testarConexao(c);
  return NextResponse.json({ ok: r.ok, modo: c.modo, detalhe: r.ok ? undefined : r.detalhe });
}
