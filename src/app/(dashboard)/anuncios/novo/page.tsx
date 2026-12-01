import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { NovoAnuncioForm } from './form';

export default async function NovoAnuncioPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/anuncios/novo');

  const [{ data: categorias }, { data: profile }] = await Promise.all([
    supabase.from('categorias').select('id, slug, nome, emoji').eq('ativo', true).order('ordem'),
    supabase.from('profiles').select('logo_proposta_url').eq('id', user.id).single(),
  ]);

  return (
    <>
      <h1 className="text-2xl font-bold text-brand-500">Novo anúncio</h1>
      <p className="mt-1 text-sm text-gray-600">Preencha os dados do seu serviço. Após salvar, será revisado pela equipe.</p>
      <NovoAnuncioForm categorias={categorias ?? []} logoInicial={profile?.logo_proposta_url} />
    </>
  );
}
