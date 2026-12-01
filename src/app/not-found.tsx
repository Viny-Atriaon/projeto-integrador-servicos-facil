import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-4 text-center">
      <p className="text-6xl">🔍</p>
      <h1 className="mt-4 text-3xl font-bold text-brand-500">Página não encontrada</h1>
      <p className="mt-2 text-gray-600">A página que você procura não existe ou foi removida.</p>
      <Link href="/" className="btn-accent mt-6">Voltar ao início</Link>
    </div>
  );
}
