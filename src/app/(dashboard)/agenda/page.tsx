import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getDireitos } from '@/lib/entitlements/direitos';
import { temDireito } from '@/lib/entitlements/catalogo';
import { AgendaClient } from './AgendaClient';

export const dynamic = 'force-dynamic';

/** Agenda e ordens de serviço (F18). */
export default async function AgendaPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/agenda');
  const direitos = await getDireitos(user.id);
  const liberado = temDireito(direitos, 'orcamentos.ativo');

  const [{ data: clientes }, { data: perfil }, { data: anuncio }] = await Promise.all([
    supabase.from('clientes_crm').select('id, nome, telefone, endereco').eq('prestador_id', user.id).order('nome').limit(500),
    supabase.from('profiles').select('nome, empresa_nome').eq('id', user.id).maybeSingle(),
    supabase.from('prestadores').select('slug').eq('user_id', user.id).is('deleted_at', null).order('created_at').limit(1).maybeSingle(),
  ]);
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');
  const linkSite = anuncio?.slug && base ? `${base}/${anuncio.slug}` : '';

  return (
    <>
      <h1 className="text-2xl font-bold text-brand-500">Agenda e serviços</h1>
      <p className="mt-1 text-sm text-gray-600">Seus serviços marcados, o que está em andamento e o que já foi feito. Orçamento fechado vira serviço aqui.</p>
      {liberado ? (
        <AgendaClient clientes={clientes ?? []} prestador={perfil?.empresa_nome || perfil?.nome || ''} linkSite={linkSite} />
      ) : (
        <p className="mt-6 rounded-xl bg-white p-6 text-sm text-gray-600 shadow-sm">
          A agenda faz parte dos pacotes com gestão. <Link href="/planos" className="font-semibold text-brand-500">Ver pacotes</Link>
        </p>
      )}
    </>
  );
}
