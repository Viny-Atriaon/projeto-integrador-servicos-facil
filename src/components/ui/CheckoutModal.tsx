'use client';

import { useState, useRef, useEffect } from 'react';
import { X, CreditCard, Smartphone, FileText, Loader2 } from 'lucide-react';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

const PROVIDERS = [
  { id: 'mercadopago', nome: 'Mercado Pago', emoji: '🟦', desc: 'PIX, Cartão, Boleto' },
  { id: 'pagarme', nome: 'Pagar.me', emoji: '💚', desc: 'PIX, Cartão, Boleto' },
  { id: 'pagbank', nome: 'PagBank', emoji: '🔵', desc: 'PIX 0,40%, Cartão' },
  { id: 'stripe', nome: 'Stripe', emoji: '💜', desc: 'PIX, Cartão internacional' },
] as const;

const FORMAS_PAGAMENTO = [
  { id: 'pix', nome: 'PIX', icon: Smartphone, desc: 'Aprovação imediata' },
  { id: 'cartao_credito', nome: 'Cartão', icon: CreditCard, desc: 'Crédito ou débito' },
  { id: 'boleto', nome: 'Boleto', icon: FileText, desc: 'Vence em 3 dias' },
] as const;

interface Props {
  open: boolean;
  onClose: () => void;
  plano: {
    id: string;
    nome: string;
    preco: number;
    dias: number;
    referencia_tipo: 'patrocinio' | 'boost' | 'plano_mensal';
    /** id do prestador que será impulsionado */
    referencia_id: string;
  };
}

export function CheckoutModal({ open, onClose, plano }: Props) {
  const [provider, setProvider] = useState<typeof PROVIDERS[number]['id']>('mercadopago');
  const [metodo, setMetodo] = useState<typeof FORMAS_PAGAMENTO[number]['id']>('pix');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ url?: string; pixCode?: string; pixQr?: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => { abortRef.current?.abort(); }, []);

  if (!open) return null;

  async function pagar() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referencia_tipo: plano.referencia_tipo,
          prestador_id: plano.referencia_id,
          plano_id: plano.id,
          dias: plano.dias,
          valor: plano.preco,
          descricao: `${plano.nome} — ServiçosFácil`,
          provider,
          metodo,
        }),
        signal: ctrl.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(mensagemDeErro(data, 'Erro'));
        return;
      }
      setResultado({
        url: data.paymentUrl,
        pixCode: data.pixCode,
        pixQr: data.pixQrCodeBase64,
      });
      // Se tem URL de checkout, redireciona
      if (data.paymentUrl && metodo !== 'pix') {
        window.location.href = data.paymentUrl;
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError('Erro de conexão. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 p-5">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Pagamento</h2>
            <p className="text-xs text-gray-500">{plano.nome} — R$ {plano.preco.toFixed(2)}</p>
          </div>
          <button onClick={onClose} className="rounded-full p-1 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {resultado ? (
          <div className="p-5">
            {resultado.pixCode ? (
              <>
                <p className="text-sm font-bold text-gray-900">Escaneie o QR Code ou copie:</p>
                {resultado.pixQr && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={resultado.pixQr.startsWith('http') ? resultado.pixQr : `data:image/png;base64,${resultado.pixQr}`} alt="QR PIX" className="mx-auto my-4 h-48 w-48 rounded-lg border" />
                )}
                <div className="rounded-lg bg-gray-50 p-3">
                  <p className="break-all font-mono text-[10px] text-gray-700">{resultado.pixCode}</p>
                  <button
                    onClick={() => navigator.clipboard.writeText(resultado.pixCode!)}
                    className="mt-2 w-full rounded bg-accent-500 py-1.5 text-xs font-bold text-white"
                  >
                    Copiar código PIX
                  </button>
                </div>
                <p className="mt-3 text-center text-xs text-gray-500">Aguardando pagamento...</p>
              </>
            ) : (
              <p className="text-sm">Redirecionando para o pagamento...</p>
            )}
          </div>
        ) : (
          <div className="space-y-5 p-5">
            {/* Provider */}
            <div>
              <p className="mb-2 text-xs font-bold uppercase text-gray-600">Provedor de pagamento</p>
              <div className="grid grid-cols-2 gap-2">
                {PROVIDERS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setProvider(p.id)}
                    className={`rounded-lg border-2 p-3 text-left text-sm transition ${
                      provider === p.id ? 'border-accent-500 bg-accent-50' : 'border-gray-200 hover:border-accent-400'
                    }`}
                  >
                    <span className="text-lg">{p.emoji}</span>
                    <p className="font-bold text-gray-900">{p.nome}</p>
                    <p className="text-[10px] text-gray-500">{p.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Método */}
            <div>
              <p className="mb-2 text-xs font-bold uppercase text-gray-600">Método</p>
              <div className="grid grid-cols-3 gap-2">
                {FORMAS_PAGAMENTO.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMetodo(m.id)}
                    className={`flex flex-col items-center gap-1 rounded-lg border-2 p-3 text-xs transition ${
                      metodo === m.id ? 'border-accent-500 bg-accent-50 text-accent-700' : 'border-gray-200 text-gray-600'
                    }`}
                  >
                    <m.icon className="h-5 w-5" />
                    <span className="font-bold">{m.nome}</span>
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
            )}

            <div className="flex items-center justify-between border-t border-gray-100 pt-4">
              <div>
                <p className="text-xs text-gray-500">Total</p>
                <p className="text-2xl font-extrabold text-brand-500">R$ {plano.preco.toFixed(2)}</p>
              </div>
              <button
                onClick={pagar}
                disabled={loading}
                className="rounded-lg bg-accent-500 px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-accent-600 disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Pagar agora'}
              </button>
            </div>

            <p className="text-center text-[10px] text-gray-400">
              🔒 Pagamento seguro processado pelo provedor escolhido. Não armazenamos dados de cartão.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
