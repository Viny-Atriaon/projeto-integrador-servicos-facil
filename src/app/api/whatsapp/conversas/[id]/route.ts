import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';

/**
 * GET /api/whatsapp/conversas/:id — mensagens da conversa (as últimas 200) e zera as não lidas.
 * Leitura pela sessão (RLS: só conversa do dono); o "lido" é gravado pelo servidor depois de confirmar
 * que a conversa é dele.
 */
type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const requestId = requestIdDe(req);
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return respostaErro('NAO_ENCONTRADO', 'Conversa não encontrada.', requestId);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  try {
    const { data: conversa, error } = await supabase
      .from('whatsapp_conversas')
      .select('id, contato_wa, contato_nome, nao_lidas, ultima_entrada_em')
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    if (!conversa) return respostaErro('NAO_ENCONTRADO', 'Conversa não encontrada.', requestId);

    const { data: mensagens, error: e2 } = await supabase
      .from('whatsapp_mensagens')
      .select('id, direcao, texto, tipo, status, criada_em')
      .eq('conversa_id', id)
      .order('criada_em', { ascending: false })
      .limit(200);
    if (e2) throw e2;

    if (conversa.nao_lidas > 0) {
      await createAdminClient().from('whatsapp_conversas').update({ nao_lidas: 0 }).eq('id', id).eq('prestador_id', user.id);
    }
    return NextResponse.json({ conversa, mensagens: (mensagens ?? []).reverse() });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'GET /api/whatsapp/conversas/:id' });
  }
}
