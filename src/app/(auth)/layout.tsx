import Link from 'next/link';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-brand-500 to-brand-700">
      <div className="container py-6">
        <Link href="/" className="text-xl font-bold text-white">
          Serviços<span className="text-accent-400">Fácil</span>
        </Link>
      </div>
      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
