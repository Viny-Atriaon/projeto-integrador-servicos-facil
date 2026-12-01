'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Zap, Star, Crown } from 'lucide-react';
import { CATALOGO, type Direitos } from '@/lib/entitlements/catalogo';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

interface Plano {
  id: string;
  nome: string;
  slug: string;
  descricao: string | null;
  valor_mensal: number;
  valor_anual: number | null;
  features: string[];
  direitos: Direitos;
  destaque: boolean;
  dias_teste: number;
  gateways_ativos: string[];
  ordem: number;
}

type Gateway = 'asaas' | 'stripe' | 'mercadopago' | 'paypal' | 'pagarme' | '';
type Metodo = 'pix' | 'cartao' | 'boleto' | '';
interface OpcaoPagamento { gateway: Exclude<Gateway, ''>; formas: Exclude<Metodo, ''>[] }

const GATEWAY_LABELS: Record<string, string> = {
  asaas: 'Asaas',
  mercadopago: 'Mercado Pago',
  pagbank: 'PagBank',
  stripe: 'Stripe (cartão)',
  paypal: 'PayPal',
  pagarme: 'Pagar.me',
};

/** Funcionalidades do catálogo que o pacote liga, em texto de vitrine (limite vira "Até N ..."). */
function funcionalidadesDe(direitos: Direitos): string[] {
  return CATALOGO.flatMap((f) => {
    const v = direitos?.[f.chave];
    if (f.tipo === 'liga') return v === true ? [f.nome] : [];
    return typeof v === 'number' && v > 0 ? ['Até ' + v + ' ' + f.nome.toLowerCase()] : [];
  });
}

const ROTULO_FORMA_PAGAMENTO: Record<string, string> = {
  pix: 'PIX',
  cartao: 'Cartão de Crédito',
  boleto: 'Boleto',
};



const PLANO_ICONES = [Zap, Star, Crown];

