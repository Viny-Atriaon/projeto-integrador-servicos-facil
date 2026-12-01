import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sanitizeText } from '@/lib/security/sanitize';
import { geocodeCidade } from '@/lib/geocoding';
import { logger } from '@/lib/logger';
import { z } from 'zod';

const jobSchema = z.object({
  categoria_id: z.string().uuid(),
  titulo: z.string().trim().min(5).max(120),
  descricao: z.string().trim().min(20).max(5000),
  orcamento_min: z.number().min(1).nullable().optional(),
  orcamento_max: z.number().min(1).nullable().optional(),
  cidade: z.string().trim().min(2).max(80),
  estado: z.string().length(2).toUpperCase(),
  urgencia: z.enum(['urgente', 'esta_semana', 'flexivel']),
  prazo_dias: z.number().int().min(1).max(365).default(7),
}).refine(
  (d) => {
    if (d.orcamento_min != null && d.orcamento_max != null) {
      return d.orcamento_min <= d.orcamento_max;
    }
    return true;
  },
  { message: 'Orçamento mínimo deve ser menor ou igual ao máximo', path: ['orcamento_max'] }
);

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = jobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message ?? 'Validação' }, { status: 400 });
  }
  const data = parsed.data;

  const geo = await geocodeCidade(data.cidade, data.estado);

  const { data: job, error } = await supabase
    .from('jobs')
    .insert({
      cliente_id: user.id,
      categoria_id: data.categoria_id,
      titulo: sanitizeText(data.titulo),
      descricao: sanitizeText(data.descricao),
      orcamento_min: data.orcamento_min,
      orcamento_max: data.orcamento_max,
      cidade: data.cidade,
      estado: data.estado,
      latitude: geo?.latitude ?? null,
      longitude: geo?.longitude ?? null,
      urgencia: data.urgencia,
      prazo_dias: data.prazo_dias,
    })
    .select('id')
    .single();

  if (error) {
    logger.error('[API] /jobs error', { code: error.code, message: error.message });
    return NextResponse.json({ error: 'Erro ao criar' }, { status: 500 });
  }

  return NextResponse.json({ id: job.id }, { status: 201 });
}
