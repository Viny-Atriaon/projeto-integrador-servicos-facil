import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { PerfilForm } from './form';

export const dynamic = 'force-dynamic';

export default async function PerfilPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();

  if (!profile) {
    return (
      <div className="rounded-xl bg-white p-8 text-center shadow-sm">
        <p className="text-gray-600">Não foi possível carregar seu perfil. Tente recarregar a página.</p>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-brand-500">Meu Perfil</h1>
      <p className="mt-1 text-sm text-gray-600">Atualize seus dados pessoais.</p>
      <PerfilForm profile={profile} userEmail={user.email ?? ''} />
    </>
  );
}
