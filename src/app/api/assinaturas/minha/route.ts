import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { cancelarMinhaAssinatura, minhaAssinatura } from '@/lib/cobranca/assinar';

/**
 * GET    /api/assinaturas/minha — assinatura atual, anteriores, histórico de eventos e direitos de agora.
 * DELETE /api/assinaturas/minha — cancela: para de cobrar no gateway e mantém o pacote até o fim do
 *        período já pago. Sempre a assinatura de quem está logado (posse pela sessão — ADR-003).
 */
async function usuario() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function GET(req: NextRequest) {
  const requestId = requestIdDe(req);
  const user = await usuario();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Faça login para continuar.', requestId);
  try {
    return NextResponse.json(await minhaAssinatura(user.id));
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'GET /api/assinaturas/minha' });
  }
}

export async function DELETE(req: NextRequest) {
  const requestId = requestIdDe(req);
  const user = await usuario();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Faça login para continuar.', requestId);
  try {
    await cancelarMinhaAssinatura(user.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'DELETE /api/assinaturas/minha' });
  }
}
