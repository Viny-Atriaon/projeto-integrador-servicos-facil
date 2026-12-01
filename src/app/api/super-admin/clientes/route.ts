import { NextResponse } from 'next/server';
import { requestIdAtual, tratarErro } from '@/lib/api/erros';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin } from '@/lib/super-admin-auth';

export async function GET() {
  const deny = await requireSuperAdmin();
  if (deny) return deny;

  const admin = createAdminClient();

  // Busca todos os perfis com sua assinatura ativa (se houver)
  const { data, error } = await admin
    .from('profiles')
    .select(`
      id,
      nome,
      email,
      role,
      created_at,
      assinaturas (
        id,
        status,
        periodicidade,
        valor_pago,
        inicio_em,
        expira_em,
        planos ( nome, slug )
      )
    `)
    .order('created_at', { ascending: false });

  if (error) return tratarErro(error, await requestIdAtual());
  return NextResponse.json(data);
}
