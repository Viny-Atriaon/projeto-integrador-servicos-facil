'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { StarsInput } from './StarsInput';
import { ThumbsUp, ThumbsDown, X } from 'lucide-react';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

export function AvaliacaoForm({
  prestadorId,
  onClose,
}: {
  prestadorId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    nome_avaliador: '',
    titulo: '',
    comentario: '',
    servico_realizado: '',
    nota: 0,
    qualidade_estrelas: 0,
    tempo_resposta_estrelas: 0,
    preco_estrelas: 0,
    recomenda: null as boolean | null,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => { abortRef.current?.abort(); }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (form.nota < 1) {
      setError('Dê uma nota geral (estrelas)');
      return;
    }
    if (form.nome_avaliador.trim().length < 2) {
      setError('Informe seu nome');
      return;
    }
    if (form.recomenda === null) {
      setError('Indica recomendar?');
      return;
    }

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setLoading(true);
    try {
      const res = await fetch('/api/avaliacoes', {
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
      onClose();
      router.refresh();
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError('Erro de conexão. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 p-5">
          <h2 className="text-xl font-bold text-gray-900">Avaliar profissional</h2>
          <button onClick={onClose} className="rounded-full p-1 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 p-5">
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Sua nota geral</label>
            <div className="mt-2"><StarsInput value={form.nota} onChange={(n) => setForm({ ...form, nota: n })} size="lg" /></div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="text-[10px] font-bold uppercase text-gray-600">Qualidade</label>
              <StarsInput value={form.qualidade_estrelas} onChange={(n) => setForm({ ...form, qualidade_estrelas: n })} size="sm" />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-gray-600">Resposta rápida</label>
              <StarsInput value={form.tempo_resposta_estrelas} onChange={(n) => setForm({ ...form, tempo_resposta_estrelas: n })} size="sm" />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-gray-600">Preço justo</label>
              <StarsInput value={form.preco_estrelas} onChange={(n) => setForm({ ...form, preco_estrelas: n })} size="sm" />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Seu nome</label>
            <input
              type="text" required maxLength={120}
              value={form.nome_avaliador}
              onChange={(e) => setForm({ ...form, nome_avaliador: e.target.value })}
              className="input mt-1" placeholder="Como devemos te chamar?"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Qual serviço foi feito?</label>
            <input
              type="text" maxLength={120}
              value={form.servico_realizado}
              onChange={(e) => setForm({ ...form, servico_realizado: e.target.value })}
              className="input mt-1" placeholder="Ex: Instalação de chuveiro"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Título da avaliação</label>
            <input
              type="text" maxLength={80}
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              className="input mt-1" placeholder="Ex: Profissional excelente"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Comentário</label>
            <textarea
              maxLength={1000} rows={3}
              value={form.comentario}
              onChange={(e) => setForm({ ...form, comentario: e.target.value })}
              className="input mt-1" placeholder="Conte sua experiência..."
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Você recomendaria?</label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setForm({ ...form, recomenda: true })}
                className={`flex items-center justify-center gap-2 rounded-lg border-2 px-3 py-3 text-sm font-bold transition ${
                  form.recomenda === true ? 'border-green-500 bg-green-50 text-green-700' : 'border-gray-200 text-gray-500'
                }`}
              >
                <ThumbsUp className="h-4 w-4" /> Sim, recomendo
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, recomenda: false })}
                className={`flex items-center justify-center gap-2 rounded-lg border-2 px-3 py-3 text-sm font-bold transition ${
                  form.recomenda === false ? 'border-red-500 bg-red-50 text-red-700' : 'border-gray-200 text-gray-500'
                }`}
              >
                <ThumbsDown className="h-4 w-4" /> Não recomendo
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
          )}

          <button type="submit" disabled={loading} className="btn-accent w-full py-3">
            {loading ? 'Enviando...' : 'Publicar avaliação'}
          </button>
          <p className="text-center text-[11px] text-gray-500">
            Sua avaliação passará por moderação antes de aparecer publicamente.
          </p>
        </form>
      </div>
    </div>
  );
}
