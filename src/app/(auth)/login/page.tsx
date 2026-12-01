'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { loginSchema } from '@/lib/validations/schemas';
import { destinoSeguro } from '@/lib/utils/destino';

const ERROS_URL: Record<string, string> = {
  'confirmacao-invalida': 'Link de confirmação inválido ou expirado. Tente se cadastrar novamente.',
  'callback': 'Erro ao confirmar o e-mail. Tente novamente.',
};

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  //sem isto, /login?next=https://site-falso levava a pessoa logada para fora daqui
  const nextUrl = destinoSeguro(params.get('next'));
  const erroUrl = params.get('erro');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(erroUrl ? (ERROS_URL[erroUrl] ?? null) : null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message ?? 'Dados inválidos');
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithPassword(parsed.data);

    if (authError) {
      // Não revela se o email existe ou não (defense in depth)
      setError('E-mail ou senha incorretos');
      setLoading(false);
      return;
    }

    router.push(nextUrl);
    router.refresh();
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-brand-500">Entrar</h1>
      <p className="mt-1 text-sm text-gray-600">Acesse sua conta para gerenciar seus anúncios.</p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-600">E-mail</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            maxLength={255}
            className="input mt-1"
            placeholder="seu@email.com"
          />
        </div>
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-600">Senha</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            maxLength={128}
            className="input mt-1"
            placeholder="••••••••"
          />
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <button type="submit" disabled={loading} className="btn-accent w-full py-3">
          {loading ? 'Entrando...' : 'Entrar'}
        </button>
      </form>

      <div className="mt-4 flex items-center justify-between text-sm">
        <Link href="/recuperar-senha" className="text-accent-500 hover:text-accent-600">
          Esqueci minha senha
        </Link>
        <Link href="/cadastro" className="font-semibold text-brand-500 hover:text-brand-600">
          Cadastre-se
        </Link>
      </div>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="py-10 text-center text-sm text-gray-500">Carregando...</div>}>
      <LoginForm />
    </Suspense>
  );
}
