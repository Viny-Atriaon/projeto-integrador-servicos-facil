import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requestIdDe, respostaErro, tratarErro } from '@/lib/api/erros';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { conexaoDoPrestador } from '@/lib/whatsapp/conexao';
import { qrEvolution } from '@/lib/whatsapp/evolution';
import { ErroProvedor } from '@/lib/whatsapp/provedor';

/** GET /api/whatsapp/conexao/qr — QR code para parear o número (só modo não oficial). */
export async function GET(req: NextRequest) {
  const requestId = requestIdDe(req);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return respostaErro('NAO_AUTENTICADO', 'Entre na sua conta.', requestId);
  const bloqueio = await bloqueioDePacote(user.id, 'whatsapp.nao_oficial');
  if (bloqueio) return bloqueio;
  try {
    const c = await conexaoDoPrestador(user.id);
    if (!c || c.modo !== 'nao_oficial') return respostaErro('NAO_ENCONTRADO', 'Salve os dados do servidor Evolution primeiro.', requestId);
    const qr = await qrEvolution(c.config);
    return NextResponse.json(qr, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof ErroProvedor) return respostaErro(e.motivo === 'indisponivel' ? 'SERVICO_EXTERNO_INDISPONIVEL' : 'ENTRADA_INVALIDA', e.message, requestId);
    return tratarErro(e, requestId, { rota: 'GET /api/whatsapp/conexao/qr' });
  }
}
