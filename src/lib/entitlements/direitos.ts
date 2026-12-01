/**
 * Direitos do prestador no servidor (ADR-004). A regra de "qual pacote vale agora" mora numa função
 * só, no banco (`direitos_do_usuario`): esta camada chama, guarda por pouco tempo e responde.
 *
 * Uso numa rota:
 *   const direitos = await exigirDireito(user.id, 'orcamentos.ativo');   // lança ErroApp 403
 *   await exigirLimite(user.id, 'anuncios.max', totalAtual);              // lança se já chegou no teto
 */
import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import type { NextResponse } from 'next/server';
import { ErroApp, requestIdAtual, tratarErro } from '@/lib/api/erros';
import { limiteDe, temDireito, type ChaveFuncionalidade, type Direitos } from './catalogo';

//dado quase estático com TTL ≤ 60 s e invalidação explícita na troca de assinatura.
const TTL_MS = 30_000;
const MAX_ENTRADAS = 5_000;
const cache = new Map<string, { direitos: Direitos; expira: number }>();

export async function getDireitos(userId: string): Promise<Direitos> {
  const agora = Date.now();
  const hit = cache.get(userId);
  if (hit && hit.expira > agora) return hit.direitos;

  const admin = createAdminClient();
  const { data, error } = await admin.rpc('direitos_do_usuario', { p_user: userId });
  if (error) {
    // Falha fechada: sem saber o pacote, ninguém ganha funcionalidade paga.
    throw new ErroApp('SERVICO_EXTERNO_INDISPONIVEL', 'Não conseguimos conferir seu pacote agora. Tente de novo em instantes.');
  }
  const direitos = (data && typeof data === 'object' && !Array.isArray(data) ? data : {}) as Direitos;

  if (cache.size >= MAX_ENTRADAS) cache.clear();
  cache.set(userId, { direitos, expira: agora + TTL_MS });
  return direitos;
}

/** Chamar sempre que a assinatura de alguém mudar (webhook, troca de pacote, painel). */
export function invalidarDireitos(userId?: string) {
  if (userId) cache.delete(userId);
  else cache.clear();
}

export async function exigirDireito(userId: string, chave: ChaveFuncionalidade): Promise<Direitos> {
  const direitos = await getDireitos(userId);
  if (!temDireito(direitos, chave)) {
    throw new ErroApp('PLANO_SEM_ACESSO', 'Seu pacote não inclui esta funcionalidade. Veja os pacotes em /planos.', { funcionalidade: chave });
  }
  return direitos;
}

/**
 * Versão para rota de API em uma linha:
 *   const bloqueio = await bloqueioDePacote(user.id, 'crm.ativo'); if (bloqueio) return bloqueio;
 * Devolve a resposta 403 pronta (code PLANO_SEM_ACESSO) ou null.
 */
export async function bloqueioDePacote(userId: string, chave: ChaveFuncionalidade): Promise<NextResponse | null> {
  try {
    await exigirDireito(userId, chave);
    return null;
  } catch (e) {
    return tratarErro(e, await requestIdAtual(), { funcionalidade: chave });
  }
}

/**
 * Confere se ainda cabe mais um. Serve para responder cedo e bonito na tela; a garantia contra
 * corrida (dois cadastros ao mesmo tempo) é do gatilho no banco, quando a funcionalidade tem um.
 */
export async function exigirLimite(userId: string, chave: ChaveFuncionalidade, usoAtual: number): Promise<number> {
  const limite = limiteDe(await getDireitos(userId), chave);
  if (usoAtual >= limite) {
    throw new ErroApp('PLANO_LIMITE_ATINGIDO', 'Você chegou ao limite do seu pacote. Veja os pacotes em /planos.', { funcionalidade: chave, limite });
  }
  return limite;
}
