'use client';

import { useState, useRef } from 'react';
import { Video, Loader2, X } from 'lucide-react';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

const MAX_MB = 50;
const TIPOS = ['video/mp4', 'video/webm', 'video/quicktime'];

interface Props {
  currentUrl?: string | null;
  onUpload: (url: string) => void;
  onRemove?: () => void;
}

/** Upload de vídeo curto (depoimento / serviço) — máx 50MB, MP4/WebM/MOV */
export function UploadVideo({ currentUrl, onUpload, onRemove }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    if (!TIPOS.includes(file.type)) {
      setError('Apenas vídeos MP4, WebM ou MOV');
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`Vídeo muito grande (máx ${MAX_MB}MB)`);
      return;
    }
    setLoading(true);
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/upload/video', { method: 'POST', body: fd });
    setLoading(false);
    const data = await res.json();
    if (!res.ok) {
      setError(mensagemDeErro(data, 'Erro no upload do vídeo'));
      return;
    }
    onUpload(data.url);
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />

      {currentUrl ? (
        <div className="relative inline-block">
          <video
            src={currentUrl}
            controls
            preload="metadata"
            className="w-56 rounded-xl border-2 border-gray-200"
          />
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="absolute -right-2 -top-2 rounded-full bg-red-500 p-1.5 text-white shadow-md hover:bg-red-600"
              title="Remover vídeo"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={loading}
          className="flex h-24 w-56 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 text-gray-500 transition hover:border-accent-400 hover:bg-accent-50 hover:text-accent-500 disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            <>
              <Video className="h-6 w-6" />
              <span className="text-xs font-semibold">Enviar vídeo</span>
            </>
          )}
        </button>
      )}

      <p className="text-[11px] text-gray-500">MP4, WebM ou MOV · até {MAX_MB}MB</p>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
