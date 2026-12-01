'use client';

import nextDynamic from 'next/dynamic';

interface Pin {
  id: string;
  slug: string;
  nome_exibicao: string;
  latitude: number;
  longitude: number;
  categoria_nome: string;
  categoria_emoji: string | null;
  verificado: boolean;
  destaque: boolean;
  distancia_km?: number;
}

interface Props {
  pins: Pin[];
  centro?: { lat: number; lng: number } | null;
  raio?: number;
  height?: string;
  zoom?: number;
}

const MapaPrestadoresDynamic = nextDynamic(
  () => import('./MapaPrestadores').then((m) => m.MapaPrestadores),
  { ssr: false }
);

export function MapaPrestadoresLazy(props: Props) {
  return <MapaPrestadoresDynamic {...props} />;
}
