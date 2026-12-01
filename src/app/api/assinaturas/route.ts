import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { iniciarAssinatura, opcoesDePagamento, schemaAssinar } from '@/lib/cobranca/assinar';

/**
 * GET  /api/assinaturas?plano=<id> — formas de pagamento oferecíveis agora para o pacote (público).
 * POST /api/assinaturas            — assina um pacote. Corpo: { plano_id, periodicidade, gateway, forma, cupom? }.
 *      Resposta: { urlPagamento?, emTeste }. Acesso liberado só pelo webhook confirmado (ou no teste grátis).
 */
export async function GET(req: NextRequest) {
  const requestId = requestIdDe(req);
  const id = z.string().uuid().safeParse(req.nextUrl.searchParams.get('plano'));
  if (!id.success) return respostaErro('ENTRADA_INVALIDA', 'Pacote inválido.', requestId);
  try {
    const admin = createAdminClient();
    const { data: plano } = await admin.from('planos').select('gateways_ativos, status').eq('id', id.data).maybeSingle();
    if (!plano || plano.status !== 'publicado') return respostaErro('NAO_ENCONTRADO', 'Pacote indisponível.', requestId);
    return NextResponse.json({ opcoes: await opcoesDePagamento(plano.gateways_ativos ?? []) });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'GET /api/assinaturas' });
  }
}

export async function POST(req: NextRequest) {
  const requestId = requestIdDe(req);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta para assinar.', requestId);

  const parsed = schemaAssinar.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return respostaErro('ENTRADA_INVALIDA', parsed.error.errors[0]?.message ?? 'Dados inválidos.', requestId);

  try {
    const { data: perfil } = await supabase.from('profiles').select('nome').eq('id', user.id).single();
    const r = await iniciarAssinatura({
      userId: user.id,
      email: user.email,
      nome: perfil?.nome ?? user.email,
      urlBase: process.env.NEXT_PUBLIC_SITE_URL ?? req.nextUrl.origin,
      dados: parsed.data,
    });
    return NextResponse.json(r, { status: 201 });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'POST /api/assinaturas' });
  }
}
