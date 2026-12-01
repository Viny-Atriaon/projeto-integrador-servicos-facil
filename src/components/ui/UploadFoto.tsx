'use client';

import { useState, useRef } from 'react';
import { Upload, Loader2, X, Image as ImageIcon } from 'lucide-react';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

interface Props {
  bucket: 'avatars' | 'fotos' | 'logos-propostas';
  currentUrl?: string | null;
  onUpload: (url: string) => void;
  onRemove?: () => void;
  label?: string;
  aspectRatio?: 'square' | 'video';
  /** Define o redimensionamento no servidor (logo 512px / banner 1920px / foto 1280px) */
  preset?: 'logo' | 'banner' | 'foto';
}

export function UploadFoto({
  bucket,
  currentUrl,
  onUpload,
  onRemove,
  label = 'Carregar imagem',
  aspectRatio = 'square',
  preset,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    // Entrada generosa (15MB): o servidor otimiza/comprime para WebP
    const maxSize = 15 * 1024 * 1024;
    if (file.size > maxSize) {
      setError('Imagem muito grande (máx 15MB)');
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      setError('Apenas JPG, PNG, WebP, GIF');
      return;
    }

    setLoading(true);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('bucket', bucket);
    if (preset) fd.append('preset', preset);

    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    setLoading(false);

    const data = await res.json();
    if (!res.ok) {
      setError(mensagemDeErro(data, 'Erro no upload'));
      return;
    }
    onUpload(data.url);
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />

      {currentUrl ? (
        <div className="relative inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={currentUrl}
            alt=""
            className={`${aspectRatio === 'square' ? 'aspect-square' : 'aspect-video'} w-32 rounded-xl border-2 border-gray-200 object-cover`}
          />
          <div className="absolute -right-2 -top-2 flex gap-1">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-full bg-brand-500 p-1.5 text-white shadow-md hover:bg-brand-600"
              title="Trocar"
            >
              <Upload className="h-3 w-3" />
            </button>
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                className="rounded-full bg-red-500 p-1.5 text-white shadow-md hover:bg-red-600"
                title="Remover"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={loading}
          className={`flex ${aspectRatio === 'square' ? 'h-32 w-32' : 'h-24 w-44'} flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 text-gray-500 transition hover:border-accent-400 hover:bg-accent-50 hover:text-accent-500 disabled:opacity-50`}
        >
          {loading ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            <>
              <ImageIcon className="h-6 w-6" />
              <span className="text-xs font-semibold">{label}</span>
            </>
          )}
        </button>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
