import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { logoPropostaSchema } from '@/lib/validations/orcamentos';
import { sanitizeText } from '@/lib/security/sanitize';
import { logger } from '@/lib/logger';
import type { Database } from '@/types/database';

type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

export async function PATCH(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  const bloqueio = await bloqueioDePacote(user.id, 'orcamentos.ativo');
  if (bloqueio) return bloqueio;

  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }

  const parsed = logoPropostaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message ?? 'Dados inválidos' }, { status: 422 });
  }

  const d = parsed.data;
  const update: ProfileUpdate = {
    logo_proposta_url: d.logo_proposta_url ?? null,
    empresa_nome:      d.empresa_nome      ? sanitizeText(d.empresa_nome)      : null,
    empresa_cnpj:      d.empresa_cnpj      ? sanitizeText(d.empresa_cnpj)      : null,
    empresa_endereco:  d.empresa_endereco  ? sanitizeText(d.empresa_endereco)  : null,
  };

  const { error } = await supabase
    .from('profiles')
    .update(update)
    .eq('id', user.id);

  if (error) {
    logger.error('[perfil:logo-proposta]', { message: error.message, code: error.code });
    return NextResponse.json({ error: 'Erro ao salvar' }, { status: 500 });
  }

  // Sincroniza logo_url em todos os anúncios do usuário (silencioso — não bloqueia resposta)
  if (d.logo_proposta_url !== undefined) {
    await supabase
      .from('prestadores')
      .update({ logo_url: d.logo_proposta_url ?? null })
      .eq('user_id', user.id)
      .then(({ error: e }) => {
        if (e) logger.warn('[perfil:logo-proposta] sync prestadores', { message: e.message });
      });
  }

  return NextResponse.json({ ok: true });
}
