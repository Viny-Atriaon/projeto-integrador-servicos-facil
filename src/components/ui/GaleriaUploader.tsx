'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { UploadFoto } from './UploadFoto';
import { X, GripVertical } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface Foto {
  id: string;
  url: string;
  legenda: string | null;
  ordem: number;
}

export function GaleriaUploader({
  prestadorId,
  fotosIniciais,
}: {
  prestadorId: string;
  fotosIniciais: Foto[];
}) {
  const router = useRouter();
  const [fotos, setFotos] = useState<Foto[]>(fotosIniciais);
  const addAbortRef = useRef<AbortController | null>(null);

  useEffect(() => () => { addAbortRef.current?.abort(); }, []);

  async function addFoto(url: string) {
    addAbortRef.current?.abort();
    const ctrl = new AbortController();
    addAbortRef.current = ctrl;
    try {
      const res = await fetch('/api/fotos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prestador_id: prestadorId, url, ordem: fotos.length }),
        signal: ctrl.signal,
      });
      if (res.ok) {
        const data = await res.json();
        setFotos((prev) => [...prev, data.foto]);
        router.refresh();
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        // Upload já aconteceu via UploadFoto — log silencioso (foto fica no storage mas não na lista)
        console.warn('[GaleriaUploader] addFoto falhou, foto pode ter sido enviada mas não registrada', err);
      }
    }
  }

  async function removeFoto(id: string) {
    try {
      await fetch(`/api/fotos/${id}`, { method: 'DELETE' });
      setFotos((prev) => prev.filter((f) => f.id !== id));
      router.refresh();
    } catch {
      // Falha silenciosa — RLS do Supabase impede deleção indevida de qualquer forma
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500">
        Adicione fotos dos seus trabalhos (máx 10, até 5MB cada).
      </p>
      <div className="flex flex-wrap gap-3">
        {fotos.map((f) => (
          <div key={f.id} className="relative">
            <Image
              src={f.url}
              alt=""
              width={96}
              height={96}
              className="h-24 w-24 rounded-lg border-2 border-gray-200 object-cover"
            />
            <button
              type="button"
              onClick={() => { if (confirm('Remover esta foto?')) removeFoto(f.id); }}
              className="absolute -right-2 -top-2 rounded-full bg-red-500 p-1 text-white shadow-md hover:bg-red-600"
              title="Remover"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
        {fotos.length < 10 && (
          <UploadFoto bucket="fotos" onUpload={addFoto} label="Adicionar" />
        )}
      </div>
    </div>
  );
}
