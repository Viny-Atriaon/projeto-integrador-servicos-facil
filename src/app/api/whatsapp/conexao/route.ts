import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { conexaoDoPrestador, removerConexao, salvarConexao } from '@/lib/whatsapp/conexao';
import { ErroDestino, validarUrlExterna } from '@/lib/http/requisicao-externa';
import '@/lib/whatsapp/provedores';

/**
 * GET    /api/whatsapp/conexao — estado da conexão de quem está logado (sem segredo algum, exceto o
 *        verify_token, que é nosso e a pessoa precisa colar na Meta).
 * PUT    /api/whatsapp/conexao — conecta/troca (API oficial). Exige o direito do pacote.
 *        Gravar desliga até "testar" dar certo.
 * DELETE /api/whatsapp/conexao — desconecta (apaga os tokens).
 */
const schemaOficial = z
  .object({
    modo: z.literal('oficial'),
    phone_number_id: z.string().trim().regex(/^[0-9]{5,30}$/, 'Phone Number ID são só números'),
    access_token: z.string().trim().min(20, 'Cole o token permanente da Meta').max(1000),
    app_secret: z.string().trim().regex(/^[0-9a-f]{32}$/i, 'A chave secreta do app tem 32 caracteres (0-9, a-f)'),
  })
  .strict();

const schemaNaoOficial = z
  .object({
    modo: z.literal('nao_oficial'),
    // aceito: o aviso de risco foi mostrado e confirmado na tela
    risco_aceito: z.literal(true, { errorMap: () => ({ message: 'Confirme que entendeu o risco de bloqueio do número.' }) }),
    url: z.string().trim().max(300),
    api_key: z.string().trim().min(8, 'Cole a chave da API do servidor Evolution').max(500),
    instancia: z.string().trim().regex(/^[\w.-]{1,60}$/, 'Nome da instância: letras, números, ponto, hífen ou _'),
  })
  .strict();

const schemaConexao = z.discriminatedUnion('modo', [schemaOficial, schemaNaoOficial]);

async function sessao(req: NextRequest) {
  const requestId = requestIdDe(req);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { requestId, user };
}

export async function GET(req: NextRequest) {
  const { requestId, user } = await sessao(req);
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  try {
    const c = await conexaoDoPrestador(user.id);
    if (!c) return NextResponse.json({ conexao: null });
    const base = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');
    return NextResponse.json({
      conexao: {
        modo: c.modo,
        ativo: c.ativo,
        numero: c.numero,
        ultimoTesteOk: c.ultimoTesteOk,
        ultimoEventoEm: c.ultimoEventoEm,
        phoneNumberId: c.config.phone_number_id ?? null,
        servidor: c.modo === 'nao_oficial' ? (c.config.url ?? null) : null,
        instancia: c.modo === 'nao_oficial' ? (c.config.instancia ?? null) : null,
        webhookUrl: `${base}/api/webhooks/whatsapp/${c.id}`,
        verifyToken: c.config.verify_token,
      },
    });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'GET /api/whatsapp/conexao' });
  }
}

export async function PUT(req: NextRequest) {
  const { requestId, user } = await sessao(req);
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  const parsed = schemaConexao.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return respostaErro('ENTRADA_INVALIDA', parsed.error.errors[0]?.message ?? 'Dados inválidos.', requestId);
  const bloqueio = await bloqueioDePacote(user.id, parsed.data.modo === 'oficial' ? 'whatsapp.api_oficial' : 'whatsapp.nao_oficial');
  if (bloqueio) return bloqueio;
  try {
    if (parsed.data.modo === 'oficial') {
      const { modo, ...config } = parsed.data;
      await salvarConexao(user.id, modo, config);
    } else {
      const { modo, risco_aceito: _aceito, url, ...resto } = parsed.data;
      let base: string;
      try {
        base = validarUrlExterna(url).origin; // SSRF: só https e nunca endereço interno
      } catch (e) {
        return respostaErro('ENTRADA_INVALIDA', e instanceof ErroDestino ? e.message : 'Endereço inválido.', requestId);
      }
      await salvarConexao(user.id, modo, { ...resto, url: base, risco_aceito_em: new Date().toISOString() });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'PUT /api/whatsapp/conexao' });
  }
}

export async function DELETE(req: NextRequest) {
  const { requestId, user } = await sessao(req);
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  try {
    await removerConexao(user.id);
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'DELETE /api/whatsapp/conexao' });
  }
}
