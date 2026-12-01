import { NextResponse } from 'next/server';
import { requestIdAtual, tratarErro } from '@/lib/api/erros';
import { createAdminClient } from '@/lib/supabase/admin';

/** Retorna planos ativos publicamente (preços/features são informação pública). */
export async function GET() {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('planos')
    .select('id, nome, slug, descricao, valor_mensal, valor_anual, features, direitos, destaque, dias_teste, gateways_ativos, ordem')
    .eq('ativo', true)
    // o grátis padrão vale sozinho para quem não assina; não é algo que se "compra" no checkout
    .eq('padrao_gratis', false)
    .order('ordem', { ascending: true });

  if (error) return tratarErro(error, await requestIdAtual());
  return NextResponse.json(data, {
    headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' },
  });
}
