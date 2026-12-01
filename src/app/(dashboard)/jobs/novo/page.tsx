import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { JobNovoForm } from './form';

export const dynamic = 'force-dynamic';

export default async function NovoJobPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/jobs/novo');

  const { data: categorias } = await supabase
    .from('categorias')
    .select('id, nome, emoji, slug')
    .eq('ativo', true)
    .order('ordem');

  return (
    <>
      <h1 className="text-2xl font-bold text-brand-500">Postar pedido de serviço</h1>
      <p className="mt-1 text-sm text-gray-600">
        Descreva o que precisa e receba cotações de vários profissionais.
      </p>
      <JobNovoForm categorias={categorias ?? []} />
    </>
  );
}
