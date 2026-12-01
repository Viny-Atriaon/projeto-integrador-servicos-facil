import { Header } from '@/components/ui/Header';
import { Footer } from '@/components/ui/Footer';
import { createClient } from '@/lib/supabase/server';
import { getRegiaoAtiva } from '@/lib/geo/server';
import { AutoDetectRegiao } from '@/components/ui/AutoDetectRegiao';
import { BarraRegiaoDetectada } from '@/components/ui/BarraRegiaoDetectada';
import { ErrorBoundary } from '@/components/ErrorBoundary';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const [{ data: { user } }, regiao] = await Promise.all([
    supabase.auth.getUser(),
    getRegiaoAtiva(),
  ]);

  let profile = null;
  if (user) {
    const { data } = await supabase
      .from('profiles')
      .select('nome, role')
      .eq('id', user.id)
      .single();
    profile = data;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AutoDetectRegiao />
      <BarraRegiaoDetectada regiao={regiao} />
      <Header user={profile} regiaoNome={regiao.nomeExibicao} />
      <main className="flex-1">
        <ErrorBoundary scope="public">
          {children}
        </ErrorBoundary>
      </main>
      <Footer />
    </div>
  );
}
