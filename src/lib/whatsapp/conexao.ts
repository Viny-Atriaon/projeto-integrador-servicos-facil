/**
 * Conexões de WhatsApp no servidor (F16/F17, ADR-007): ler/gravar a conexão cifrada, achar o provedor,
 * registrar o que chega pelo webhook e o que sai pelo painel. Só a chave de serviço toca nestas tabelas
 * para escrever; o navegador só LÊ conversas e mensagens dele (RLS).
 */
import 'server-only';
import crypto from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { decrypt, encrypt } from '@/lib/payments/encryption';
import { logger } from '@/lib/logger';
import { meta } from './meta';
import { evolution } from './evolution';
import type { ConfigConexao, EventoWhatsApp, ModoWhatsApp, ProvedorWhatsApp } from './provedor';

const PROVEDORES: Partial<Record<ModoWhatsApp, ProvedorWhatsApp>> = { oficial: meta, nao_oficial: evolution };

export function registrarProvedor(p: ProvedorWhatsApp) {
  PROVEDORES[p.modo] = p;
}

export function provedor(modo: string): ProvedorWhatsApp | null {
  return modo === 'oficial' || modo === 'nao_oficial' ? (PROVEDORES[modo] ?? null) : null;
}

export interface Conexao {
  id: string;
  prestadorId: string;
  modo: ModoWhatsApp;
  ativo: boolean;
  numero: string | null;
  config: ConfigConexao;
  ultimoTesteOk: boolean | null;
  ultimoEventoEm: string | null;
}

type Linha = {
  id: string;
  prestador_id: string;
  modo: string;
  ativo: boolean;
  numero_exibicao: string | null;
  config_encrypted: string;
  ultimo_teste_ok: boolean | null;
  ultimo_evento_em: string | null;
};

function montar(l: Linha): Conexao | null {
  const config = decrypt(l.config_encrypted);
  if (!config) {
    logger.error('conexão de WhatsApp não decifra (GATEWAY_ENCRYPTION_KEY mudou?)', { conexao: l.id });
    return null;
  }
  return {
    id: l.id,
    prestadorId: l.prestador_id,
    modo: l.modo as ModoWhatsApp,
    ativo: l.ativo,
    numero: l.numero_exibicao,
    config,
    ultimoTesteOk: l.ultimo_teste_ok,
    ultimoEventoEm: l.ultimo_evento_em,
  };
}

const COLUNAS = 'id, prestador_id, modo, ativo, numero_exibicao, config_encrypted, ultimo_teste_ok, ultimo_evento_em';

export async function conexaoDoPrestador(prestadorId: string): Promise<Conexao | null> {
  const { data, error } = await createAdminClient().from('whatsapp_conexoes').select(COLUNAS).eq('prestador_id', prestadorId).maybeSingle();
  if (error) throw error;
  return data ? montar(data as Linha) : null;
}

export async function conexaoPorId(id: string): Promise<Conexao | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await createAdminClient().from('whatsapp_conexoes').select(COLUNAS).eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? montar(data as Linha) : null;
}

/** Grava (cria ou troca) a conexão. Trocar credencial desliga até o próximo "testar" dar certo. */
export async function salvarConexao(prestadorId: string, modo: ModoWhatsApp, config: ConfigConexao): Promise<string> {
  const atual = await conexaoDoPrestador(prestadorId);
  // o verify_token da Meta é nosso: mantém o mesmo ao trocar credenciais (a URL já cadastrada segue valendo)
  const verify = atual?.config.verify_token ?? crypto.randomBytes(24).toString('hex');
  // segredo do webhook da Evolution (vai na URL): o mesmo ao trocar credenciais
  const webhookToken = atual?.config.webhook_token ?? crypto.randomBytes(24).toString('hex');
  const { data, error } = await createAdminClient()
    .from('whatsapp_conexoes')
    .upsert(
      { prestador_id: prestadorId, modo, ativo: false, config_encrypted: encrypt({ ...config, verify_token: verify, webhook_token: webhookToken }), ultimo_teste_ok: null, numero_exibicao: null },
      { onConflict: 'prestador_id' },
    )
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}

export async function marcarTeste(id: string, ok: boolean, numero?: string) {
  const { error } = await createAdminClient()
    .from('whatsapp_conexoes')
    .update({ ultimo_teste_ok: ok, ultimo_teste_em: new Date().toISOString(), ativo: ok, ...(numero ? { numero_exibicao: numero.slice(0, 30) } : {}) })
    .eq('id', id);
  if (error) throw error;
}

export async function removerConexao(prestadorId: string) {
  const { error } = await createAdminClient().from('whatsapp_conexoes').delete().eq('prestador_id', prestadorId);
  if (error) throw error;
}

/** Conversa do prestador com o contato (cria se não existir). */
async function conversaDe(prestadorId: string, contato: string, nome?: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('whatsapp_conversas')
    .upsert({ prestador_id: prestadorId, contato_wa: contato, ...(nome ? { contato_nome: nome.slice(0, 120) } : {}) }, { onConflict: 'prestador_id,contato_wa' })
    .select('id, nao_lidas')
    .single();
  if (error) throw error;
  return data;
}

/** Registra o que chegou pelo webhook. Repetido (mesmo id externo) é ignorado pelo banco. */
export async function registrarEventos(c: Conexao, eventos: EventoWhatsApp[]): Promise<{ novas: number }> {
  const admin = createAdminClient();
  let novas = 0;
  for (const ev of eventos) {
    if (ev.tipo === 'status') {
      await admin.from('whatsapp_mensagens').update({ status: ev.status.slice(0, 30) }).eq('prestador_id', c.prestadorId).eq('externo_id', ev.externoId);
      continue;
    }
    const conversa = await conversaDe(c.prestadorId, ev.de, ev.nome);
    const { error } = await admin.from('whatsapp_mensagens').insert({
      conversa_id: conversa.id,
      prestador_id: c.prestadorId,
      direcao: 'entrada',
      externo_id: ev.externoId,
      tipo: ev.tipoMidia.slice(0, 30),
      texto: ev.texto,
      criada_em: ev.em.toISOString(),
    });
    if (error) {
      if (error.code === '23505') continue; // aviso repetido
      throw error;
    }
    novas++;
    await admin
      .from('whatsapp_conversas')
      .update({ ultima_mensagem: ev.texto.slice(0, 200), ultima_mensagem_em: ev.em.toISOString(), ultima_entrada_em: ev.em.toISOString(), nao_lidas: (conversa.nao_lidas ?? 0) + 1 })
      .eq('id', conversa.id);
  }
  await admin.from('whatsapp_conexoes').update({ ultimo_evento_em: new Date().toISOString() }).eq('id', c.id);
  return { novas };
}

/** Registra mensagem enviada pelo painel. */
export async function registrarSaida(prestadorId: string, contato: string, texto: string, externoId?: string) {
  const admin = createAdminClient();
  const conversa = await conversaDe(prestadorId, contato);
  const agora = new Date().toISOString();
  const { error } = await admin.from('whatsapp_mensagens').insert({
    conversa_id: conversa.id,
    prestador_id: prestadorId,
    direcao: 'saida',
    externo_id: externoId ?? null,
    texto: texto.slice(0, 4096),
    status: 'enviada',
    criada_em: agora,
  });
  if (error) throw error;
  await admin.from('whatsapp_conversas').update({ ultima_mensagem: texto.slice(0, 200), ultima_mensagem_em: agora }).eq('id', conversa.id);
  return conversa.id;
}
