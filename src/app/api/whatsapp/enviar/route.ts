import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { conexaoDoPrestador, provedor, registrarSaida } from '@/lib/whatsapp/conexao';
import { telefoneWhatsApp } from '@/lib/whatsapp/mensagens';
import { ErroProvedor } from '@/lib/whatsapp/provedor';
import '@/lib/whatsapp/provedores';

/**
 * POST /api/whatsapp/enviar — manda texto pelo número conectado do prestador (modos 2 e 3).
 * Corpo: { conversa_id } OU { para } + { texto }. O destino de uma conversa vem do banco (da conversa
 * DELE), nunca do corpo — ninguém usa o número de outro prestador.
 */
const schema = z
  .object({
    conversa_id: z.string().uuid().optional(),
    para: z.string().trim().max(25).optional(),
    texto: z.string().trim().min(1, 'Escreva a mensagem').max(4096),
  })
  .strict()
  .refine((d) => !!d.conversa_id !== !!d.para, { message: 'Informe a conversa ou o telefone.' });

export async function POST(req: NextRequest) {
  const requestId = requestIdDe(req);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return respostaErro('ENTRADA_INVALIDA', parsed.error.errors[0]?.message ?? 'Dados inválidos.', requestId);

  try {
    const c = await conexaoDoPrestador(user.id);
    const p = c ? provedor(c.modo) : null;
    if (!c || !p || !c.ativo) return respostaErro('ENTRADA_INVALIDA', 'Conecte e teste seu número de WhatsApp primeiro.', requestId);
    const bloqueio = await bloqueioDePacote(user.id, c.modo === 'oficial' ? 'whatsapp.api_oficial' : 'whatsapp.nao_oficial');
    if (bloqueio) return bloqueio;

    let destino: string | null;
    if (parsed.data.conversa_id) {
      // RLS: só acha conversa do próprio prestador
      const { data: conv, error } = await supabase.from('whatsapp_conversas').select('contato_wa').eq('id', parsed.data.conversa_id).maybeSingle();
      if (error) throw error;
      destino = conv?.contato_wa ?? null;
      if (!destino) return respostaErro('NAO_ENCONTRADO', 'Conversa não encontrada.', requestId);
    } else {
      destino = telefoneWhatsApp(parsed.data.para);
      if (!destino) return respostaErro('ENTRADA_INVALIDA', 'Telefone inválido.', requestId);
    }

    const r = await p.enviarTexto(c.config, destino, parsed.data.texto);
    const conversaId = await registrarSaida(user.id, destino, parsed.data.texto, r.externoId);
    return NextResponse.json({ ok: true, conversa_id: conversaId }, { status: 201 });
  } catch (e) {
    if (e instanceof ErroProvedor) {
      return respostaErro(e.motivo === 'indisponivel' ? 'SERVICO_EXTERNO_INDISPONIVEL' : 'ENTRADA_INVALIDA', e.motivo === 'indisponivel' ? 'O WhatsApp não respondeu. Tente de novo.' : e.message, requestId);
    }
    return tratarErro(e, requestId, { rota: 'POST /api/whatsapp/enviar' });
  }
}
