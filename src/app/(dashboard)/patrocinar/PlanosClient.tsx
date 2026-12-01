'use client';

import { useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { CheckoutModal } from '@/components/ui/CheckoutModal';
import { PLANOS } from '@/lib/constants/planos';

export function PlanosClient({ anuncio }: { anuncio: { id: string; nome_exibicao: string } }) {
  const [checkoutFor, setCheckoutFor] = useState<typeof PLANOS[number] | null>(null);

  return (
    <>
      <div className="mt-4 rounded-lg bg-blue-50 p-3 text-sm">
        <span className="font-semibold">Anúncio a impulsionar:</span> <strong>{anuncio.nome_exibicao}</strong>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {PLANOS.map((p) => (
          <div key={p.id} className={`relative flex flex-col rounded-2xl border-2 border-${p.color}-200 bg-white p-6 shadow-sm transition hover:shadow-lg`}>
            <p.icon className={`h-10 w-10 text-${p.color}-500`} />
            <h3 className="mt-3 text-lg font-bold text-gray-900">{p.nome}</h3>
            <p className="mt-1 text-xs text-gray-600">{p.desc}</p>

            <div className="my-5 border-y border-gray-100 py-4">
              <div className="flex items-end gap-1">
                <span className="text-sm font-semibold text-gray-500">R$</span>
                <span className="text-4xl font-extrabold text-gray-900">{p.preco}</span>
                <span className="text-sm text-gray-500">/{p.dias}d</span>
              </div>
            </div>

            <ul className="mb-5 space-y-2 text-sm text-gray-700">
              {p.benefits.map((b) => (
                <li key={b} className="flex items-start gap-2">
                  <Check className={`h-4 w-4 flex-shrink-0 text-${p.color}-500`} /> {b}
                </li>
              ))}
            </ul>

            <button
              onClick={() => setCheckoutFor(p)}
              className={`mt-auto w-full rounded-lg bg-${p.color}-500 py-3 text-sm font-bold text-white shadow-md hover:bg-${p.color}-600`}
            >
              <Sparkles className="mr-1.5 inline h-4 w-4" /> Contratar
            </button>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-xl bg-gray-50 p-5 text-xs text-gray-600">
        <p className="font-bold text-gray-700">💳 Métodos de pagamento aceitos</p>
        <p className="mt-2">
          Pagamento processado por <strong>Mercado Pago</strong>, <strong>Pagar.me</strong>, <strong>PagBank</strong> ou <strong>Stripe</strong> — você escolhe na hora.
          Aceitamos PIX, Boleto, Cartão de Crédito e Débito. Após pagamento confirmado, o patrocínio é ativado automaticamente.
        </p>
      </div>

      {checkoutFor && (
        <CheckoutModal
          open
          onClose={() => setCheckoutFor(null)}
          plano={{
            id: checkoutFor.id,
            nome: checkoutFor.nome,
            preco: checkoutFor.preco,
            dias: checkoutFor.dias,
            referencia_tipo: checkoutFor.referenciaTipo,
            referencia_id: anuncio.id,
          }}
        />
      )}
    </>
  );
}
