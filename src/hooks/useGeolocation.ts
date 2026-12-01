'use client';

import { useState, useEffect, useCallback } from 'react';

export interface GeoPosition {
  lat: number;
  lng: number;
  accuracy?: number;
}

type PermStatus = PermissionState | 'unknown';

export function useGeolocation(askOnMount = false) {
  const [position, setPosition] = useState<GeoPosition | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [permission, setPermission] = useState<PermStatus>('unknown');

  // Verifica status da permissão sem pedir (com cleanup do listener)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions) return;

    let permRef: PermissionStatus | null = null;
    const onChange = () => {
      if (permRef) setPermission(permRef.state);
    };

    navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((p) => {
        permRef = p;
        setPermission(p.state);
        p.addEventListener('change', onChange);
      })
      .catch(() => {
        /* navegador sem Permissions API — ignora */
      });

    return () => {
      permRef?.removeEventListener('change', onChange);
    };
  }, []);

  const request = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Geolocalização não suportada pelo navegador');
      return;
    }
    setLoading(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setPermission('granted');
        setLoading(false);
      },
      (err) => {
        setError(
          err.code === err.PERMISSION_DENIED
            ? 'Permissão negada'
            : 'Não foi possível obter sua localização'
        );
        if (err.code === err.PERMISSION_DENIED) setPermission('denied');
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 }
    );
  }, []);

  useEffect(() => {
    if (askOnMount && permission === 'granted') request();
  }, [askOnMount, permission, request]);

  return { position, error, loading, permission, request };
}
