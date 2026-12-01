/**
 * Acesso administrativo (ADR-009): papel no banco + MFA verificado na sessão.
 *
 *   página/layout:   await exigirAdminPagina('admin' | 'super_admin', '/caminho/atual')   → redirect
 *   API:             const r = await exigirAdminApi('super_admin'); if ('resposta' in r) return r.resposta;
 *   server action:   await exigirAdminAcao('admin')                                        → lança ErroApp
 *
 * Papel vem de `profiles.role` (super_admin é dado por operação, não por cadastro). Sem MFA (aal2) a
 * pessoa é mandada para /seguranca/mfa; o banco também recusa (is_admin exige aal2 — migration 021).
 */
import 'server-only';
import { redirect } from 'next/navigation';
import type { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ErroApp, requestIdAtual, respostaErro } from '@/lib/api/erros';

export type PapelAdmin = 'admin' | 'super_admin';

type Resultado =
  | { ok: true; userId: string; papel: PapelAdmin }
  | { ok: false; motivo: 'sem_sessao' | 'sem_papel' | 'sem_mfa' };

async function avaliar(minimo: PapelAdmin): Promise<Resultado> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, motivo: 'sem_sessao' };

  const { data: perfil } = await supabase.from('profiles').select('role, deleted_at').eq('id', user.id).single();
  const papel = String(perfil?.role ?? '');
  const temPapel = perfil && !perfil.deleted_at && (papel === 'super_admin' || (minimo === 'admin' && papel === 'admin'));
  if (!temPapel) return { ok: false, motivo: 'sem_papel' };

  const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (nivel?.currentLevel !== 'aal2') return { ok: false, motivo: 'sem_mfa' };

  return { ok: true, userId: user.id, papel: papel as PapelAdmin };
}

export async function exigirAdminPagina(minimo: PapelAdmin, caminhoAtual: string) {
  const r = await avaliar(minimo);
  if (r.ok) return r;
  if (r.motivo === 'sem_sessao') redirect(`/login?next=${encodeURIComponent(caminhoAtual)}`);
  if (r.motivo === 'sem_mfa') redirect(`/seguranca/mfa?next=${encodeURIComponent(caminhoAtual)}`);
  redirect('/dashboard');
}

export async function exigirAdminApi(
  minimo: PapelAdmin,
): Promise<{ userId: string; papel: PapelAdmin } | { resposta: NextResponse }> {
  const r = await avaliar(minimo);
  if (r.ok) return { userId: r.userId, papel: r.papel };
  const requestId = await requestIdAtual();
  if (r.motivo === 'sem_sessao') return { resposta: respostaErro('NAO_AUTENTICADO', 'Faça login para continuar.', requestId) };
  if (r.motivo === 'sem_mfa') {
    return { resposta: respostaErro('MFA_OBRIGATORIO', 'Confirme o código do seu app autenticador para continuar.', requestId) };
  }
  return { resposta: respostaErro('ACESSO_NEGADO', 'Acesso negado.', requestId) };
}

/** Para server action: ação é endpoint público por baixo, então confere de novo aqui. */
export async function exigirAdminAcao(minimo: PapelAdmin) {
  const r = await avaliar(minimo);
  if (r.ok) return r;
  if (r.motivo === 'sem_mfa') throw new ErroApp('MFA_OBRIGATORIO', 'Confirme o código do seu app autenticador.');
  throw new ErroApp(r.motivo === 'sem_sessao' ? 'NAO_AUTENTICADO' : 'ACESSO_NEGADO', 'Acesso negado.');
}
