'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { destinoSeguro } from '@/lib/utils/destino';

/**
 * Segundo fator (TOTP) para quem tem papel administrativo (ADR-009).
 * Primeira vez: cadastra o app autenticador pelo QR code. Depois: só pede o código de 6 dígitos.
 * Sessão com o código confirmado fica em aal2, que é o que o servidor e o banco exigem.
 */
type Etapa = 'carregando' | 'cadastrar' | 'verificar' | 'erro';

function SegundoFator() {
  const router = useRouter();
  const params = useSearchParams();
  const destino = destinoSeguro(params.get('next'), '/super-admin');

  const [etapa, setEtapa] = useState<Etapa>('carregando');
  const [qr, setQr] = useState<string | null>(null);
  const [segredo, setSegredo] = useState<string | null>(null);
  const [fatorId, setFatorId] = useState<string | null>(null);
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let cancelado = false;
    const supabase = createClient();
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace(`/login?next=${encodeURIComponent('/seguranca/mfa?next=' + destino)}`);
        return;
      }
      const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (nivel?.currentLevel === 'aal2') {
        router.replace(destino);
        return;
      }
      const { data: fatores, error: erroFatores } = await supabase.auth.mfa.listFactors();
      if (erroFatores) throw erroFatores;
      const verificado = fatores.totp.find((f) => f.status === 'verified');
      if (verificado) {
        if (!cancelado) {
          setFatorId(verificado.id);
          setEtapa('verificar');
        }
        return;
      }
      // Cadastro que ficou pela metade não serve: limpa e começa de novo.
      for (const f of fatores.all.filter((x) => x.status === 'unverified')) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'ServiçosFácil' });
      if (error) throw error;
      if (!cancelado) {
        setFatorId(data.id);
        setQr(data.totp.qr_code);
        setSegredo(data.totp.secret);
        setEtapa('cadastrar');
      }
    })().catch(() => {
      if (!cancelado) {
        setErro('Não foi possível iniciar a verificação em duas etapas. Recarregue a página.');
        setEtapa('erro');
      }
    });
    return () => {
      cancelado = true;
    };
  }, [destino, router]);

  async function confirmar(e: React.FormEvent) {
    e.preventDefault();
    if (!fatorId || !/^\d{6}$/.test(codigo)) {
      setErro('Digite os 6 números que aparecem no app.');
      return;
    }
    setEnviando(true);
    setErro(null);
    const supabase = createClient();
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fatorId, code: codigo });
    setEnviando(false);
    if (error) {
      setErro('Código inválido ou expirado. Confira o relógio do celular e tente o código novo.');
      setCodigo('');
      return;
    }
    router.replace(destino);
    router.refresh();
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="card-base p-6">
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-brand-500" aria-hidden />
          <h1 className="text-xl font-bold text-gray-900">Verificação em duas etapas</h1>
        </div>

        {etapa === 'carregando' && <p className="text-sm text-gray-600">Preparando…</p>}

        {etapa === 'erro' && <p className="text-sm text-red-600">{erro}</p>}

        {etapa === 'cadastrar' && (
          <div className="space-y-3 text-sm text-gray-700">
            <p>A área administrativa exige um segundo fator. Abra o Google Authenticator, Microsoft Authenticator ou outro app de código e leia o QR code:</p>
            {qr && (
              // QR vem do Supabase como data URL de SVG
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt="QR code para o app autenticador" className="mx-auto h-48 w-48 rounded-lg border bg-white p-2" />
            )}
            {segredo && (
              <p className="text-xs text-gray-500">
                Sem câmera? Digite este código no app: <code className="select-all break-all font-mono">{segredo}</code>
              </p>
            )}
          </div>
        )}

        {etapa === 'verificar' && <p className="text-sm text-gray-700">Digite o código de 6 números do seu app autenticador.</p>}

        {(etapa === 'cadastrar' || etapa === 'verificar') && (
          <form onSubmit={confirmar} className="mt-4 space-y-3">
            <input
              className="input text-center font-mono text-2xl tracking-[0.5em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
              aria-label="Código de 6 números"
              autoFocus
            />
            {erro && <p className="text-sm text-red-600">{erro}</p>}
            <button type="submit" className="btn-accent w-full" disabled={enviando}>
              {enviando ? 'Conferindo…' : 'Confirmar'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function PaginaSegundoFator() {
  return (
    <Suspense fallback={null}>
      <SegundoFator />
    </Suspense>
  );
}
