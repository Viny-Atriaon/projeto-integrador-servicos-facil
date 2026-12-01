import { BadgeCheck } from 'lucide-react';

interface Props {
  size?: 'xs' | 'sm' | 'md';
  label?: boolean;
}

export function SeloVerificado({ size = 'sm', label = false }: Props) {
  const sizes = {
    xs: { icon: 'h-3 w-3',     text: 'text-[10px]', padding: 'px-1.5 py-0.5' },
    sm: { icon: 'h-3.5 w-3.5', text: 'text-xs',     padding: 'px-2 py-0.5'   },
    md: { icon: 'h-4 w-4',     text: 'text-sm',     padding: 'px-2.5 py-1'   },
  };
  const s = sizes[size];

  if (!label) {
    return (
      <span className={`inline-flex items-center justify-center rounded-full bg-blue-600 ${s.padding}`} title="Verificado">
        <BadgeCheck className={`${s.icon} text-white`} />
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-blue-50 font-bold text-blue-700 ring-1 ring-blue-200 ${s.padding} ${s.text}`}>
      <BadgeCheck className={s.icon} /> Verificado
    </span>
  );
}
