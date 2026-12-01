import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { mensagemProntaSchema } from '@/lib/whatsapp/mensagens';
import { sanitizeText } from '@/lib/security/sanitize';

/**
 * PATCH  /api/mensagens-prontas/:id — edita (só o dono: filtro pela sessão + RLS).
 * DELETE /api/mensagens-prontas/:id — apaga.
 * Id de outro prestador responde 404, igual a inexistente (não revela que existe).
 */
type Ctx = { params: Promise<{ id: string }> };
const schemaEditar = mensagemProntaSchema.partial().strict();

async function contexto(req: NextRequest, ctx: Ctx) {
  const requestId = requestIdDe(req);
  const { id } = await ctx.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { requestId, id, supabase, user };
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { requestId, id, supabase, user } = await contexto(req, ctx);
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  if (!z.string().uuid().safeParse(id).success) return respostaErro('NAO_ENCONTRADO', 'Mensagem não encontrada.', requestId);

  const parsed = schemaEditar.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return respostaErro('ENTRADA_INVALIDA', parsed.error.errors[0]?.message ?? 'Dados inválidos.', requestId);
  const d = parsed.data;
  const mudancas = {
    ...(d.titulo !== undefined ? { titulo: sanitizeText(d.titulo) } : {}),
    ...(d.situacao !== undefined ? { situacao: d.situacao } : {}),
    ...(d.texto !== undefined ? { texto: sanitizeText(d.texto) } : {}),
  };
  if (Object.keys(mudancas).length === 0) return respostaErro('ENTRADA_INVALIDA', 'Nada para mudar.', requestId);

  try {
    const { data, error } = await supabase
      .from('mensagens_prontas')
      .update(mudancas)
      .eq('id', id)
      .eq('prestador_id', user.id)
      .select('id, titulo, situacao, texto, ordem, updated_at')
      .maybeSingle();
    if (error) throw error;
    if (!data) return respostaErro('NAO_ENCONTRADO', 'Mensagem não encontrada.', requestId);
    return NextResponse.json({ mensagem: data });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'PATCH /api/mensagens-prontas/:id' });
  }
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { requestId, id, supabase, user } = await contexto(req, ctx);
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  if (!z.string().uuid().safeParse(id).success) return respostaErro('NAO_ENCONTRADO', 'Mensagem não encontrada.', requestId);
  try {
    const { data, error } = await supabase.from('mensagens_prontas').delete().eq('id', id).eq('prestador_id', user.id).select('id');
    if (error) throw error;
    if (!data?.length) return respostaErro('NAO_ENCONTRADO', 'Mensagem não encontrada.', requestId);
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'DELETE /api/mensagens-prontas/:id' });
  }
}
