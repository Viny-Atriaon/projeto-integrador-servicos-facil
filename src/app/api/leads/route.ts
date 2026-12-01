import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sanitizeText } from '@/lib/security/sanitize';
import { logger } from '@/lib/logger';
import { z } from 'zod';

const leadSchema = z.object({
  prestador_id: z.string().uuid(),
  nome: z.string().trim().min(2).max(120),
  telefone: z.string().transform((s) => s.replace(/\D/g, '')).pipe(z.string().regex(/^[0-9]{10,13}$/)),
  email: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().toLowerCase().email().max(255).optional()
  ),
  descricao: z.string().trim().min(10).max(2000),
  urgencia: z.enum(['urgente', 'esta_semana', 'flexivel']).optional(),
  orcamento_estimado: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().max(50).optional()
  ),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'JSON inválido' }, { status: 400 }); }

  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message ?? 'Validação' }, { status: 400 });
  }
  const data = parsed.data;
  const supabase = await createClient();

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '0.0.0.0';
  const ipHash = await sha256(ip + (process.env.IP_HASH_SALT ?? 'salt'));

  const { error } = await supabase.from('leads').insert({
    prestador_id: data.prestador_id,
    nome: sanitizeText(data.nome),
    telefone: data.telefone,
    email: data.email ?? null,
    descricao: sanitizeText(data.descricao),
    urgencia: data.urgencia ?? null,
    orcamento_estimado: data.orcamento_estimado ? sanitizeText(data.orcamento_estimado) : null,
    ip_hash: ipHash,
  });

  if (error) {
    // 23505 = unique_violation → lead duplicado no mesmo dia
    if (error.code === '23505') {
      return NextResponse.json(
        { error: 'Você já enviou uma solicitação para este profissional hoje. Aguarde até amanhã.' },
        { status: 409 }
      );
    }
    logger.error('[API] /leads error', { code: error.code, message: error.message });
    return NextResponse.json({ error: 'Erro ao enviar' }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
