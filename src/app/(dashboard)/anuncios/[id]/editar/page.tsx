import { createClient } from '@/lib/supabase/server';
import { redirect, notFound } from 'next/navigation';
import { EditarAnuncioForm } from './form';

export const dynamic = 'force-dynamic';

export default async function EditarAnuncioPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ data: prestador }, { data: categorias }, { data: fotos }] = await Promise.all([
    supabase.from('prestadores')
      .select('*')
      .eq('id', params.id)
      .eq('user_id', user.id)
      .is('deleted_at', null)
      .single(),
    supabase.from('categorias').select('id, slug, nome, emoji').eq('ativo', true).order('ordem'),
    supabase.from('prestador_fotos').select('id, url, legenda, ordem').eq('prestador_id', params.id).order('ordem'),
  ]);

  if (!prestador) return notFound();

  return (
    <>
      <h1 className="text-2xl font-bold text-brand-500">Editar anúncio</h1>
      <p className="mt-1 text-sm text-gray-600">Atualize os dados do seu serviço.</p>
      <EditarAnuncioForm
        prestador={prestador}
        categorias={categorias ?? []}
        fotos={fotos ?? []}
      />
    </>
  );
}
