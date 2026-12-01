'use client';

import { useState, useRef, useEffect } from 'react';

/**
 * Seletor de ícones (emoji) para os diferenciais.
 * Lista curada com ícones úteis para prestadores de serviço.
 */
const ICONES = [
  '✅', '⭐', '🏆', '💎', '🚀', '⚡', '🔥', '💪', '👍', '🎯',
  '🛠️', '🔧', '🔨', '🧰', '⚙️', '🪛', '🧱', '🪚', '📏', '🧪',
  '🏠', '🏗️', '🚪', '🪟', '🛋️', '🛁', '🚿', '💡', '🔌', '🪜',
  '🧹', '🧼', '🧽', '🪣', '♻️', '🌿', '💧', '🎨', '🖌️', '🪴',
  '🤝', '🛡️', '🔒', '🕒', '⏱️', '📅', '💰', '🏷️', '💳', '🧾',
  '📞', '📱', '💬', '📍', '🗺️', '🚚', '📦', '🧑‍🔧', '👷', '🏅',
];

export function IconePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (icone: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const fora = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-11 w-full items-center justify-center rounded-lg border-2 border-gray-200 bg-white text-2xl transition hover:border-accent-400"
        title="Escolher ícone"
        aria-label="Escolher ícone"
      >
        {value || '✨'}
      </button>

      {open && (
        <div className="absolute left-0 top-full z-30 mt-1 w-64 rounded-xl border border-gray-200 bg-white p-2 shadow-xl">
          <div className="grid max-h-56 grid-cols-7 gap-1 overflow-y-auto">
            {ICONES.map((ic) => (
              <button
                key={ic}
                type="button"
                onClick={() => {
                  onChange(ic);
                  setOpen(false);
                }}
                className={`flex h-8 w-8 items-center justify-center rounded-md text-lg transition hover:bg-accent-100 ${
                  value === ic ? 'bg-accent-200 ring-2 ring-accent-400' : ''
                }`}
              >
                {ic}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
