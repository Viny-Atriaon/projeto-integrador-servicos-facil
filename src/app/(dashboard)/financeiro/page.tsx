import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getDireitos } from '@/lib/entitlements/direitos';
import { temDireito } from '@/lib/entitlements/catalogo';
import { FinanceiroClient } from './FinanceiroClient';

export const dynamic = 'force-dynamic';

/** Financeiro e indicadores do prestador (F19). */
export default async function FinanceiroPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/financeiro');
  const liberado = temDireito(await getDireitos(user.id), 'orcamentos.ativo');
  const { data: perfil } = await supabase.from('profiles').select('nome, empresa_nome').eq('id', user.id).maybeSingle();

  return (
    <>
      <h1 className="text-2xl font-bold text-brand-500">Financeiro</h1>
      <p className="mt-1 text-sm text-gray-600">Quanto entrou, quanto falta receber, o que venceu e quanto sobrou no mês.</p>
      {liberado ? (
        <FinanceiroClient prestador={perfil?.empresa_nome || perfil?.nome || ''} />
      ) : (
        <p className="mt-6 rounded-xl bg-white p-6 text-sm text-gray-600 shadow-sm">
          O financeiro faz parte dos pacotes com gestão. <Link href="/planos" className="font-semibold text-brand-500">Ver pacotes</Link>
        </p>
      )}
    </>
  );
}
