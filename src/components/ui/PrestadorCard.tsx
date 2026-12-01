import Link from 'next/link';
import Image from 'next/image';
import { memo } from 'react';
import { MapPin, MessageCircle, Sparkles, Star, BadgeCheck } from 'lucide-react';
import { RatingStars } from './RatingStars';
import { getCategoryGradient, getInitials } from '@/lib/constants/categorias';
import type { PrestadorCardData } from '@/types/domain';

interface Props {
  prestador: PrestadorCardData;
}

function PrestadorCardComponent({ prestador }: Props) {
  const initials  = getInitials(prestador.nome_exibicao);
  const gradient  = getCategoryGradient(prestador.categoria_nome);
  const hasRating = (prestador.rating ?? 0) > 0;

  return (
    <Link
      href={`/prestador/${prestador.slug}`}
      className={`group relative flex flex-col overflow-hidden rounded-2xl bg-white shadow-card transition-all duration-300
        hover:-translate-y-1 hover:shadow-card-lg
        ${prestador.is_patrocinado
          ? 'ring-2 ring-accent-400'
          : 'border border-gray-100 hover:border-brand-200'
        }`}
    >
      {/* Topo colorido com gradiente da categoria */}
      <div className={`relative h-20 bg-gradient-to-br ${gradient}`}>
        {/* Emoji categoria decorativo */}
        {prestador.categoria_emoji && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-5xl opacity-20 select-none">
            {prestador.categoria_emoji}
          </span>
        )}

        {/* Badge Patrocinado */}
        {prestador.is_patrocinado && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-accent-500 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-green">
            <Sparkles className="h-3 w-3" /> Patrocinado
          </span>
        )}

        {/* Badge Destaque (quando não patrocinado) */}
        {prestador.destaque && !prestador.is_patrocinado && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 shadow-sm">
            <Star className="h-3 w-3 fill-current" /> Destaque
          </span>
        )}
      </div>

      {/* Corpo do card */}
      <div className="relative flex-1 px-5 pb-4 pt-0">
        {/* Avatar sobreposto */}
        <div className="-mt-9 mb-3">
          {prestador.logo_url ? (
            <Image
              src={prestador.logo_url}
              alt={prestador.nome_exibicao}
              width={64}
              height={64}
              className="h-16 w-16 rounded-2xl border-4 border-white object-cover shadow-card-md"
            />
          ) : (
            <div className={`flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-gradient-to-br ${gradient} text-lg font-bold text-white shadow-card-md`}>
              {initials}
            </div>
          )}
        </div>

        {/* Nome + verificado */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <h3 className="text-base font-bold leading-tight text-gray-900 group-hover:text-brand-600 transition-colors">
            {prestador.nome_exibicao}
          </h3>
          {prestador.verificado && (
            <BadgeCheck className="h-4 w-4 flex-shrink-0 text-brand-500" strokeWidth={2} />
          )}
        </div>

        {/* Categoria */}
        <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-gray-500">
          <span>{prestador.categoria_emoji}</span>
          <span>{prestador.categoria_nome}</span>
        </p>

        {/* Rating */}
        {hasRating && (
          <div className="mt-2">
            <RatingStars
              rating={prestador.rating ?? 0}
              total={prestador.total_avaliacoes}
              size="sm"
            />
          </div>
        )}

        {/* Descrição */}
        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-gray-500">
          {prestador.descricao}
        </p>
      </div>

      {/* Rodapé */}
      <div className="flex items-center justify-between border-t border-gray-100 px-5 py-3">
        <span className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
          <MapPin className="h-3.5 w-3.5 text-brand-400" />
          {prestador.cidade}/{prestador.estado}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-green transition group-hover:bg-accent-600">
          <MessageCircle className="h-3.5 w-3.5" /> Ver perfil
        </span>
      </div>
    </Link>
  );
}

/** Memoizado: re-renderiza só se o prestador mudar */
export const PrestadorCard = memo(PrestadorCardComponent);
