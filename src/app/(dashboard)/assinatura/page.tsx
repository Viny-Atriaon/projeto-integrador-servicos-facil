'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CreditCard } from 'lucide-react';
import { CATALOGO, type Direitos } from '@/lib/entitlements/catalogo';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

/** Painel › Minha assinatura (ADR-005): pacote de agora, o que ele libera, cancelar e histórico. */

interface Assinatura {
  id: string;
  status: 'ativa' | 'em_carencia' | 'pendente_pagamento' | 'suspensa' | 'cancelada' | 'expirada';
  periodicidade: 'mensal' | 'anual';
  valor_pago: number;
  gateway: string | null;
  metodo: string | null;
  expira_em: string | null;
  em_teste_ate: string | null;
  carencia_ate: string | null;
  cancelar_no_fim_do_ciclo: boolean;
  created_at: string;
  planos: { nome: string } | null;
}

interface Dados {
  atual: Assinatura | null;
  anteriores: Assinatura[];
  eventos: { tipo: string; status_depois: string | null; recebido_em: string }[];
  direitos: Direitos;
}

const STATUS: Record<Assinatura['status'], { texto: string; cor: string }> = {
  ativa: { texto: 'Ativa', cor: 'bg-green-100 text-green-800' },
  em_carencia: { texto: 'Pagamento pendente', cor: 'bg-amber-100 text-amber-800' },
  pendente_pagamento: { texto: 'Aguardando pagamento', cor: 'bg-sky-100 text-sky-800' },
  suspensa: { texto: 'Suspensa', cor: 'bg-red-100 text-red-800' },
  cancelada: { texto: 'Cancelada', cor: 'bg-gray-100 text-gray-700' },
  expirada: { texto: 'Encerrada', cor: 'bg-gray-100 text-gray-700' },
};

const EVENTOS: Record<string, string> = {
  pagamento_confirmado: 'Pagamento confirmado',
  pagamento_falhou: 'Cobrança não passou',
  assinatura_cancelada: 'Cancelamento',
};

const data = (s: string | null) => (s ? new Date(s).toLocaleDateString('pt-BR') : '—');
const moeda = (v: number) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function Conteudo() {
  const params = useSearchParams();
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);

  const carregar = useCallback(async () => {
    setErro(null);
    const res = await fetch('/api/assinaturas/minha', { cache: 'no-store' });
    const corpo = await res.json().catch(() => null);
    if (!res.ok) {
      setErro(mensagemDeErro(corpo, 'Não foi possível carregar sua assinatura.'));
      return;
    }
    setDados(corpo as Dados);
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function cancelar() {
    const fim = dados?.atual?.expira_em ? ` Seu pacote continua até ${data(dados.atual.expira_em)}.` : '';
    if (!window.confirm(`Cancelar a assinatura? Paramos de cobrar.${fim}`)) return;
    setCancelando(true);
    const res = await fetch('/api/assinaturas/minha', { method: 'DELETE' });
    const corpo = await res.json().catch(() => null);
    setCancelando(false);
    if (!res.ok) {
      setErro(mensagemDeErro(corpo, 'Não foi possível cancelar.'));
      return;
    }
    void carregar();
  }

  if (erro) return <p className="text-sm text-red-600">{erro}</p>;
  if (!dados) return <p className="text-sm text-gray-500">Carregando…</p>;

  const a = dados.atual;
  const liberado = CATALOGO.filter((f) => (f.tipo === 'liga' ? dados.direitos[f.chave] === true : typeof dados.direitos[f.chave] === 'number'));

  return (
    <div className="space-y-6">
      {params.get('teste') && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Seu teste grátis começou. Aproveite!</p>}
      {params.get('retorno') && !params.get('teste') && (
        <p className="rounded-lg bg-sky-50 p-3 text-sm text-sky-800">
          Recebemos você de volta. Assim que o pagamento for confirmado, o pacote é liberado sozinho — pode levar alguns minutos.
        </p>
      )}

      <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        {a ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-gray-900">{a.planos?.nome ?? 'Pacote'}</h2>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS[a.status].cor}`}>{STATUS[a.status].texto}</span>
            </div>
            <p className="mt-1 text-sm text-gray-600">
              {moeda(a.valor_pago)} por {a.periodicidade === 'anual' ? 'ano' : 'mês'}
              {a.em_teste_ate && new Date(a.em_teste_ate) > new Date() && ` · teste grátis até ${data(a.em_teste_ate)}`}
            </p>
            {a.status === 'em_carencia' && (
              <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                A última cobrança não passou. Seu pacote continua até {data(a.carencia_ate)} enquanto tentamos de novo — confira o meio de pagamento no
                gateway.
              </p>
            )}
            {a.cancelar_no_fim_do_ciclo ? (
              <p className="mt-3 text-sm text-gray-600">Cancelada: o pacote vale até {data(a.expira_em)} e não renova.</p>
            ) : (
              a.status === 'ativa' && <p className="mt-3 text-sm text-gray-600">Próxima renovação: {data(a.expira_em)}.</p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/planos" className="btn-outline text-sm">
                Ver outros pacotes
              </Link>
              {(a.status === 'ativa' || a.status === 'em_carencia') && !a.cancelar_no_fim_do_ciclo && (
                <button onClick={() => void cancelar()} disabled={cancelando} className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700 hover:bg-red-50">
                  {cancelando ? 'Cancelando…' : 'Cancelar assinatura'}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <h2 className="text-lg font-bold text-gray-900">Pacote grátis</h2>
            <p className="mt-1 text-sm text-gray-600">Você usa o pacote grátis. Assine para liberar mais anúncios, site com domínio próprio e mais.</p>
            <Link href="/planos" className="btn-accent mt-4 inline-block text-sm">
              Ver pacotes
            </Link>
          </>
        )}
      </section>

      <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <h3 className="mb-2 text-sm font-semibold text-gray-900">O que você pode usar agora</h3>
        {liberado.length === 0 ? (
          <p className="text-sm text-gray-500">Nada liberado no momento.</p>
        ) : (
          <ul className="grid gap-1 text-sm text-gray-700 sm:grid-cols-2">
            {liberado.map((f) => (
              <li key={f.chave}>
                ✓ {f.nome}
                {f.tipo === 'limite' && <span className="text-gray-500"> — até {String(dados.direitos[f.chave])}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {dados.eventos.length > 0 && (
        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <h3 className="mb-2 text-sm font-semibold text-gray-900">Histórico</h3>
          <ul className="divide-y divide-gray-100 text-sm">
            {dados.eventos.map((e, i) => (
              <li key={i} className="flex justify-between py-2 text-gray-700">
                <span>{EVENTOS[e.tipo] ?? e.tipo}</span>
                <span className="text-gray-500">{data(e.recebido_em)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function MinhaAssinaturaPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 flex items-center gap-2 text-2xl font-bold text-gray-900">
        <CreditCard className="h-6 w-6 text-brand-500" aria-hidden /> Minha assinatura
      </h1>
      <Suspense fallback={null}>
        <Conteudo />
      </Suspense>
    </div>
  );
}
