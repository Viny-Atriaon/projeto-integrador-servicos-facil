import { RatingStars } from './RatingStars';
import { ThumbsUp, ThumbsDown, MessageSquareReply } from 'lucide-react';

interface Avaliacao {
  id: string;
  nome_avaliador: string;
  nota: number;
  titulo: string | null;
  comentario: string | null;
  servico_realizado: string | null;
  recomenda: boolean | null;
  created_at: string;
  resposta_prestador: string | null;
  resposta_em: string | null;
}

export function AvaliacoesList({ avaliacoes }: { avaliacoes: Avaliacao[] }) {
  if (avaliacoes.length === 0) {
    return (
      <p className="rounded-lg bg-gray-50 p-6 text-center text-sm text-gray-500">
        Ainda não há avaliações. Seja o primeiro!
      </p>
    );
  }

  return (
    <ul className="space-y-4">
      {avaliacoes.map((a) => (
        <li key={a.id} className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-bold text-gray-900">{a.nome_avaliador}</p>
              <div className="mt-1 flex items-center gap-2">
                <RatingStars rating={a.nota} size="sm" showNumber={false} />
                {a.recomenda !== null && (
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    a.recomenda ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {a.recomenda ? <ThumbsUp className="h-3 w-3" /> : <ThumbsDown className="h-3 w-3" />}
                    {a.recomenda ? 'Recomenda' : 'Não recomenda'}
                  </span>
                )}
              </div>
            </div>
            <time className="text-xs text-gray-500">
              {new Date(a.created_at).toLocaleDateString('pt-BR')}
            </time>
          </div>

          {a.titulo && <h4 className="mt-3 font-semibold text-gray-900">{a.titulo}</h4>}
          {a.servico_realizado && (
            <p className="mt-1 text-xs text-gray-500">Serviço: {a.servico_realizado}</p>
          )}
          {a.comentario && (
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-700">
              {a.comentario}
            </p>
          )}

          {a.resposta_prestador && (
            <div className="mt-3 rounded-lg border border-accent-200 bg-accent-50 p-3">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-accent-700">
                <MessageSquareReply className="h-3 w-3" /> Resposta do profissional
              </p>
              <p className="mt-1 text-sm text-gray-700">{a.resposta_prestador}</p>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
