import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { conexaoDoPrestador, marcarTeste, provedor } from '@/lib/whatsapp/conexao';
import { configurarWebhookEvolution } from '@/lib/whatsapp/evolution';
import '@/lib/whatsapp/provedores';

/** POST /api/whatsapp/conexao/testar — confere as credenciais no provedor; deu certo = conexão ligada. */
export async function POST(req: NextRequest) {
  const requestId = requestIdDe(req);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  try {
    const c = await conexaoDoPrestador(user.id);
    const p = c ? provedor(c.modo) : null;
    if (!c || !p) return respostaErro('NAO_ENCONTRADO', 'Conecte um número primeiro.', requestId);
    const bloqueio = await bloqueioDePacote(user.id, c.modo === 'oficial' ? 'whatsapp.api_oficial' : 'whatsapp.nao_oficial');
    if (bloqueio) return bloqueio;
    if (c.modo === 'nao_oficial') {
      // a Evolution não assina avisos: o segredo vai na URL que configuramos nela
      const base = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');
      try {
        await configurarWebhookEvolution(c.config, `${base}/api/webhooks/whatsapp/${c.id}?t=${c.config.webhook_token}`);
      } catch (e) {
        await marcarTeste(c.id, false);
        return NextResponse.json({ ok: false, numero: null, detalhe: e instanceof Error ? e.message : 'Não foi possível configurar os avisos no servidor Evolution.' });
      }
    }
    const r = await p.testar(c.config);
    await marcarTeste(c.id, r.ok, r.numero);
    return NextResponse.json({ ok: r.ok, numero: r.numero ?? null, detalhe: r.ok ? null : r.detalhe ?? 'Não foi possível conectar.' });
  } catch (e) {
    return tratarErro(e, requestId, { rota: 'POST /api/whatsapp/conexao/testar' });
  }
}
