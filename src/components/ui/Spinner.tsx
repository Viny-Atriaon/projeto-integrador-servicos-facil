import { Loader2 } from 'lucide-react';

export function Spinner({ label = 'Carregando...' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-gray-500">
      <Loader2 className="h-8 w-8 animate-spin text-accent-500" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

/** Skeleton de grid de cards (busca, listagens) */
export function CardGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-gray-200/60 bg-white shadow-sm">
          <div className="h-20 skeleton rounded-none" />
          <div className="space-y-3 p-5">
            <div className="-mt-12 h-16 w-16 skeleton rounded-2xl border-4 border-white" />
            <div className="h-4 w-2/3 skeleton" />
            <div className="h-3 w-1/3 skeleton" />
            <div className="h-3 w-full skeleton" />
            <div className="h-3 w-4/5 skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}
