'use client';

import { useState, useRef, useEffect } from 'react';
import { X } from 'lucide-react';
import type { ClienteCRM } from './OrcamentoCRMClient';

interface Props {
  cliente: ClienteCRM | null;
  onClose: () => void;
  onSalvo: (c: ClienteCRM) => void;
}

const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

export function NovoClienteModal({ cliente, onClose, onSalvo }: Props) {
  const abortRef = useRef<AbortController | null>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');

  const [form, setForm] = useState({
    nome:        cliente?.nome        ?? '',
    email:       cliente?.email       ?? '',
    telefone:    cliente?.telefone    ?? '',
    cpf_cnpj:    cliente?.cpf_cnpj    ?? '',
    cidade:      cliente?.cidade      ?? '',
    estado:      cliente?.estado      ?? '',
    observacoes: cliente?.observacoes ?? '',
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
      const url    = cliente ? `/api/clientes/${cliente.id}` : '/api/clientes';
      const method = cliente ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
        signal: ctrl.signal,
      });

      if (res.ok) {
        const data = await res.json();
        onSalvo(data.cliente as ClienteCRM);
      } else {
        const j = await res.json().catch(() => ({}));
        setErro((j as { error?: string }).error ?? 'Erro ao salvar cliente');
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setErro('Erro de conexão.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="relative w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-lg font-bold text-gray-900">{cliente ? 'Editar Cliente' : 'Novo Cliente'}</h2>
          <button onClick={onClose} className="rounded-full p-2 text-gray-400 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={salvar} className="space-y-4 p-6">
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Nome *</label>
            <input
              type="text" required minLength={2} maxLength={120}
              value={form.nome}
              onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
              className="input mt-1 w-full"
              placeholder="Nome do cliente"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold uppercase text-gray-600">Telefone</label>
              <input
                type="tel" maxLength={20}
                value={form.telefone}
                onChange={(e) => setForm((p) => ({ ...p, telefone: e.target.value }))}
                className="input mt-1 w-full"
                placeholder="(11) 99999-9999"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-gray-600">CPF / CNPJ</label>
              <input
                type="text" maxLength={20}
                value={form.cpf_cnpj}
                onChange={(e) => setForm((p) => ({ ...p, cpf_cnpj: e.target.value }))}
                className="input mt-1 w-full"
                placeholder="Opcional"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">E-mail</label>
            <input
              type="email" maxLength={255}
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              className="input mt-1 w-full"
              placeholder="Opcional"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="text-xs font-bold uppercase text-gray-600">Cidade</label>
              <input
                type="text" maxLength={80}
                value={form.cidade}
                onChange={(e) => setForm((p) => ({ ...p, cidade: e.target.value }))}
                className="input mt-1 w-full"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-gray-600">UF</label>
              <select
                value={form.estado}
                onChange={(e) => setForm((p) => ({ ...p, estado: e.target.value }))}
                className="input mt-1 w-full"
              >
                <option value="">—</option>
                {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Observações</label>
            <textarea
              maxLength={1000} rows={2}
              value={form.observacoes}
              onChange={(e) => setForm((p) => ({ ...p, observacoes: e.target.value }))}
              className="input mt-1 w-full resize-none"
              placeholder="Notas internas sobre este cliente..."
            />
          </div>

          {erro && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{erro}</div>
          )}

          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-outline flex-1">Cancelar</button>
            <button type="submit" disabled={loading} className="btn-accent flex-1">
              {loading ? 'Salvando...' : 'Salvar Cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
