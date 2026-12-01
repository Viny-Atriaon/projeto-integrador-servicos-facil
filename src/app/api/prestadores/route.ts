import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { prestadorSchema, buscaSchema } from '@/lib/validations/schemas';
import { sanitizeText } from '@/lib/security/sanitize';
import { geocodeCidade } from '@/lib/geocoding';
import { logger } from '@/lib/logger';
import { requestIdDe, tratarErro } from '@/lib/api/erros';
import type { TablesInsert } from '@/types/database';

/**
 * GET /api/prestadores — Listagem pública com filtros
 * Não exige auth, mas é rate-limited via middleware
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const parsed = buscaSchema.safeParse(Object.fromEntries(searchParams));

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Parâmetros inválidos', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { categoria, cidade, q, page } = parsed.data;
  const PER_PAGE = 24;
  const supabase = await createClient();

  const { data, error } = await supabase.rpc('listar_prestadores_aleatorio', {
    p_categoria_slug: categoria,
    p_cidade: cidade,
    p_busca: q,
    p_limit: PER_PAGE,
    p_offset: (page - 1) * PER_PAGE,
  });

  if (error) {
    logger.error('[API] /prestadores GET error', { message: error.message });
    return NextResponse.json({ error: 'Erro ao buscar prestadores' }, { status: 500 });
  }

  return NextResponse.json({ data, page, perPage: PER_PAGE });
}

/**
 * POST /api/prestadores — Cria novo anúncio
 * Requer auth + validação rigorosa
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }

  // Garante que o usuário tem role 'prestador' para satisfazer a RLS de INSERT.
  // Usuários criados com role 'cliente' são promovidos automaticamente ao criar
  // o primeiro anúncio. SUPER_ADMIN e roles superiores não são alterados.
  const admin = createAdminClient();
  await admin
    .from('profiles')
    .update({ role: 'prestador' })
    .eq('id', user.id)
    .eq('role', 'cliente');

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }

  const parsed = prestadorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validação falhou', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;

  // Geocoding automático por cidade+estado
  const geo = await geocodeCidade(input.cidade, input.estado);

  const payload: TablesInsert<'prestadores'> = {
    ...input,
    user_id: user.id,
    nome_exibicao: sanitizeText(input.nome_exibicao),
    descricao: sanitizeText(input.descricao),
    servicos: input.servicos.map(sanitizeText),
    horario_atendimento: input.horario_atendimento ? sanitizeText(input.horario_atendimento) : null,
    latitude: geo?.latitude ?? null,
    longitude: geo?.longitude ?? null,
    status: 'pendente',
    // slug vazio → trigger SQL `generate_prestador_slug` gera com unicidade garantida
    slug: '',
  };

  const { data, error } = await supabase
    .from('prestadores')
    .insert(payload)
    .select('id, slug')
    .single();

  if (error) {
    logger.error('[API] /prestadores POST error', { code: error.code, message: error.message });
    // limite de anúncios do pacote (gatilho checar_limite_anuncios) → 403 PLANO_LIMITE_ATINGIDO
    if (error.code === 'P0001') return tratarErro(error, requestIdDe(req), { rota: 'POST /api/prestadores' });
    if (error.code === '23505') {
      return NextResponse.json(
        { error: 'Você já tem um anúncio nessa categoria' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: 'Erro ao criar anúncio' }, { status: 500 });
  }

  return NextResponse.json({ data }, { status: 201 });
}
