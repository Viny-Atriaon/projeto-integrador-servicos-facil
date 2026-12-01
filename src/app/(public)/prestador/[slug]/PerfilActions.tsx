'use client';

import { useState } from 'react';
import { MessageCircle, FileText, Star } from 'lucide-react';
import { LeadForm } from '@/components/ui/LeadForm';
import { AvaliacaoForm } from '@/components/ui/AvaliacaoForm';
import { FavoritoButton } from '@/components/ui/FavoritoButton';

interface Props {
  prestadorId: string;
  prestadorNome: string;
  wppLink: string;
  isLogged: boolean;
  isFavorito: boolean;
}

export function PerfilActions({ prestadorId, prestadorNome, wppLink, isLogged, isFavorito }: Props) {
  const [leadOpen, setLeadOpen] = useState(false);
  const [avalOpen, setAvalOpen] = useState(false);

  return (
    <>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <a
          href={wppLink}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 rounded-xl bg-[#25d366] py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#1ebe5d]"
        >
          <MessageCircle className="h-4 w-4" /> WhatsApp
        </a>
        <button
          onClick={() => setLeadOpen(true)}
          className="flex items-center justify-center gap-2 rounded-xl bg-brand-500 py-3 text-sm font-bold text-white shadow-md transition hover:bg-brand-600"
        >
          <FileText className="h-4 w-4" /> Pedir orçamento
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <button
          onClick={() => setAvalOpen(true)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-accent-500"
        >
          <Star className="h-4 w-4" /> Avaliar
        </button>
        <FavoritoButton prestadorId={prestadorId} initialFavorito={isFavorito} isLogged={isLogged} />
      </div>

      {leadOpen && (
        <LeadForm prestadorId={prestadorId} prestadorNome={prestadorNome} onClose={() => setLeadOpen(false)} />
      )}
      {avalOpen && <AvaliacaoForm prestadorId={prestadorId} onClose={() => setAvalOpen(false)} />}
    </>
  );
}
