import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sanitizeText } from '@/lib/security/sanitize';
import { logger } from '@/lib/logger';
import { z } from 'zod';

const avaliacaoSchema = z.object({
  prestador_id: z.string().uuid(),
  nome_avaliador: z.string().trim().min(2).max(120),
  nota: z.number().int().min(1).max(5),
  titulo: z.string().trim().max(80).optional(),
  comentario: z.string().trim().max(1000).optional(),
  servico_realizado: z.string().trim().max(120).optional(),
  qualidade_estrelas: z.number().int().min(0).max(5).optional(),
  tempo_resposta_estrelas: z.number().int().min(0).max(5).optional(),
  preco_estrelas: z.number().int().min(0).max(5).optional(),
  recomenda: z.boolean(),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'JSON inválido' }, { status: 400 }); }

  const parsed = avaliacaoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message ?? 'Validação' }, { status: 400 });
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Hash do IP para evitar duplicados anônimos
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '0.0.0.0';
  const ipHash = await sha256(ip + (process.env.IP_HASH_SALT ?? 'salt'));

  const { error } = await supabase.from('avaliacoes').insert({
    prestador_id: data.prestador_id,
    avaliador_id: user?.id ?? null,
    nome_avaliador: sanitizeText(data.nome_avaliador),
    nota: data.nota,
    titulo: data.titulo ? sanitizeText(data.titulo) : null,
    comentario: data.comentario ? sanitizeText(data.comentario) : null,
    servico_realizado: data.servico_realizado ? sanitizeText(data.servico_realizado) : null,
    qualidade_estrelas: data.qualidade_estrelas || null,
    tempo_resposta_estrelas: data.tempo_resposta_estrelas || null,
    preco_estrelas: data.preco_estrelas || null,
    recomenda: data.recomenda,
    ip_hash: ipHash,
    aprovado: false, // moderação manual
  });

  if (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'Você já avaliou esse profissional' }, { status: 409 });
    logger.error('[API] /avaliacoes error', { code: error.code, message: error.message });
    return NextResponse.json({ error: 'Erro ao enviar' }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
