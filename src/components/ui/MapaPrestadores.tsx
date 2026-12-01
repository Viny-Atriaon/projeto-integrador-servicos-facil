'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix do problema de ícones do Leaflet com webpack (hack conhecido sem tipo oficial)
delete (L.Icon.Default.prototype as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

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

export function MapaPrestadores({ pins, centro, raio, height = '500px', zoom = 13 }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Centro inicial: GPS, primeiro pin, ou Corumbá-MS default
    const defaultCenter: [number, number] = centro
      ? [centro.lat, centro.lng]
      : pins[0]
      ? [pins[0].latitude, pins[0].longitude]
      : [-19.0094, -57.6539]; // Corumbá

    // Cria mapa apenas uma vez
    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current, {
        center: defaultCenter,
        zoom,
        zoomControl: true,
        scrollWheelZoom: true,
      });

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(mapRef.current);
    } else {
      mapRef.current.setView(defaultCenter, zoom);
    }

    const map = mapRef.current;

    // Limpa layers antigos (exceto tiles)
    map.eachLayer((layer) => {
      if (!(layer instanceof L.TileLayer)) map.removeLayer(layer);
    });

    // Marcador do usuário (centro)
    if (centro) {
      const userIcon = L.divIcon({
        html: `<div style="background:#2ecc71;width:18px;height:18px;border-radius:50%;border:3px solid white;box-shadow:0 0 0 3px rgba(46,204,113,.3);"></div>`,
        className: '',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      L.marker([centro.lat, centro.lng], { icon: userIcon })
        .addTo(map)
        .bindPopup('<strong>Você está aqui</strong>');

      if (raio) {
        L.circle([centro.lat, centro.lng], {
          radius: raio * 1000,
          fillColor: '#2ecc71',
          fillOpacity: 0.08,
          color: '#2ecc71',
          weight: 1.5,
        }).addTo(map);
      }
    }

    // Pins dos prestadores
    pins.forEach((p) => {
      const color = p.destaque ? '#fbbf24' : p.verificado ? '#3b82f6' : '#1a3c5e';
      const icon = L.divIcon({
        html: `
          <div style="
            background:${color};
            width:36px;height:36px;border-radius:50% 50% 50% 0;
            transform:rotate(-45deg);
            border:3px solid white;
            box-shadow:0 2px 8px rgba(0,0,0,.3);
            display:flex;align-items:center;justify-content:center;
            cursor:pointer;
          ">
            <span style="transform:rotate(45deg);font-size:16px;line-height:1;">
              ${p.categoria_emoji ?? '📍'}
            </span>
          </div>`,
        className: '',
        iconSize: [40, 40],
        iconAnchor: [20, 40],
        popupAnchor: [0, -38],
      });

      const dist = p.distancia_km !== undefined ? `<br/><small>${p.distancia_km} km de você</small>` : '';
      L.marker([p.latitude, p.longitude], { icon })
        .addTo(map)
        .bindPopup(`
          <div style="min-width:180px">
            <strong style="font-size:14px">${p.nome_exibicao}</strong>
            <br/><small>${p.categoria_emoji ?? ''} ${p.categoria_nome}</small>
            ${dist}
            <br/><a href="/prestador/${p.slug}" style="color:#2ecc71;font-weight:600;font-size:12px">Ver perfil →</a>
          </div>
        `);
    });

    // Ajusta zoom para mostrar todos os pins
    if (pins.length > 0 && !centro) {
      const group = L.featureGroup(
        pins.map((p) => L.marker([p.latitude, p.longitude]))
      );
      map.fitBounds(group.getBounds().pad(0.2));
    }

    return () => {
      // Cleanup ao desmontar
    };
  }, [pins, centro, raio, zoom]);

  // Cleanup completo só no unmount final
  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return <div ref={containerRef} style={{ height, width: '100%', borderRadius: '12px' }} />;
}
