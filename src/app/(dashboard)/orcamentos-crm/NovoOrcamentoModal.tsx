'use client';

import { useState, useRef, useEffect } from 'react';
import { X, Plus, Trash2, Package } from 'lucide-react';
import type { ClienteCRM, OrcamentoResumo, ServicoCatalogo } from './OrcamentoCRMClient';
import { STATUS_LABELS, UNIDADES } from '@/lib/validations/orcamentos';

interface Props {
  clientes: ClienteCRM[];
  servicos: ServicoCatalogo[];
  onClose: () => void;
  onSalvo: (orc: OrcamentoResumo) => void;
}

interface Item {
  key: number;
  servico_catalogo_id: string;
  descricao: string;
  unidade: string;
  quantidade: string;
  preco_unitario: string;
}

let keySeq = 0;
function nextKey() { return ++keySeq; }

function emptyItem(): Item {
  return { key: nextKey(), servico_catalogo_id: '', descricao: '', unidade: 'un', quantidade: '1', preco_unitario: '' };
}

export function NovoOrcamentoModal({ clientes, servicos, onClose, onSalvo }: Props) {
  const abortRef = useRef<AbortController | null>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');

  const [form, setForm] = useState({
    cliente_id:          '',
    cliente_nome:        '',
    cliente_email:       '',
    cliente_telefone:    '',
    status:              'rascunho' as keyof typeof STATUS_LABELS,
    validade_dias:       '30',
    desconto_percent:    '0',
    condicoes_pagamento: '',
    observacoes:         '',
  });
  const [itens, setItens] = useState<Item[]>([emptyItem()]);

  useEffect(() => () => { abortRef.current?.abort(); }, []);

  // Ao selecionar cliente existente, preenche campos
  function selecionarCliente(id: string) {
    const c = clientes.find((c) => c.id === id);
    setForm((p) => ({
      ...p,
      cliente_id:       id,
      cliente_nome:     c?.nome ?? '',
      cliente_email:    c?.email ?? '',
      cliente_telefone: c?.telefone ?? '',
    }));
  }

  // Ao selecionar serviço do catálogo, preenche item
  function selecionarServico(idx: number, servicoId: string) {
    const s = servicos.find((s) => s.id === servicoId);
    if (!s) return;
    setItens((prev) => prev.map((it, i) =>
      i === idx ? {
        ...it,
        servico_catalogo_id: s.id,
        descricao:            s.nome,
        unidade:              s.unidade,
        preco_unitario:       String(s.preco),
      } : it
    ));
  }

  const subtotal = itens.reduce((s, it) => {
    const q = parseFloat(it.quantidade) || 0;
    const p = parseFloat(it.preco_unitario) || 0;
    return s + q * p;
  }, 0);
  const desconto = subtotal * ((parseFloat(form.desconto_percent) || 0) / 100);
  const total = subtotal - desconto;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!form.cliente_nome.trim()) { setErro('Informe o nome do cliente'); return; }
    if (itens.some((it) => !it.descricao.trim() || !it.preco_unitario)) {
      setErro('Preencha todos os itens (descrição e preço)');
      return;
    }

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setErro('');

    try {
      const res = await fetch('/api/orcamentos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          validade_dias:    parseInt(form.validade_dias),
          desconto_percent: parseFloat(form.desconto_percent) || 0,
          itens: itens.map((it) => ({
            servico_catalogo_id: it.servico_catalogo_id || undefined,
            descricao:           it.descricao,
            unidade:             it.unidade,
            quantidade:          parseFloat(it.quantidade) || 1,
            preco_unitario:      parseFloat(it.preco_unitario) || 0,
          })),
        }),
        signal: ctrl.signal,
      });

      if (res.ok) {
        const { orcamento } = await res.json();
        onSalvo({ ...orcamento, total });
      } else {
        const j = await res.json().catch(() => ({}));
        setErro((j as { error?: string }).error ?? 'Erro ao salvar orçamento');
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setErro('Erro de conexão. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between bg-white px-6 py-4 border-b">
          <h2 className="text-lg font-bold text-gray-900">Novo Orçamento</h2>
          <button onClick={onClose} className="rounded-full p-2 text-gray-400 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={salvar} className="space-y-6 p-6">
          {/* Cliente */}
          <div className="space-y-3 rounded-xl bg-gray-50 p-4">
            <h3 className="text-sm font-bold text-gray-700">Dados do Cliente</h3>

            {clientes.length > 0 && (
              <div>
                <label className="text-xs font-bold uppercase text-gray-600">Selecionar cliente cadastrado</label>
                <select
                  value={form.cliente_id}
                  onChange={(e) => selecionarCliente(e.target.value)}
                  className="input mt-1 w-full"
                >
                  <option value="">— Novo cliente (preencher abaixo) —</option>
                  {clientes.map((c) => (
                    <option key={c.id} value={c.id}>{c.nome}{c.telefone ? ` · ${c.telefone}` : ''}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold uppercase text-gray-600">Nome *</label>
                <input
                  type="text" required maxLength={120}
                  value={form.cliente_nome}
                  onChange={(e) => setForm((p) => ({ ...p, cliente_nome: e.target.value }))}
                  className="input mt-1 w-full"
                  placeholder="Nome do cliente"
                />
              </div>
              <div>
                <label className="text-xs font-bold uppercase text-gray-600">Telefone</label>
                <input
                  type="tel" maxLength={20}
                  value={form.cliente_telefone}
                  onChange={(e) => setForm((p) => ({ ...p, cliente_telefone: e.target.value }))}
                  className="input mt-1 w-full"
                  placeholder="(11) 99999-9999"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-bold uppercase text-gray-600">E-mail</label>
                <input
                  type="email" maxLength={255}
                  value={form.cliente_email}
                  onChange={(e) => setForm((p) => ({ ...p, cliente_email: e.target.value }))}
                  className="input mt-1 w-full"
                  placeholder="cliente@email.com"
                />
              </div>
            </div>
          </div>

          {/* Itens */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-700">Itens do Orçamento</h3>
              <button
                type="button"
                onClick={() => setItens((p) => [...p, emptyItem()])}
                className="flex items-center gap-1 rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-200"
              >
                <Plus className="h-3.5 w-3.5" /> Adicionar item
              </button>
            </div>

            {itens.map((it, idx) => (
              <div key={it.key} className="rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-2">
                {/* Selecionar do catálogo */}
                {servicos.length > 0 && (
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-gray-400 shrink-0" />
                    <select
                      value={it.servico_catalogo_id}
                      onChange={(e) => selecionarServico(idx, e.target.value)}
                      className="input flex-1 text-xs"
                    >
                      <option value="">— Selecionar do catálogo (opcional) —</option>
                      {servicos.filter((s) => s.ativo).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nome} · {Number(s.preco).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}/{s.unidade}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-12 sm:col-span-5">
                    <label className="text-[10px] font-bold uppercase text-gray-500">Descrição *</label>
                    <input
                      type="text" required maxLength={200}
                      value={it.descricao}
                      onChange={(e) => setItens((p) => p.map((x, i) => i === idx ? { ...x, descricao: e.target.value } : x))}
                      className="input mt-0.5 w-full text-sm"
                      placeholder="Descrição do serviço"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="text-[10px] font-bold uppercase text-gray-500">Unidade</label>
                    <select
                      value={it.unidade}
                      onChange={(e) => setItens((p) => p.map((x, i) => i === idx ? { ...x, unidade: e.target.value } : x))}
                      className="input mt-0.5 w-full text-sm"
                    >
                      {UNIDADES.map((u) => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="text-[10px] font-bold uppercase text-gray-500">Qtd.</label>
                    <input
                      type="number" min="0.001" step="any" required
                      value={it.quantidade}
                      onChange={(e) => setItens((p) => p.map((x, i) => i === idx ? { ...x, quantidade: e.target.value } : x))}
                      className="input mt-0.5 w-full text-sm"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="text-[10px] font-bold uppercase text-gray-500">Vlr. Unit. *</label>
                    <input
                      type="number" min="0" step="0.01" required
                      value={it.preco_unitario}
                      onChange={(e) => setItens((p) => p.map((x, i) => i === idx ? { ...x, preco_unitario: e.target.value } : x))}
                      className="input mt-0.5 w-full text-sm"
                      placeholder="0,00"
                    />
                  </div>
                  <div className="col-span-12 sm:col-span-1 flex items-end justify-end">
                    {itens.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItens((p) => p.filter((_, i) => i !== idx))}
                        className="mb-0.5 rounded p-1.5 text-red-400 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {/* Totais */}
            <div className="ml-auto w-full max-w-xs space-y-1 rounded-xl bg-gray-50 p-3 text-sm">
              <div className="flex justify-between text-gray-500">
                <span>Subtotal</span>
                <span>{subtotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
              </div>
              <div className="flex items-center gap-2 justify-between text-gray-500">
                <span className="flex items-center gap-1">
                  Desconto
                  <input
                    type="number" min="0" max="100" step="0.5"
                    value={form.desconto_percent}
                    onChange={(e) => setForm((p) => ({ ...p, desconto_percent: e.target.value }))}
                    className="w-14 rounded border border-gray-200 px-1.5 py-0.5 text-center text-xs"
                  />%
                </span>
                <span>- {desconto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-1 font-bold text-[#1a3c5e]">
                <span>TOTAL</span>
                <span>{total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
              </div>
            </div>
          </div>

          {/* Opções */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="text-xs font-bold uppercase text-gray-600">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as keyof typeof STATUS_LABELS }))}
                className="input mt-1 w-full"
              >
                {Object.entries(STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-gray-600">Validade (dias)</label>
              <input
                type="number" min="1" max="365"
                value={form.validade_dias}
                onChange={(e) => setForm((p) => ({ ...p, validade_dias: e.target.value }))}
                className="input mt-1 w-full"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Condições de pagamento</label>
            <input
              type="text" maxLength={500}
              value={form.condicoes_pagamento}
              onChange={(e) => setForm((p) => ({ ...p, condicoes_pagamento: e.target.value }))}
              className="input mt-1 w-full"
              placeholder="Ex: 50% na aprovação + 50% na entrega"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Observações</label>
            <textarea
              maxLength={2000} rows={3}
              value={form.observacoes}
              onChange={(e) => setForm((p) => ({ ...p, observacoes: e.target.value }))}
              className="input mt-1 w-full resize-none"
              placeholder="Informações adicionais, garantias, prazo de execução..."
            />
          </div>

          {erro && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{erro}</div>
          )}

          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-outline flex-1">
              Cancelar
            </button>
            <button type="submit" disabled={loading} className="btn-accent flex-1">
              {loading ? 'Salvando...' : 'Salvar Orçamento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
