import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireSuperAdmin } from '@/lib/super-admin-auth';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { editarPacote, excluirPacote, schemaEditar } from '@/lib/pacotes/servico';

/**
 * PUT    /api/super-admin/pacotes/:id — edita (inclui publicar/ocultar/arquivar pelo campo `status`).
 *        Tirar funcionalidade de quem já assina devolve 409 CONFLITO com `detalhes.reducoes`; reenviar
 *        com `confirmarReducao: true` para salvar mesmo assim.
 * DELETE /api/super-admin/pacotes/:id — exclui se nunca teve assinatura; senão arquiva
 *        (resposta `{ resultado: 'excluido' | 'arquivado' }`). O grátis padrão não sai.
 */
const idSchema = z.string().uuid();

export async function PUT(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const negado = await requireSuperAdmin();
  if (negado) return negado;
  const requestId = requestIdDe(req);
  const id = idSchema.safeParse((await props.params).id);
  if (!id.success) return respostaErro('ENTRADA_INVALIDA', 'Pacote inválido.', requestId);

  const parsed = schemaEditar.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return respostaErro('ENTRADA_INVALIDA', parsed.error.errors[0]?.message ?? 'Dados inválidos.', requestId);
  }
  try {
    await editarPacote(id.data, parsed.data);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'PUT /api/super-admin/pacotes/:id' });
  }
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const negado = await requireSuperAdmin();
  if (negado) return negado;
  const requestId = requestIdDe(req);
  const id = idSchema.safeParse((await props.params).id);
  if (!id.success) return respostaErro('ENTRADA_INVALIDA', 'Pacote inválido.', requestId);
  try {
    return NextResponse.json({ resultado: await excluirPacote(id.data) });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'DELETE /api/super-admin/pacotes/:id' });
  }
}
