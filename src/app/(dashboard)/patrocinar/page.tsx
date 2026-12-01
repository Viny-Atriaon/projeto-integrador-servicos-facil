import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { PlanosClient } from './PlanosClient';

export const dynamic = 'force-dynamic';

export default async function PatrocinarPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/patrocinar');

  const { data: anuncios } = await supabase
    .from('prestadores')
    .select('id, nome_exibicao, categorias(nome)')
    .eq('user_id', user.id)
    .is('deleted_at', null);

  if (!anuncios || anuncios.length === 0) {
    return (
      <>
        <h1 className="text-2xl font-bold text-brand-500">Impulsione seu negócio</h1>
        <div className="mt-6 rounded-xl bg-white p-8 text-center shadow-sm">
          <p className="text-gray-600">Você precisa ter pelo menos um anúncio para patrocinar.</p>
          <a href="/anuncios/novo" className="btn-accent mt-4 inline-flex">Criar anúncio</a>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <Sparkles className="h-7 w-7 text-fuchsia-500" />
        <h1 className="text-2xl font-bold text-brand-500">Impulsione seu negócio</h1>
      </div>
      <p className="mt-1 text-sm text-gray-600">
        Escolha um plano e pague de forma segura. Após confirmação automática do pagamento, o patrocínio é ativado.
      </p>
      <PlanosClient anuncio={anuncios[0]!} />
    </>
  );
}
