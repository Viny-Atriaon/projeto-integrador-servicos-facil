'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { signupSchema } from '@/lib/validations/schemas';
import { mascararTelefone } from '@/lib/utils/mascara';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

export default function CadastroPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    nome: '', email: '', password: '', confirmPassword: '', telefone: '',
    aceitaTermos: false, role: 'cliente' as 'cliente' | 'prestador',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = signupSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message ?? 'Verifique os dados');
      return;
    }

    setLoading(true);

    // Cria conta server-side (já confirmada — sem necessidade de clicar em email)
    const res = await fetch('/api/auth/cadastro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(parsed.data),
    });
    const json = await res.json() as { error?: string };

    if (!res.ok) {
      setError(mensagemDeErro(json, 'Erro ao criar conta'));
      setLoading(false);
      return;
    }

    // Faz login automaticamente com as credenciais recém-criadas
    const supabase = createClient();
    const { error: loginError } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    setLoading(false);
    if (loginError) {
      setError('Conta criada! Mas houve um erro ao entrar. Tente fazer login manualmente.');
      return;
    }

    router.push('/dashboard');
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-brand-500">Criar conta</h1>
      <p className="mt-1 text-sm text-gray-600">Cadastre-se gratuitamente em poucos segundos.</p>

      <form onSubmit={onSubmit} className="mt-6 space-y-3" noValidate>
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-600">Nome completo</label>
          <input
            type="text" required minLength={2} maxLength={120}
            value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })}
            className="input mt-1" placeholder="João da Silva"
          />
        </div>

        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-600">E-mail</label>
          <input
            type="email" required autoComplete="email" maxLength={255}
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="input mt-1" placeholder="seu@email.com"
          />
        </div>

        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-600">Telefone (opcional)</label>
          <input
            type="tel" maxLength={15}
            value={form.telefone} onChange={(e) => setForm({ ...form, telefone: mascararTelefone(e.target.value) })}
            className="input mt-1" placeholder="(67) 99999-9999"
          />
        </div>

        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-600">Senha</label>
          <input
            type="password" required minLength={8} maxLength={128} autoComplete="new-password"
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="input mt-1" placeholder="••••••••"
          />
          <p className="mt-1 text-xs text-gray-500">
            Mínimo 8 caracteres com maiúscula, minúscula, número e símbolo.
          </p>
        </div>

        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-600">Confirme a senha</label>
          <input
            type="password" required maxLength={128} autoComplete="new-password"
            value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
            className="input mt-1" placeholder="••••••••"
          />
        </div>

        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-600">Tipo de conta</label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setForm({ ...form, role: 'cliente' })}
              className={`rounded-lg border-2 p-3 text-sm font-semibold transition ${
                form.role === 'cliente' ? 'border-accent-500 bg-accent-50' : 'border-gray-200'
              }`}
            >
              👤 Quero contratar
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, role: 'prestador' })}
              className={`rounded-lg border-2 p-3 text-sm font-semibold transition ${
                form.role === 'prestador' ? 'border-accent-500 bg-accent-50' : 'border-gray-200'
              }`}
            >
              🛠️ Sou prestador
            </button>
          </div>
        </div>

        <label className="flex items-start gap-2 text-sm text-gray-600">
          <input
            type="checkbox" required
            checked={form.aceitaTermos}
            onChange={(e) => setForm({ ...form, aceitaTermos: e.target.checked })}
            className="mt-0.5"
          />
          <span>
            Li e aceito os <Link href="/termos" className="text-accent-500 underline">Termos de Uso</Link> e a{' '}
            <Link href="/privacidade" className="text-accent-500 underline">Política de Privacidade</Link>.
          </span>
        </label>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <button type="submit" disabled={loading} className="btn-accent w-full py-3">
          {loading ? 'Criando...' : 'Criar minha conta'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-gray-600">
        Já tem conta? <Link href="/login" className="font-semibold text-accent-500 hover:text-accent-600">Entrar</Link>
      </p>
    </>
  );
}
