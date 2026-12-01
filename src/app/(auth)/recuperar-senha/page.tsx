'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { recuperarSenhaSchema } from '@/lib/validations/schemas';

export default function RecuperarPage() {
  const [email, setEmail] = useState('');
  const [enviado, setEnviado] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = recuperarSenhaSchema.safeParse({ email });
    if (!parsed.success) return;

    setLoading(true);
    try {
      const supabase = createClient();
      await supabase.auth.resetPasswordForEmail(parsed.data.email, {
        redirectTo: `${window.location.origin}/redefinir-senha`,
      });
    } catch {
      // Silenciosamente ignorado — não revelamos se email existe
    }
    // Sempre mostra sucesso (não revela se email existe)
    setEnviado(true);
    setLoading(false);
  }

  if (enviado) {
    return (
      <div className="text-center">
        <div className="text-5xl">📧</div>
        <h1 className="mt-4 text-2xl font-bold text-brand-500">Verifique seu e-mail</h1>
        <p className="mt-2 text-gray-600">
          Se o e-mail estiver cadastrado, você receberá um link para redefinir sua senha.
        </p>
        <Link href="/login" className="btn-outline mt-6 inline-flex">
          Voltar para login
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-brand-500">Recuperar senha</h1>
      <p className="mt-1 text-sm text-gray-600">Digite seu e-mail para receber o link de recuperação.</p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-gray-600">E-mail</label>
          <input
            type="email" required maxLength={255}
            value={email} onChange={(e) => setEmail(e.target.value)}
            className="input mt-1" placeholder="seu@email.com"
          />
        </div>
        <button type="submit" disabled={loading} className="btn-accent w-full py-3">
          {loading ? 'Enviando...' : 'Enviar link'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-gray-600">
        Lembrou? <Link href="/login" className="font-semibold text-accent-500">Voltar para login</Link>
      </p>
    </>
  );
}
