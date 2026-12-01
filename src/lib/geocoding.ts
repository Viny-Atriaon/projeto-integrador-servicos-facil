/**
 * Geocoding usando Nominatim (OpenStreetMap)
 * Rate limit público: 1 req/segundo
 * https://nominatim.org/release-docs/develop/api/Search/
 */

export interface GeoResult {
  latitude: number;
  longitude: number;
  display: string;
}

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
}

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

export async function geocodeEndereco(query: string): Promise<GeoResult | null> {
  if (!query || query.trim().length < 3) return null;

  try {
    const params = new URLSearchParams({
      q: query,
      format: 'json',
      countrycodes: 'br',
      limit: '1',
      addressdetails: '0',
    });

    const res = await fetch(`${NOMINATIM_URL}?${params}`, {
      headers: {
        // Boa prática do Nominatim: identificar o app
        'User-Agent': 'ServicosFacil/1.0 (contato@servicosfacil.com.br)',
      },
      next: { revalidate: 86400 }, // cache 24h
    });

    if (!res.ok) return null;
    const data = (await res.json()) as NominatimResult[];
    const first = data?.[0];
    if (!first) return null;

    return {
      latitude: parseFloat(first.lat),
      longitude: parseFloat(first.lon),
      display: first.display_name,
    };
  } catch (e) {
    console.error('[geocoding]', e);
    return null;
  }
}

/**
 * Geocoding aproximado por cidade + estado
 */
export async function geocodeCidade(cidade: string, estado: string): Promise<GeoResult | null> {
  return geocodeEndereco(`${cidade}, ${estado}, Brazil`);
}
