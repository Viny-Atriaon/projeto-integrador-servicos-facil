import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { mensagemProntaSchema } from '@/lib/whatsapp/mensagens';
import { sanitizeText } from '@/lib/security/sanitize';

/**
 * GET  /api/mensagens-prontas — mensagens prontas de WhatsApp de quem está logado.
 * POST /api/mensagens-prontas — cria uma. Corpo: mensagemProntaSchema (src/lib/whatsapp/mensagens.ts).
 * Modo 1 do WhatsApp (ADR-007): disponível em qualquer pacote. Posse pela sessão + RLS do dono.
 * Teto de 50 por prestador (gatilho do banco).
 */
export async function GET(req: NextRequest) {
  const requestId = requestIdDe(req);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  try {
    const { data, error } = await supabase
      .from('mensagens_prontas')
      .select('id, titulo, situacao, texto, ordem, updated_at')
      .eq('prestador_id', user.id)
      .order('situacao')
      .order('ordem')
      .order('created_at');
    if (error) throw error;
    return NextResponse.json({ mensagens: data ?? [] });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'GET /api/mensagens-prontas' });
  }
}

export async function POST(req: NextRequest) {
  const requestId = requestIdDe(req);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);

  const parsed = mensagemProntaSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return respostaErro('ENTRADA_INVALIDA', parsed.error.errors[0]?.message ?? 'Dados inválidos.', requestId);

  try {
    const { data, error } = await supabase
      .from('mensagens_prontas')
      .insert({
        prestador_id: user.id,
        titulo: sanitizeText(parsed.data.titulo),
        situacao: parsed.data.situacao,
        texto: sanitizeText(parsed.data.texto),
      })
      .select('id, titulo, situacao, texto, ordem, updated_at')
      .single();
    if (error) {
      if (error.code === 'P0001' && error.message === 'LIMITE_MENSAGENS_PRONTAS') {
        return respostaErro('PLANO_LIMITE_ATINGIDO', 'Você chegou a 50 mensagens prontas. Apague alguma para criar outra.', requestId);
      }
      throw error;
    }
    return NextResponse.json({ mensagem: data }, { status: 201 });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'POST /api/mensagens-prontas' });
  }
}
