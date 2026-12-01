import { NextResponse, type NextRequest } from 'next/server';
import { requestIdAtual, tratarErro } from '@/lib/api/erros';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin } from '@/lib/super-admin-auth';

export async function GET(req: NextRequest) {
  const deny = await requireSuperAdmin();
  if (deny) return deny;

  const { searchParams } = req.nextUrl;
  const status = searchParams.get('status');
  const tipo = searchParams.get('tipo');

  const admin = createAdminClient();

  let query = admin
    .from('transacoes')
    .select(`
      id,
      referencia_tipo,
      referencia_id,
      descricao,
      valor,
      provider,
      metodo,
      status,
      assinatura_id,
      created_at,
      pago_em,
      profiles ( nome, email )
    `)
    .order('created_at', { ascending: false })
    .limit(200);

  if (status) query = query.eq('status', status as 'pendente' | 'processando' | 'pago' | 'falhou' | 'cancelado' | 'estornado' | 'expirado');
  if (tipo) query = query.eq('referencia_tipo', tipo);

  const { data, error } = await query;
  if (error) return tratarErro(error, await requestIdAtual());
  return NextResponse.json(data);
}
