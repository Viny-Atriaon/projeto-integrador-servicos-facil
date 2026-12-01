import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getDireitos } from '@/lib/entitlements/direitos';
import { temDireito } from '@/lib/entitlements/catalogo';
import { MensagensProntasClient } from './MensagensProntasClient';
import { ConexaoOficial } from './ConexaoOficial';
import { ConexaoNaoOficial } from './ConexaoNaoOficial';

export const dynamic = 'force-dynamic';

/**
 * WhatsApp do prestador (ADR-007). Modo 1 (link + mensagens prontas, F15) para todos; modo 2 (API
 * oficial, F16) conforme o pacote; modo 3 (não oficial) na F17.
 */
export default async function WhatsAppPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/whatsapp');

  const [{ data: mensagens }, { data: perfil }, { data: anuncio }, direitos] = await Promise.all([
    supabase.from('mensagens_prontas').select('id, titulo, situacao, texto, ordem, updated_at').eq('prestador_id', user.id).order('situacao').order('ordem').order('created_at'),
    supabase.from('profiles').select('nome, empresa_nome').eq('id', user.id).maybeSingle(),
    supabase.from('prestadores').select('slug, nome_exibicao').eq('user_id', user.id).is('deleted_at', null).order('created_at').limit(1).maybeSingle(),
    getDireitos(user.id),
  ]);
  const oficialLiberado = temDireito(direitos, 'whatsapp.api_oficial');
  const naoOficialLiberado = temDireito(direitos, 'whatsapp.nao_oficial');

  const base = process.env.NEXT_PUBLIC_SITE_URL ?? '';
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-brand-500">WhatsApp</h1>
          <p className="mt-1 text-sm text-gray-600">Mensagens prontas para responder, mandar orçamento, confirmar horário e cobrar — com um toque.</p>
        </div>
        {(oficialLiberado || naoOficialLiberado) && (
          <Link href="/whatsapp/conversas" className="btn-primary text-sm">Abrir conversas</Link>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border-2 border-green-500 bg-green-50 p-4">
          <p className="text-xs font-bold uppercase text-green-700">Ativo</p>
          <p className="mt-1 font-bold text-gray-900">Link + mensagens prontas</p>
          <p className="mt-1 text-xs text-gray-600">Abre o seu WhatsApp com o texto pronto. Sem conectar número, sem custo.</p>
        </div>
        <div className={`rounded-xl border p-4 ${oficialLiberado ? 'border-gray-200 bg-white' : 'border-gray-200 bg-white opacity-80'}`}>
          <p className="text-xs font-bold uppercase text-gray-500">{oficialLiberado ? 'No seu pacote' : 'Pacotes com WhatsApp'}</p>
          <p className="mt-1 font-bold text-gray-900">API oficial do WhatsApp</p>
          <p className="mt-1 text-xs text-gray-600">Conecte seu número pela Meta e responda as conversas aqui no painel. Sem risco de bloqueio.</p>
        </div>
        <div className={`rounded-xl border border-gray-200 bg-white p-4 ${naoOficialLiberado ? '' : 'opacity-80'}`}>
          <p className="text-xs font-bold uppercase text-gray-500">{naoOficialLiberado ? 'No seu pacote' : 'Pacotes com WhatsApp'}</p>
          <p className="mt-1 font-bold text-gray-900">Conexão por QR code</p>
          <p className="mt-1 text-xs text-gray-600">APIs não oficiais — mais simples, mas com risco de bloqueio do número.</p>
        </div>
      </div>

      <div className="mt-6 space-y-6">
        <ConexaoOficial liberado={oficialLiberado} />
        <ConexaoNaoOficial liberado={naoOficialLiberado} />
      </div>

      <MensagensProntasClient
        iniciais={mensagens ?? []}
        prestador={perfil?.empresa_nome || anuncio?.nome_exibicao || perfil?.nome || ''}
        linkSite={anuncio?.slug && base ? `${base.replace(/\/+$/, '')}/${anuncio.slug}` : ''}
      />
    </>
  );
}
