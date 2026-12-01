'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

export function CotarForm({ jobId, prestadorId }: { jobId: string; prestadorId: string }) {
  const router = useRouter();
  const [form, setForm] = useState({ valor: '', prazo_dias: '7', mensagem: '' });
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => { abortRef.current?.abort(); }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/cotacoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          job_id: jobId,
          prestador_id: prestadorId,
          valor: Number(form.valor),
          prazo_dias: Number(form.prazo_dias),
          mensagem: form.mensagem,
        }),
        signal: ctrl.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ tipo: 'err', texto: mensagemDeErro(data, 'Não foi possível enviar a cotação.') });
      } else {
        setMsg({ tipo: 'ok', texto: '✅ Cotação enviada com sucesso!' });
        setForm({ valor: '', prazo_dias: '7', mensagem: '' });
        router.refresh();
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setMsg({ tipo: 'err', texto: 'Erro de conexão. Tente novamente.' });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">Seu preço (R$)</label>
          <input
            type="number" required min={1} step="0.01"
            value={form.valor}
            onChange={(e) => setForm({ ...form, valor: e.target.value })}
            className="input mt-1"
          />
        </div>
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">Prazo (dias)</label>
          <input
            type="number" required min={1} max={365}
            value={form.prazo_dias}
            onChange={(e) => setForm({ ...form, prazo_dias: e.target.value })}
            className="input mt-1"
          />
        </div>
      </div>
      <div>
        <label className="text-xs font-bold uppercase text-gray-600">Mensagem ao cliente</label>
        <textarea
          required minLength={10} maxLength={2000} rows={3}
          value={form.mensagem}
          onChange={(e) => setForm({ ...form, mensagem: e.target.value })}
          className="input mt-1"
          placeholder="Explique como vai realizar o serviço, materiais inclusos, garantia..."
        />
      </div>
      {msg && (
        <div className={`rounded-lg border p-3 text-sm ${
          msg.tipo === 'ok' ? 'border-green-200 bg-green-50 text-green-700' : 'border-red-200 bg-red-50 text-red-700'
        }`}>{msg.texto}</div>
      )}
      <button type="submit" disabled={loading} className="btn-accent w-full py-2.5">
        {loading ? 'Enviando...' : 'Enviar cotação'}
      </button>
    </form>
  );
}
