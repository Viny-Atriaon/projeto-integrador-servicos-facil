import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';

/** GET /api/whatsapp/conversas — conversas de quem está logado, as mais recentes primeiro (RLS do dono). */
export async function GET(req: NextRequest) {
  const requestId = requestIdDe(req);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  try {
    const { data, error } = await supabase
      .from('whatsapp_conversas')
      .select('id, contato_wa, contato_nome, ultima_mensagem, ultima_mensagem_em, nao_lidas')
      .eq('prestador_id', user.id)
      .order('ultima_mensagem_em', { ascending: false, nullsFirst: false })
      .limit(100);
    if (error) throw error;
    return NextResponse.json({ conversas: data ?? [] });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'GET /api/whatsapp/conversas' });
  }
}
