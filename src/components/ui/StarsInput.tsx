'use client';

import { Star } from 'lucide-react';
import { useState } from 'react';

export function StarsInput({
  value,
  onChange,
  size = 'md',
}: {
  value: number;
  onChange: (n: number) => void;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [hover, setHover] = useState(0);
  const sizes = { sm: 'h-5 w-5', md: 'h-7 w-7', lg: 'h-9 w-9' };

  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => {
        const active = (hover || value) >= n;
        return (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            onMouseEnter={() => setHover(n)}
            onMouseLeave={() => setHover(0)}
            className="transition hover:scale-110"
            aria-label={`${n} estrelas`}
          >
            <Star
              className={`${sizes[size]} transition ${
                active ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