export default function PlanosPage() {
  const router = useRouter();
  const [planos, setPlanos] = useState<Plano[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodicidade, setPeriodicidade] = useState<'mensal' | 'anual'>('mensal');
  const [planoSelecionado, setPlanoSelecionado] = useState<Plano | null>(null);
  const [form, setForm] = useState({ gateway: '' as Gateway, metodo: '' as Metodo, cupom: '', documento: '' });
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  // formas de pagamento vêm do servidor: só gateway conectado e aceito no pacote (ADR-005)
  const [opcoes, setOpcoes] = useState<OpcaoPagamento[] | null>(null);

  useEffect(() => {
    fetch('/api/planos')
      .then(r => r.json())
      .then(d => { setPlanos(Array.isArray(d) ? d : []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const formasDisponiveis = opcoes?.find((o) => o.gateway === form.gateway)?.formas ?? [];

  function abrirCheckout(plano: Plano) {
    setPlanoSelecionado(plano);
    setForm({ gateway: '', metodo: '', cupom: '', documento: '' });
    setOpcoes(null);
    fetch('/api/assinaturas?plano=' + plano.id)
      .then((r) => r.json())
      .then((d) => {
        const lista = (d?.opcoes ?? []) as OpcaoPagamento[];
        setOpcoes(lista);
        if (lista[0]) setForm((f) => ({ ...f, gateway: lista[0]!.gateway }));
      })
      .catch(() => setOpcoes([]));
    setCheckoutError(null);
  }

  function fecharCheckout() {
    setPlanoSelecionado(null);
    setCheckoutError(null);
  }

  async function handleCheckout() {
    if (!planoSelecionado || !form.gateway || !form.metodo) {
      setCheckoutError('Selecione o gateway e o método de pagamento.');
      return;
    }
    setCheckoutLoading(true);
    setCheckoutError(null);

    const res = await fetch('/api/assinaturas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plano_id: planoSelecionado.id,
        periodicidade,
        gateway: form.gateway,
        forma: form.metodo,
        ...(form.cupom ? { cupom: form.cupom.toUpperCase() } : {}),
        ...(form.documento && form.gateway !== 'stripe' && form.gateway !== 'paypal' ? { documento: form.documento } : {}),
      }),
    });

    const data = await res.json() as {
      urlPagamento?: string;
      emTeste?: boolean;
      error?: unknown;
    };

    setCheckoutLoading(false);

    if (!res.ok) {
      if (res.status === 401) {
        router.push(`/login?next=/planos`);
        return;
      }
      setCheckoutError(mensagemDeErro(data, 'Erro ao processar pagamento'));
      return;
    }

    if (data.urlPagamento) {
      window.location.href = data.urlPagamento;
    } else {
      router.push(data.emTeste ? '/assinatura?teste=1' : '/assinatura');
    }
  }

  function calcularPreco(plano: Plano) {
    if (periodicidade === 'anual' && plano.valor_anual != null) {
      return { valor: plano.valor_anual, por: 'ano', mensal: plano.valor_anual / 12 };
    }
    return { valor: plano.valor_mensal, por: 'mês', mensal: plano.valor_mensal };
  }

  function desconto(plano: Plano) {
    if (!plano.valor_anual) return 0;
    const anualEquivalente = plano.valor_mensal * 12;
    return Math.round((1 - plano.valor_anual / anualEquivalente) * 100);
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 to-white py-16">
      <div className="container mx-auto max-w-5xl px-4">
        {/* Cabeçalho */}
        <div className="mb-12 text-center">
          <h1 className="text-4xl font-extrabold text-gray-900">
            Escolha seu plano
          </h1>
          <p className="mt-3 text-lg text-gray-500">
            Comece a divulgar seus serviços hoje mesmo. Sem fidelidade.
          </p>

          {/* Toggle mensal/anual */}
          <div className="mt-6 inline-flex items-center gap-3 rounded-full bg-gray-100 p-1">
            <button
              onClick={() => setPeriodicidade('mensal')}
              className={`rounded-full px-5 py-2 text-sm font-semibold transition ${periodicidade === 'mensal' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
            >
              Mensal
            </button>
            <button
              onClick={() => setPeriodicidade('anual')}
              className={`relative rounded-full px-5 py-2 text-sm font-semibold transition ${periodicidade === 'anual' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
            >
              Anual
              {planos.some(p => p.valor_anual != null) && (
                <span className="absolute -top-2 -right-2 rounded-full bg-green-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  -{planos[0] ? desconto(planos[0]) : 0}%
                </span>
              )}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          </div>
        ) : planos.length === 0 ? (
          <p className="text-center text-gray-500">Nenhum plano disponível no momento.</p>
        ) : (
          <div className={`grid gap-6 ${planos.length === 1 ? 'max-w-sm mx-auto' : planos.length === 2 ? 'grid-cols-2 max-w-2xl mx-auto' : 'grid-cols-1 sm:grid-cols-3'}`}>
            {planos.map((plano, idx) => {
              const Icone = PLANO_ICONES[idx % PLANO_ICONES.length]!;
              const { valor, por, mensal } = calcularPreco(plano);
              const isDestaque = plano.destaque;

              return (
                <div
                  key={plano.id}
                  className={`relative flex flex-col rounded-2xl border-2 bg-white p-6 shadow-sm transition hover:shadow-md ${
                    isDestaque ? 'border-indigo-500 shadow-indigo-100' : 'border-gray-200'
                  }`}
                >
                  {isDestaque && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-indigo-600 px-4 py-1 text-xs font-bold text-white">
                      Mais popular
                    </div>
                  )}

                  <div className="mb-4 flex items-center gap-3">
                    <div className={`rounded-xl p-2.5 ${isDestaque ? 'bg-indigo-100' : 'bg-gray-100'}`}>
                      <Icone className={`h-5 w-5 ${isDestaque ? 'text-indigo-600' : 'text-gray-500'}`} />
                    </div>
                    <h2 className="text-lg font-bold text-gray-900">{plano.nome}</h2>
                  </div>

                  {plano.dias_teste > 0 && (
                    <p className="mb-2 inline-block rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
                      {plano.dias_teste} dias grátis para testar
                    </p>
                  )}

                  {plano.descricao && (
                    <p className="mb-4 text-sm text-gray-500">{plano.descricao}</p>
                  )}

                  <div className="mb-5">
                    <div className="flex items-end gap-1">
                      <span className="text-3xl font-extrabold text-gray-900">
                        R$ {valor.toFixed(2).replace('.', ',')}
                      </span>
                      <span className="mb-1 text-sm text-gray-500">/{por}</span>
                    </div>
                    {periodicidade === 'anual' && (
                      <p className="mt-0.5 text-xs text-gray-400">
                        ≈ R$ {mensal.toFixed(2).replace('.', ',')}/mês
                      </p>
                    )}
                  </div>

                  <ul className="mb-6 flex-1 space-y-2">
                    {[...funcionalidadesDe(plano.direitos), ...(plano.features as string[])].map((f, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-green-500" />
                        {f}
                      </li>
                    ))}
                  </ul>

                  <button
                    onClick={() => abrirCheckout(plano)}
                    className={`w-full rounded-xl py-3 text-sm font-bold transition ${
                      isDestaque
                        ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                        : 'border-2 border-indigo-600 text-indigo-600 hover:bg-indigo-50'
                    }`}
                  >
                    Assinar agora
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <p className="mt-10 text-center text-xs text-gray-400">
          Pagamento seguro. Cancele a qualquer momento. Sem taxa de cancelamento.
        </p>
      </div>

      {/* Modal de checkout */}
      {planoSelecionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={fecharCheckout}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-gray-900">
              Assinar — {planoSelecionado.nome}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {periodicidade === 'anual' && planoSelecionado.valor_anual != null
                ? `R$ ${planoSelecionado.valor_anual.toFixed(2).replace('.', ',')}/ano`
                : `R$ ${planoSelecionado.valor_mensal.toFixed(2).replace('.', ',')}/mês`}
            </p>

            <div className="mt-5 space-y-4">
              {/* Gateway */}
              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">Forma de pagamento</label>
                <div className="grid grid-cols-2 gap-2">
                  {opcoes === null && <p className="text-sm text-gray-500">Carregando formas de pagamento…</p>}
                  {opcoes?.length === 0 && (
                    <p className="text-sm text-gray-500">Pagamento online ainda não está disponível para este pacote. Fale com a gente pelo contato.</p>
                  )}
                  {(opcoes ?? []).map(({ gateway: gw }) => (
                    <button
                      key={gw}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, gateway: gw as Gateway, metodo: '' as Metodo }))}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                        form.gateway === gw
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                          : 'border-gray-200 text-gray-600 hover:border-gray-400'
                      }`}
                    >
                      {GATEWAY_LABELS[gw] ?? gw}
                    </button>
                  ))}
                </div>
              </div>

              {/* Método */}
              {form.gateway && (
                <div>
                  <label className="mb-2 block text-xs font-semibold text-gray-600">Método</label>
                  <div className="grid grid-cols-2 gap-2">
                    {formasDisponiveis.map(m => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setForm(f => ({ ...f, metodo: m }))}
                        className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                          form.metodo === m
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                            : 'border-gray-200 text-gray-600 hover:border-gray-400'
                        }`}
                      >
                        {ROTULO_FORMA_PAGAMENTO[m] ?? m}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* CPF/CNPJ: os gateways brasileiros exigem para emitir a cobrança (Stripe e PayPal não) */}
              {form.gateway !== 'stripe' && form.gateway !== 'paypal' && <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">CPF ou CNPJ</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.documento}
                  onChange={e => setForm(f => ({ ...f, documento: e.target.value.replace(/[^\d./-]/g, '').slice(0, 18) }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  placeholder="000.000.000-00"
                />
              </div>}

              {/* Cupom */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">Cupom de desconto (opcional)</label>
                <input
                  type="text"
                  value={form.cupom}
                  onChange={e => setForm(f => ({ ...f, cupom: e.target.value.toUpperCase() }))}
                  placeholder="CÓDIGO"
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-mono tracking-wider text-gray-900 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              {checkoutError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                  {checkoutError}
                </div>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  onClick={fecharCheckout}
                  className="flex-1 rounded-xl border border-gray-200 py-3 text-sm font-medium text-gray-600 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCheckout}
                  disabled={checkoutLoading || !form.gateway || !form.metodo}
                  className="flex-1 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {checkoutLoading ? 'Processando...' : 'Pagar agora'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
