/**
 * Página pública de visualização de proposta.
 * Acessível via link compartilhado — sem necessidade de login.
 */
import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import { CheckCircle, Clock, Phone, Mail, MapPin } from 'lucide-react';
import { STATUS_LABELS, STATUS_COLORS, type StatusOrcamento } from '@/lib/validations/orcamentos';
import { PropostaActions } from './PropostaActions';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ token: string }> };

interface PropostaPublica {
  id: string;
  numero: string;
  status: string;
  cliente_nome: string;
  cliente_email: string | null;
  cliente_telefone: string | null;
  validade_dias: number;
  observacoes: string | null;
  condicoes_pagamento: string | null;
  desconto_percent: number | null;
  created_at: string;
  visualizado_em: string | null;
  itens: { id: string; descricao: string; unidade: string; quantidade: number; preco_unitario: number; ordem: number | null }[];
  prestador: {
    nome?: string | null;
    email?: string | null;
    telefone?: string | null;
    cidade?: string | null;
    estado?: string | null;
    logo_proposta_url?: string | null;
    empresa_nome?: string | null;
    empresa_cnpj?: string | null;
    empresa_endereco?: string | null;
  } | null;
}

export default async function PropostaPublicaPage(props: Params) {
  const params = await props.params;
  const supabase = await createClient();

  // Só pelo token exato (32 hex), por função do banco que devolve UM orçamento — sem listar nada
  //. Token malformado nem consulta.
  if (!/^[0-9a-f]{32}$/.test(params.token)) notFound();
  const { data } = await supabase.rpc('proposta_publica', { p_token: params.token });
  const orc = data as PropostaPublica | null;
  if (!orc) notFound();

  const prestador = orc.prestador;
  const itens = [...(orc.itens ?? [])].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));

  const subtotal = itens.reduce((s, it) => s + it.preco_unitario * it.quantidade, 0);
  const desconto = subtotal * ((orc.desconto_percent ?? 0) / 100);
  const total    = subtotal - desconto;

  const validade = new Date(orc.created_at);
  validade.setDate(validade.getDate() + orc.validade_dias);
  const vencida = new Date() > validade && orc.status === 'enviado';

  const formatBRL = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const statusS = orc.status as StatusOrcamento;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Marca o orçamento como visualizado (client-side, silencioso) */}
      <PropostaActions token={params.token} />

      <div className="mx-auto max-w-3xl px-4 py-8">
        {/* ── CABEÇALHO ─────────────────────────────────────── */}
        <div className="rounded-2xl bg-[#1a3c5e] p-6 text-white">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              {prestador?.logo_proposta_url && (
                <Image
                  src={prestador.logo_proposta_url}
                  alt="Logo"
                  width={64}
                  height={64}
                  className="h-16 w-16 rounded-xl object-contain bg-white p-1"
                />
              )}
              <div>
                <h1 className="text-xl font-bold">
                  {prestador?.empresa_nome || prestador?.nome}
                </h1>
                {prestador?.empresa_cnpj && (
                  <p className="text-sm text-blue-200">CNPJ: {prestador.empresa_cnpj}</p>
                )}
                {prestador?.empresa_endereco && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-blue-200">
                    <MapPin className="h-3 w-3" /> {prestador.empresa_endereco}
                  </p>
                )}
                <div className="mt-1 flex flex-wrap gap-3">
                  {prestador?.telefone && (
                    <a href={`tel:${prestador.telefone}`} className="flex items-center gap-1 text-xs text-blue-200 hover:text-white">
                      <Phone className="h-3 w-3" /> {prestador.telefone}
                    </a>
                  )}
                  {prestador?.email && (
                    <a href={`mailto:${prestador.email}`} className="flex items-center gap-1 text-xs text-blue-200 hover:text-white">
                      <Mail className="h-3 w-3" /> {prestador.email}
                    </a>
                  )}
                </div>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xs text-blue-200">PROPOSTA</p>
              <p className="text-2xl font-bold">{orc.numero}</p>
              <p className="mt-1 text-xs text-blue-200">
                {new Date(orc.created_at).toLocaleDateString('pt-BR')}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-4">
          {/* Status + validade */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-white p-4 shadow-sm">
            <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold ${STATUS_COLORS[statusS] ?? 'bg-gray-100 text-gray-600'}`}>
              {STATUS_LABELS[statusS] ?? orc.status}
            </span>
            {vencida ? (
              <span className="flex items-center gap-1 text-sm text-red-500">
                <Clock className="h-4 w-4" /> Proposta vencida em {validade.toLocaleDateString('pt-BR')}
              </span>
            ) : (
              <span className="flex items-center gap-1 text-sm text-gray-500">
                <Clock className="h-4 w-4" /> Válida até {validade.toLocaleDateString('pt-BR')}
              </span>
            )}
            {orc.status === 'fechado' && (
              <span className="flex items-center gap-1 text-sm font-semibold text-green-600">
                <CheckCircle className="h-4 w-4" /> Proposta aceita
              </span>
            )}
          </div>

          {/* Cliente */}
          <div className="rounded-xl bg-white p-4 shadow-sm">
            <p className="text-xs font-bold uppercase text-gray-400">Proposta para</p>
            <p className="mt-1 text-lg font-semibold text-gray-900">{orc.cliente_nome}</p>
            <div className="mt-1 flex flex-wrap gap-3">
              {orc.cliente_telefone && (
                <a href={`tel:${orc.cliente_telefone}`} className="flex items-center gap-1 text-sm text-gray-500 hover:text-[#1a3c5e]">
                  <Phone className="h-3.5 w-3.5" /> {orc.cliente_telefone}
                </a>
              )}
              {orc.cliente_email && (
                <a href={`mailto:${orc.cliente_email}`} className="flex items-center gap-1 text-sm text-gray-500 hover:text-[#1a3c5e]">
                  <Mail className="h-3.5 w-3.5" /> {orc.cliente_email}
                </a>
              )}
            </div>
          </div>

          {/* Itens */}
          <div className="overflow-hidden rounded-xl bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3 text-left">Serviço / Descrição</th>
                  <th className="px-4 py-3 text-center">Un.</th>
                  <th className="px-4 py-3 text-right">Qtd.</th>
                  <th className="px-4 py-3 text-right">Unit.</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {itens.map((it) => (
                  <tr key={it.id}>
                    <td className="px-4 py-3 font-medium text-gray-900">{it.descricao}</td>
                    <td className="px-4 py-3 text-center text-gray-500">{it.unidade}</td>
                    <td className="px-4 py-3 text-right text-gray-500">
                      {Number(it.quantidade).toLocaleString('pt-BR')}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-500">{formatBRL(it.preco_unitario)}</td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {formatBRL(it.preco_unitario * it.quantidade)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totais */}
            <div className="border-t p-4">
              <div className="ml-auto max-w-xs space-y-1">
                <div className="flex justify-between text-sm text-gray-500">
                  <span>Subtotal</span><span>{formatBRL(subtotal)}</span>
                </div>
                {desconto > 0 && (
                  <div className="flex justify-between text-sm text-green-600">
                    <span>Desconto ({orc.desconto_percent}%)</span>
                    <span>- {formatBRL(desconto)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-gray-200 pt-2 text-lg font-bold text-[#1a3c5e]">
                  <span>TOTAL</span><span>{formatBRL(total)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Condições */}
          {orc.condicoes_pagamento && (
            <div className="rounded-xl bg-white p-4 shadow-sm">
              <p className="text-xs font-bold uppercase text-gray-400">Condições de pagamento</p>
              <p className="mt-1 text-sm text-gray-700">{orc.condicoes_pagamento}</p>
            </div>
          )}

          {/* Observações */}
          {orc.observacoes && (
            <div className="rounded-xl bg-white p-4 shadow-sm">
              <p className="text-xs font-bold uppercase text-gray-400">Observações</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">{orc.observacoes}</p>
            </div>
          )}

          {/* Rodapé */}
          <p className="text-center text-xs text-gray-400">
            Proposta gerada via ServiçosFácil · Válida por {orc.validade_dias} dias
          </p>
        </div>
      </div>
    </div>
  );
}
