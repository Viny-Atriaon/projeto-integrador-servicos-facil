import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { MockConfirm } from './MockConfirm';

export const dynamic = 'force-dynamic';

export default async function SucessoPage(props: {
  searchParams: Promise<{ tx?: string; mock?: string }>;
}) {
  const searchParams = await props.searchParams;
  const isMock = searchParams.mock === 'true';
  const tx = searchParams.tx;

  return (
    <div className="container max-w-md py-20 text-center">
      <CheckCircle2 className="mx-auto h-20 w-20 text-green-500" />
      <h1 className="mt-6 text-3xl font-extrabold text-gray-900">Pagamento aprovado!</h1>
      <p className="mt-3 text-gray-600">
        {isMock
          ? 'Modo demonstração — pagamento simulado.'
          : 'Seu pagamento foi confirmado e processaremos sua contratação.'}
      </p>

      {/* Confirmação server-side segura (só em modo mock/dev) */}
      {isMock && tx ? (
        <MockConfirm transactionId={tx} />
      ) : (
        <p className="mt-1 text-sm text-gray-500">
          Você receberá uma notificação assim que tudo estiver ativo.
        </p>
      )}

      <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Link href="/dashboard" className="btn-accent">Ir para o painel</Link>
        <Link href="/" className="btn-outline">Voltar ao início</Link>
      </div>
    </div>
  );
}
