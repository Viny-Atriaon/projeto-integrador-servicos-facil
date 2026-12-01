'use client';

import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, Ticket } from 'lucide-react';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

interface Cupom {
  id: string;
  codigo: string;
  descricao: string | null;
  tipo_desconto: 'percentual' | 'fixo';
  valor_desconto: number;
  plano_ids: string[] | null;
  uso_maximo: number | null;
  uso_atual: number;
  valido_ate: string | null;
  ativo: boolean;
  created_at: string;
}

const emptyForm = {
  codigo: '',
  descricao: '',
  tipo_desconto: 'percentual' as 'percentual' | 'fixo',
  valor_desconto: '',
  uso_maximo: '',
  valido_ate: '',
  ativo: true,
};

export default function CuponsPage() {
  const [cupons, setCupons] = useState<Cupom[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/super-admin/cupons');
    const data = await res.json() as Cupom[];
    setCupons(Array.isArray(data) ? data : []);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openCreate() {
    setEditId(null);
    setForm(emptyForm);
    setError(null);
    setShowModal(true);
  }

  function openEdit(c: Cupom) {
    setEditId(c.id);
    setForm({
      codigo: c.codigo,
      descricao: c.descricao ?? '',
      tipo_desconto: c.tipo_desconto,
      valor_desconto: String(c.valor_desconto),
      uso_maximo: c.uso_maximo != null ? String(c.uso_maximo) : '',
      valido_ate: c.valido_ate ? c.valido_ate.slice(0, 16) : '',
      ativo: c.ativo,
    });
    setError(null);
    setShowModal(true);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    const payload = {
      codigo: form.codigo.toUpperCase(),
      descricao: form.descricao || null,
      tipo_desconto: form.tipo_desconto,
      valor_desconto: parseFloat(form.valor_desconto) || 0,
      uso_maximo: form.uso_maximo ? parseInt(form.uso_maximo) : null,
      valido_ate: form.valido_ate ? new Date(form.valido_ate).toISOString() : null,
      ativo: form.ativo,
    };
    const url = editId ? `/api/super-admin/cupons/${editId}` : '/api/super-admin/cupons';
    const method = editId ? 'PUT' : 'POST';
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const json = await res.json() as { error?: string };
    if (!res.ok) { setError(mensagemDeErro(json, 'Erro desconhecido')); setSaving(false); return; }
    setShowModal(false);
    await load();
    setSaving(false);
  }

  async function handleDelete(id: string, codigo: string) {
    if (!confirm(`Excluir o cupom "${codigo}"?`)) return;
    const res = await fetch(`/api/super-admin/cupons/${id}`, { method: 'DELETE' });
    if (!res.ok) { const j = await res.json() as { error?: string }; alert(mensagemDeErro(j, 'Erro ao excluir')); return; }
    await load();
  }

  function isExpired(c: Cupom) {
    if (!c.valido_ate) return false;
    return new Date(c.valido_ate) < new Date();
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Cupons</h1>
          <p className="mt-1 text-sm text-gray-400">Crie cupons de desconto para campanhas promocionais.</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500">
          <Plus className="h-4 w-4" /> Novo Cupom
        </button>
      </div>

      {loading ? (
        <p className="text-gray-400">Carregando...</p>
      ) : cupons.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-700 py-16 text-center">
          <Ticket className="mb-3 h-10 w-10 text-gray-600" />
          <p className="text-gray-400">Nenhum cupom criado ainda.</p>
          <button onClick={openCreate} className="mt-4 text-sm text-indigo-400 hover:text-indigo-300">Criar o primeiro cupom →</button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-700">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-700 bg-gray-800">
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Código</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Desconto</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Uso</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Válido até</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {cupons.map(c => (
                <tr key={c.id} className="border-b border-gray-800 hover:bg-gray-800/50">
                  <td className="px-4 py-3">
                    <span className="font-mono font-bold text-indigo-300">{c.codigo}</span>
                    {c.descricao && <p className="text-xs text-gray-500 mt-0.5">{c.descricao}</p>}
                  </td>
                  <td className="px-4 py-3 text-white">
                    {c.tipo_desconto === 'percentual'
                      ? `${c.valor_desconto}%`
                      : `R$ ${c.valor_desconto.toFixed(2)}`}
                  </td>
                  <td className="px-4 py-3 text-gray-300">
                    {c.uso_atual}{c.uso_maximo != null ? `/${c.uso_maximo}` : ''}
                  </td>
                  <td className="px-4 py-3 text-gray-300">
                    {c.valido_ate
                      ? new Date(c.valido_ate).toLocaleDateString('pt-BR')
                      : <span className="text-gray-600">—</span>}
                    {isExpired(c) && <span className="ml-2 text-xs text-red-400">(expirado)</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      !c.ativo || isExpired(c)
                        ? 'bg-gray-700 text-gray-400'
                        : 'bg-green-900/40 text-green-400'
                    }`}>
                      {!c.ativo ? 'Inativo' : isExpired(c) ? 'Expirado' : 'Ativo'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button onClick={() => openEdit(c)} className="rounded p-1 text-gray-400 hover:bg-gray-700 hover:text-white">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => handleDelete(c.id, c.codigo)} className="rounded p-1 text-gray-600 hover:bg-red-950 hover:text-red-400">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-gray-700 bg-gray-900 p-6">
            <h2 className="mb-5 text-lg font-bold text-white">{editId ? 'Editar Cupom' : 'Novo Cupom'}</h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-400">Código</label>
                <input
                  value={form.codigo}
                  onChange={e => setForm(f => ({ ...f, codigo: e.target.value.toUpperCase() }))}
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm font-mono font-bold text-indigo-300"
                  placeholder="BLACKFRIDAY50"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-400">Descrição (opcional)</label>
                <input
                  value={form.descricao}
                  onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))}
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white"
                  placeholder="Promoção Black Friday"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-400">Tipo</label>
                  <select
                    value={form.tipo_desconto}
                    onChange={e => setForm(f => ({ ...f, tipo_desconto: e.target.value as 'percentual' | 'fixo' }))}
                    className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white"
                  >
                    <option value="percentual">Percentual (%)</option>
                    <option value="fixo">Fixo (R$)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-400">
                    Valor {form.tipo_desconto === 'percentual' ? '(%)' : '(R$)'}
                  </label>
                  <input
                    type="number" min="0" step="0.01"
                    value={form.valor_desconto}
                    onChange={e => setForm(f => ({ ...f, valor_desconto: e.target.value }))}
                    className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white"
                    placeholder="50"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-400">Uso máximo</label>
                  <input
                    type="number" min="1"
                    value={form.uso_maximo}
                    onChange={e => setForm(f => ({ ...f, uso_maximo: e.target.value }))}
                    className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white"
                    placeholder="ilimitado"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-400">Válido até</label>
                  <input
                    type="datetime-local"
                    value={form.valido_ate}
                    onChange={e => setForm(f => ({ ...f, valido_ate: e.target.value }))}
                    className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={form.ativo} onChange={e => setForm(f => ({ ...f, ativo: e.target.checked }))} className="accent-indigo-500" />
                <span className="text-sm text-gray-300">Cupom ativo</span>
              </label>

              {error && <p className="rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-400">{error}</p>}

              <div className="flex justify-end gap-3 border-t border-gray-800 pt-4">
                <button onClick={() => setShowModal(false)} className="rounded-lg border border-gray-700 px-4 py-2 text-sm text-gray-400 hover:bg-gray-800">Cancelar</button>
                <button onClick={handleSave} disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50">
                  {saving ? 'Salvando...' : editId ? 'Salvar' : 'Criar cupom'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
