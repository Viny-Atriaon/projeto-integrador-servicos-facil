import type { MetadataRoute } from 'next';
import { createClient } from '@/lib/supabase/server';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://servicosfacil.com.br';
  const supabase = await createClient();

  const staticPages = [
    { url: `${baseUrl}/`, priority: 1.0, changeFrequency: 'daily' as const },
    { url: `${baseUrl}/buscar`, priority: 0.9, changeFrequency: 'daily' as const },
    { url: `${baseUrl}/cadastro`, priority: 0.7, changeFrequency: 'monthly' as const },
    { url: `${baseUrl}/termos`, priority: 0.3, changeFrequency: 'yearly' as const },
    { url: `${baseUrl}/privacidade`, priority: 0.3, changeFrequency: 'yearly' as const },
  ];

  const [{ data: prestadores }, { data: categorias }] = await Promise.all([
    supabase.from('prestadores').select('slug, updated_at').eq('status', 'ativo').is('deleted_at', null).limit(5000),
    supabase.from('categorias').select('slug').eq('ativo', true),
  ]);

  const prestadorPages = (prestadores ?? []).map((p) => ({
    url: `${baseUrl}/prestador/${p.slug}`,
    lastModified: new Date(p.updated_at),
    priority: 0.8,
    changeFrequency: 'weekly' as const,
  }));

  const categoriaPages = (categorias ?? []).map((c) => ({
    url: `${baseUrl}/buscar?categoria=${c.slug}`,
    priority: 0.7,
    changeFrequency: 'daily' as const,
  }));

  return [...staticPages, ...categoriaPages, ...prestadorPages];
}
