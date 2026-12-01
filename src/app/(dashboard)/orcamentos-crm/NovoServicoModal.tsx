'use client';

import { useState, useRef, useEffect } from 'react';
import { X } from 'lucide-react';
import type { ServicoCatalogo } from './OrcamentoCRMClient';
import { UNIDADES } from '@/lib/validations/orcamentos';

interface Props {
  servico: ServicoCatalogo | null;
  onClose: () => void;
  onSalvo: (s: ServicoCatalogo) => void;
}

export function NovoServicoModal({ servico, onClose, onSalvo }: Props) {
  const abortRef = useRef<AbortController | null>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');

  const [form, setForm] = useState({
    nome:      servico?.nome      ?? '',
    descricao: servico?.descricao ?? '',
    unidade:   servico?.unidade   ?? 'un',
    preco:     servico ? String(servico.preco) : '',
    ativo:     servico?.ativo ?? true,
  });

  useEffect(() => () => { abortRef.current?.abort(); }, []);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setErro('');

    try {
      const url    = servico ? `/api/servicos-catalogo/${servico.id}` : '/api/servicos-catalogo';
      const method = servico ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, preco: parseFloat(form.preco) || 0 }),
        signal: ctrl.signal,
      });

      if (res.ok) {
        const data = await res.json();
        onSalvo(data.servico as ServicoCatalogo);
      } else {
        const j = await res.json().catch(() => ({}));
        setErro((j as { error?: string }).error ?? 'Erro ao salvar serviço');
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setErro('Erro de conexão.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-lg font-bold text-gray-900">
            {servico ? 'Editar Serviço' : 'Novo Serviço'}
          </h2>
          <button onClick={onClose} className="rounded-full p-2 text-gray-400 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={salvar} className="space-y-4 p-6">
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Nome do serviço *</label>
            <input
              type="text" required minLength={2} maxLength={120}
              value={form.nome}
              onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
              className="input mt-1 w-full"
              placeholder="Ex: Instalação de tomadas"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Descrição</label>
            <textarea
              maxLength={500} rows={2}
              value={form.descricao}
              onChange={(e) => setForm((p) => ({ ...p, descricao: e.target.value }))}
              className="input mt-1 w-full resize-none"
              placeholder="Detalhes opcionais..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold uppercase text-gray-600">Unidade</label>
              <select
                value={form.unidade}
                onChange={(e) => setForm((p) => ({ ...p, unidade: e.target.value }))}
                className="input mt-1 w-full"
              >
                {UNIDADES.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-gray-600">Preço padrão (R$) *</label>
              <input
                type="number" required min="0" step="0.01"
                value={form.preco}
                onChange={(e) => setForm((p) => ({ ...p, preco: e.target.value }))}
                className="input mt-1 w-full"
                placeholder="0,00"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={form.ativo}
              onChange={(e) => setForm((p) => ({ ...p, ativo: e.target.checked }))}
              className="h-4 w-4 rounded border-gray-300 accent-[#16a34a]"
            />
            <span className="text-sm text-gray-700">Serviço ativo (aparece ao criar orçamentos)</span>
          </label>

          {erro && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{erro}</div>
          )}

          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-outline flex-1">Cancelar</button>
            <button type="submit" disabled={loading} className="btn-accent flex-1">
              {loading ? 'Salvando...' : 'Salvar Serviço'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
