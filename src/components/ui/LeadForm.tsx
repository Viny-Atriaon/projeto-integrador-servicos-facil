'use client';

import { useState, useRef, useEffect } from 'react';
import { X, Send, AlertCircle, Clock } from 'lucide-react';
import { mascararTelefone } from '@/lib/utils/mascara';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

export function LeadForm({
  prestadorId,
  prestadorNome,
  onClose,
}: {
  prestadorId: string;
  prestadorNome: string;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    nome: '',
    telefone: '',
    email: '',
    descricao: '',
    urgencia: 'flexivel' as 'urgente' | 'esta_semana' | 'flexivel',
    orcamento_estimado: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState(false);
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
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prestador_id: prestadorId, ...form }),
        signal: ctrl.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(mensagemDeErro(data, 'Erro ao enviar'));
        return;
      }
      setSucesso(true);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError('Erro de conexão. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  }

  if (sucesso) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
        <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-2xl">
          <div className="text-5xl">✅</div>
          <h2 className="mt-4 text-2xl font-bold text-gray-900">Solicitação enviada!</h2>
          <p className="mt-2 text-sm text-gray-600">
            <strong>{prestadorNome}</strong> receberá seu pedido e entrará em contato em breve.
          </p>
          <button onClick={onClose} className="btn-accent mt-6">Fechar</button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 p-5">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Solicitar orçamento</h2>
            <p className="text-xs text-gray-500">com {prestadorNome}</p>
          </div>
          <button onClick={onClose} className="rounded-full p-1 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold uppercase text-gray-600">Seu nome</label>
              <input
                type="text" required maxLength={120}
                value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })}
                className="input mt-1" placeholder="Nome completo"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-gray-600">Telefone</label>
              <input
                type="tel" required maxLength={15}
                value={form.telefone} onChange={(e) => setForm({ ...form, telefone: mascararTelefone(e.target.value) })}
                className="input mt-1" placeholder="(67) 99999-9999"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">E-mail (opcional)</label>
            <input
              type="email" maxLength={255}
              value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="input mt-1" placeholder="seu@email.com"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">
              Descreva o serviço (min 10 chars)
            </label>
            <textarea
              required minLength={10} maxLength={2000} rows={4}
              value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              className="input mt-1"
              placeholder="Explique o que precisa, local, condições especiais..."
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Urgência</label>
            <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
              {([
                { v: 'urgente', l: 'Urgente', icon: AlertCircle, color: 'red' },
                { v: 'esta_semana', l: 'Esta semana', icon: Clock, color: 'amber' },
                { v: 'flexivel', l: 'Flexível', icon: Clock, color: 'green' },
              ] as const).map((o) => (
                <button
                  key={o.v}
                  type="button"
                  onClick={() => setForm({ ...form, urgencia: o.v })}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border-2 py-2 font-bold transition ${
                    form.urgencia === o.v ? URGENCIA_ACTIVE[o.v] : 'border-gray-200 text-gray-500'
                  }`}
                >
                  <o.icon className="h-3.5 w-3.5" /> {o.l}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">
              Orçamento estimado (opcional)
            </label>
            <input
              type="text" maxLength={50}
              value={form.orcamento_estimado}
              onChange={(e) => setForm({ ...form, orcamento_estimado: e.target.value })}
              className="input mt-1" placeholder="Ex: R$ 200 - R$ 500"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
          )}

          <button type="submit" disabled={loading} className="btn-accent w-full py-3">
            {loading ? 'Enviando...' : (<><Send className="mr-2 inline h-4 w-4" /> Enviar solicitação</>)}
          </button>
          <p className="text-center text-[11px] text-gray-500">
            Seus dados serão compartilhados apenas com este profissional.
          </p>
        </form>
      </div>
    </div>
  );
}
