import { Users, Briefcase, MapPin, ShieldCheck } from 'lucide-react';

interface Props {
  total: number;
  categorias: number;
  cidades: number;
}

export function StatsBar({ total, categorias, cidades }: Props) {
  const stats = [
    { icon: Users,       value: total > 0 ? `${total.toLocaleString('pt-BR')}+` : '0', label: 'Profissionais', color: 'text-brand-300' },
    { icon: Briefcase,   value: categorias,  label: 'Categorias',    color: 'text-accent-300' },
    { icon: MapPin,      value: cidades > 0 ? `${cidades}+` : '0',   label: 'Cidades',        color: 'text-teal-300' },
    { icon: ShieldCheck, value: '100%',      label: 'Gratuito',      color: 'text-amber-300' },
  ];

  return (
    <div className="border-b border-brand-800/60 bg-brand-800">
      <div className="container grid grid-cols-2 gap-6 py-5 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="flex items-center justify-center gap-3 text-white">
            <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white/10 ${s.color}`}>
              <s.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-extrabold leading-none">{s.value}</p>
              <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-white/60">{s.label}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
