import Link from 'next/link';
import { XCircle } from 'lucide-react';

export default function CanceladoPage() {
  return (
    <div className="container max-w-md py-20 text-center">
      <XCircle className="mx-auto h-20 w-20 text-red-400" />
      <h1 className="mt-6 text-3xl font-extrabold text-gray-900">Pagamento cancelado</h1>
      <p className="mt-3 text-gray-600">Você cancelou o pagamento. Pode tentar novamente quando quiser.</p>
      <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Link href="/patrocinar" className="btn-accent">Voltar aos planos</Link>
        <Link href="/dashboard" className="btn-outline">Ir para o painel</Link>
      </div>
    </div>
  );
}
