import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getDireitos } from '@/lib/entitlements/direitos';
import { temDireito } from '@/lib/entitlements/catalogo';
import { CaixaConversas } from './CaixaConversas';

export const dynamic = 'force-dynamic';

/** Conversas do WhatsApp conectado (F16, ADR-007). */
export default async function ConversasWhatsAppPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/whatsapp/conversas');
  const direitos = await getDireitos(user.id);
  const liberado = temDireito(direitos, 'whatsapp.api_oficial') || temDireito(direitos, 'whatsapp.nao_oficial');

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-brand-500">Conversas do WhatsApp</h1>
        <Link href="/whatsapp" className="btn-outline text-sm">Conexão e mensagens prontas</Link>
      </div>
      {liberado ? (
        <CaixaConversas />
      ) : (
        <p className="mt-6 rounded-xl bg-white p-6 text-sm text-gray-600 shadow-sm">
          Conectar o número e responder aqui no painel faz parte dos pacotes com WhatsApp. <Link href="/planos" className="font-semibold text-brand-500">Ver pacotes</Link>
        </p>
      )}
    </>
  );
}
