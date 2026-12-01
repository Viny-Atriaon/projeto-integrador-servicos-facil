import { Star } from 'lucide-react';

interface Props {
  rating: number;
  total?: number;
  size?: 'sm' | 'md' | 'lg';
  showNumber?: boolean;
}

export function RatingStars({ rating, total, size = 'sm', showNumber = true }: Props) {
  const sizes = {
    sm: 'h-3.5 w-3.5',
    md: 'h-4 w-4',
    lg: 'h-5 w-5',
  };

  return (
    <span className="inline-flex items-center gap-1">
      <span className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            className={`${sizes[size]} ${n <= Math.round(rating) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`}
          />
        ))}
      </span>
      {showNumber && rating > 0 && (
        <span className="text-xs font-semibold text-gray-700">
          {rating.toFixed(1)}
          {total !== undefined && <span className="ml-0.5 font-normal text-gray-500">({total})</span>}
        </span>
      )}
    </span>
  );
}
