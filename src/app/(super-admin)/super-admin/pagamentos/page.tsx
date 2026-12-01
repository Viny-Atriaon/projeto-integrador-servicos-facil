'use client';

import { useState, useEffect, useCallback } from 'react';
import { CreditCard, CheckCircle2, XCircle, Pencil, Trash2, Save, X } from 'lucide-react';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

interface GatewayField {
  key: string;
  label: string;
  placeholder: string;
  opcoes?: string[];
  opcional?: boolean;
}

interface GatewayInfo {
  provider: string;
  displayName: string;
  fields: GatewayField[];
  ajuda: string;
  disponivel: boolean;
  urlWebhook: string;
  ativo: boolean;
  configured: boolean;
  updatedAt: string | null;
}

export default function PagamentosPage() {
  const [gateways, setGateways] = useState<GatewayInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [ativo, setAtivo] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/super-admin/gateways');
    const data = await res.json() as GatewayInfo[];
    setGateways(Array.isArray(data) ? data : []);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openEdit(gw: GatewayInfo) {
    setEditing(gw.provider);
    setAtivo(gw.ativo);
    // Fields start empty — credentials are not returned by the API (they're encrypted server-side)
    const empty: Record<string, string> = {};
    gw.fields.forEach(f => { empty[f.key] = f.opcoes?.[0] ?? ''; });
    setForm(empty);
    setError(null);
  }

  async function testar(provider: string) {
    const res = await fetch(`/api/super-admin/gateways/${provider}/testar`, { method: 'POST' });
    const json = await res.json().catch(() => null) as { ok?: boolean; modo?: string; detalhe?: string } | null;
    if (!res.ok) { alert(mensagemDeErro(json, 'Não foi possível testar.')); return; }
    alert(json?.ok ? `Conexão ok (${json.modo}).` : `Falhou: ${json?.detalhe ?? 'sem detalhe'}`);
  }

  function closeEdit() {
    setEditing(null);
    setError(null);
  }

  async function handleSave(gw: GatewayInfo) {
    setSaving(true);
    setError(null);

    // Validate required fields (non-optional ones — skip empty optionals)
    for (const field of gw.fields) {
      if (!field.opcional && !form[field.key]?.trim()) {
        setError(`O campo "${field.label}" é obrigatório.`);
        setSaving(false);
        return;
      }
    }

    const payload: Record<string, string | boolean> = { ativo };
    gw.fields.forEach(f => {
      if (form[f.key]?.trim()) payload[f.key] = (form[f.key] ?? '').trim();
    });

    const res = await fetch(`/api/super-admin/gateways/${gw.provider}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const json = await res.json() as { error?: string };
    if (!res.ok) {
      setError(mensagemDeErro(json, 'Erro desconhecido'));
      setSaving(false);
      return;
    }

    setEditing(null);
    await load();
    setSaving(false);
  }

  async function handleDelete(provider: string, displayName: string) {
    if (!confirm(`Remover as credenciais de ${displayName}? O gateway ficará sem configuração.`)) return;
    setDeleting(provider);
    await fetch(`/api/super-admin/gateways/${provider}`, { method: 'DELETE' });
    setDeleting(null);
    await load();
  }

  const editingGw = gateways.find(g => g.provider === editing);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Gateways de Pagamento</h1>
        <p className="mt-1 text-sm text-gray-400">
          Configure as credenciais dos gateways. Todos os pacotes usarão os gateways ativos configurados aqui.
        </p>
      </div>

      {loading ? (
        <p className="text-gray-400">Carregando...</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {gateways.map(gw => (
            <div
              key={gw.provider}
              className={`rounded-xl border p-5 ${
                gw.configured && gw.ativo
                  ? 'border-green-700/60 bg-gray-800'
                  : gw.configured
                  ? 'border-gray-700 bg-gray-800'
                  : 'border-dashed border-gray-700 bg-gray-900'
              }`}
            >
              {/* Header */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-900/40">
                    <CreditCard className="h-5 w-5 text-indigo-400" />
                  </div>
                  <div>
                    <p className="font-bold text-white">{gw.displayName}</p>
                    <p className="text-xs text-gray-500">{gw.provider}</p>
                  </div>
                </div>
                <span
                  className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                    gw.configured && gw.ativo
                      ? 'bg-green-900/40 text-green-400'
                      : gw.configured
                      ? 'bg-yellow-900/40 text-yellow-400'
                      : 'bg-gray-800 text-gray-500'
                  }`}
                >
                  {gw.configured && gw.ativo ? (
                    <><CheckCircle2 className="h-3 w-3" /> Ativo</>
                  ) : gw.configured ? (
                    <><XCircle className="h-3 w-3" /> Inativo</>
                  ) : (
                    'Não configurado'
                  )}
                </span>
              </div>

              {!gw.disponivel && <p className="mt-3 text-xs text-amber-400">Integração em preparação: dá para salvar as chaves, mas ainda não cobra.</p>}
              <p className="mt-3 text-xs text-gray-400">{gw.ajuda}</p>
              <p className="mt-2 break-all rounded bg-gray-900 px-2 py-1 font-mono text-[11px] text-gray-300" title="URL do webhook">{gw.urlWebhook}</p>

              {gw.updatedAt && (
                <p className="mt-2 text-xs text-gray-600">
                  Atualizado {new Date(gw.updatedAt).toLocaleDateString('pt-BR')}
                </p>
              )}

              {/* Ações */}
              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => openEdit(gw)}
                  className="flex items-center gap-1.5 rounded-lg border border-gray-600 px-3 py-1.5 text-xs font-medium text-gray-300 hover:bg-gray-700"
                >
                  <Pencil className="h-3 w-3" /> {gw.configured ? 'Editar chaves' : 'Configurar'}
                </button>
                {gw.configured && gw.disponivel && (
                  <button
                    onClick={() => void testar(gw.provider)}
                    className="flex items-center gap-1.5 rounded-lg border border-gray-600 px-3 py-1.5 text-xs font-medium text-gray-300 hover:bg-gray-700"
                  >
                    Testar conexão
                  </button>
                )}
                {gw.configured && (
                  <button
                    onClick={() => handleDelete(gw.provider, gw.displayName)}
                    disabled={deleting === gw.provider}
                    className="flex items-center gap-1.5 rounded-lg border border-red-900 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-950 disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" /> Remover
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de edição */}
      {editing && editingGw && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-gray-700 bg-gray-900 p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                Configurar {editingGw.displayName}
              </h2>
              <button onClick={closeEdit} className="text-gray-500 hover:text-gray-300">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Campos de credenciais */}
              {editingGw.fields.map(field => (
                <div key={field.key}>
                  <label className="mb-1 block text-xs font-semibold text-gray-400">
                    {field.label}
                  </label>
                  {field.opcoes ? (
                    <select
                      value={form[field.key] || field.opcoes[0]}
                      onChange={e => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white"
                    >
                      {field.opcoes.map(o => <option key={o} value={o}>{o === 'producao' ? 'Produção (cobra de verdade)' : 'Sandbox (teste)'}</option>)}
                    </select>
                  ) : (
                  <input
                    type="password"
                    value={form[field.key] ?? ''}
                    onChange={e => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                    className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 font-mono text-sm text-white placeholder-gray-600"
                    placeholder={field.placeholder}
                    autoComplete="off"
                  />
                  )}
                  {editingGw.configured && (
                    <p className="mt-0.5 text-xs text-gray-600">
                      Já conectado. Para trocar, preencha todos os campos de novo.
                    </p>
                  )}
                </div>
              ))}

              {/* Toggle ativo */}
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={ativo}
                  onChange={e => setAtivo(e.target.checked)}
                  className="accent-indigo-500"
                />
                <span className="text-sm text-gray-300">Gateway ativo (disponível para novos pagamentos)</span>
              </label>

              {error && (
                <p className="rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-400">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3 border-t border-gray-800 pt-4">
                <button
                  onClick={closeEdit}
                  className="rounded-lg border border-gray-700 px-4 py-2 text-sm text-gray-400 hover:bg-gray-800"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => handleSave(editingGw)}
                  disabled={saving}
                  className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {saving ? 'Salvando...' : 'Salvar credenciais'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
