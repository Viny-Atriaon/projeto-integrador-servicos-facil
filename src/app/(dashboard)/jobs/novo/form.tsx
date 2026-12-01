'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Send } from 'lucide-react';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

interface Cat { id: string; nome: string; emoji: string | null; slug: string; }

export function JobNovoForm({ categorias }: { categorias: Cat[] }) {
  const router = useRouter();
  const [form, setForm] = useState({
    categoria_id: '',
    titulo: '',
    descricao: '',
    orcamento_min: '',
    orcamento_max: '',
    cidade: '',
    estado: '',
    urgencia: 'flexivel' as 'urgente' | 'esta_semana' | 'flexivel',
    prazo_dias: '7',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => { abortRef.current?.abort(); }, []);

  const URGENCIA_ACTIVE: Record<string, string> = {
    urgente: 'border-red-500 bg-red-50 text-red-700',
    esta_semana: 'border-amber-500 bg-amber-50 text-amber-700',
    flexivel: 'border-green-500 bg-green-50 text-green-700',
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setError(null);
    setLoading(true);
    try {
      const payload = {
        ...form,
        orcamento_min: form.orcamento_min ? Number(form.orcamento_min) : null,
        orcamento_max: form.orcamento_max ? Number(form.orcamento_max) : null,
        prazo_dias: form.prazo_dias ? Number(form.prazo_dias) : 7,
      };
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(mensagemDeErro(data, 'Erro'));
        return;
      }
      router.push(`/jobs/${data.id}`);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError('Erro de conexão. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4 rounded-xl bg-white p-6 shadow-sm">
      <div>
        <label className="text-xs font-bold uppercase text-gray-600">Categoria</label>
        <select
          required value={form.categoria_id}
          onChange={(e) => setForm({ ...form, categoria_id: e.target.value })}
          className="input mt-1"
        >
          <option value="">Selecione...</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>{c.emoji} {c.nome}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-xs font-bold uppercase text-gray-600">Título (resumo)</label>
        <input
          type="text" required minLength={5} maxLength={120}
          value={form.titulo}
          onChange={(e) => setForm({ ...form, titulo: e.target.value })}
          className="input mt-1"
          placeholder="Ex: Conserto de chuveiro elétrico urgente"
        />
      </div>

      <div>
        <label className="text-xs font-bold uppercase text-gray-600">Descrição detalhada</label>
        <textarea
          required minLength={20} maxLength={5000} rows={5}
          value={form.descricao}
          onChange={(e) => setForm({ ...form, descricao: e.target.value })}
          className="input mt-1"
          placeholder="Explique tudo: o problema, condições, local, preferências..."
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">Orçamento mínimo (R$)</label>
          <input
            type="number" min={0}
            value={form.orcamento_min}
            onChange={(e) => setForm({ ...form, orcamento_min: e.target.value })}
            className="input mt-1" placeholder="200"
          />
        </div>
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">Orçamento máximo (R$)</label>
          <input
            type="number" min={0}
            value={form.orcamento_max}
            onChange={(e) => setForm({ ...form, orcamento_max: e.target.value })}
            className="input mt-1" placeholder="500"
          />
        </div>
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">Cidade</label>
          <input
            type="text" required maxLength={80}
            value={form.cidade}
            onChange={(e) => setForm({ ...form, cidade: e.target.value })}
            className="input mt-1"
          />
        </div>
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">UF</label>
          <input
            type="text" required maxLength={2}
            value={form.estado}
            onChange={(e) => setForm({ ...form, estado: e.target.value.toUpperCase() })}
            className="input mt-1"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-bold uppercase text-gray-600">Urgência</label>
        <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
          {([
            { v: 'urgente', l: 'Urgente', color: 'red' },
            { v: 'esta_semana', l: 'Esta semana', color: 'amber' },
            { v: 'flexivel', l: 'Flexível', color: 'green' },
          ] as const).map((o) => (
            <button
              key={o.v}
              type="button"
              onClick={() => setForm({ ...form, urgencia: o.v })}
              className={`rounded-lg border-2 py-2 font-bold transition ${
                form.urgencia === o.v ? URGENCIA_ACTIVE[o.v] : 'border-gray-200 text-gray-500'
              }`}
            >
              {o.l}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="text-xs font-bold uppercase text-gray-600">Prazo desejado (dias)</label>
        <input
          type="number" min={1} max={365}
          value={form.prazo_dias}
          onChange={(e) => setForm({ ...form, prazo_dias: e.target.value })}
          className="input mt-1"
        />
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <button type="submit" disabled={loading} className="btn-accent w-full py-3">
        <Send className="mr-2 inline h-4 w-4" /> {loading ? 'Postando...' : 'Postar pedido'}
      </button>
    </form>
  );
}
