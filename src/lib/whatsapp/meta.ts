/**
 * WhatsApp modo 2 — API oficial da Meta (WhatsApp Cloud API), F16, ADR-007.
 * O prestador usa o app dele na Meta. Configuração (cifrada em whatsapp_conexoes):
 *   phone_number_id  id do número no WhatsApp Business (Meta › WhatsApp › Configuração da API)
 *   access_token     token permanente (usuário do sistema) com whatsapp_business_messaging
 *   app_secret       "Chave secreta do app" — assina os webhooks (X-Hub-Signature-256)
 *   verify_token     texto que NÓS geramos; a Meta manda de volta ao validar a URL do webhook
 *
 * Regra da Meta: texto livre só dentro de 24 h da última mensagem do cliente; fora disso, só modelo
 * aprovado (o erro vira ErroProvedor 'janela_fechada' com explicação).
 */
import crypto from 'node:crypto';
import { ErroProvedor, type ConfigConexao, type EventoWhatsApp, type ProvedorWhatsApp } from './provedor';

const VERSAO = process.env.WHATSAPP_GRAPH_VERSAO || 'v25.0';
const API = `https://graph.facebook.com/${VERSAO}`;

async function chamar<T>(c: ConfigConexao, metodo: 'GET' | 'POST', caminho: string, corpo?: unknown): Promise<T> {
  if (!c.access_token || !c.phone_number_id) throw new ErroProvedor('credencial', 'Conexão sem token ou sem Phone Number ID.');
  const res = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${c.access_token}`, 'Content-Type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: { code?: number; message?: string; error_subcode?: number } };
  if (!res.ok || json.error) {
    const e = json.error ?? {};
    // 131047 = mais de 24 h desde a última mensagem do cliente (precisa de modelo aprovado)
    if (e.code === 131047) throw new ErroProvedor('janela_fechada', 'Passaram 24 h desde a última mensagem do cliente. Pela regra do WhatsApp, agora só dá para mandar um modelo aprovado — ou peça para ele chamar você.');
    if (e.code === 131026 || e.code === 100) throw new ErroProvedor('numero_invalido', 'O WhatsApp recusou este número.');
    if (e.code === 190 || res.status === 401) throw new ErroProvedor('credencial', 'Token da Meta inválido ou vencido. Gere um token permanente e conecte de novo.');
    throw new ErroProvedor('indisponivel', `Meta ${res.status}: ${e.message ?? 'erro sem descrição'}`);
  }
  return json as T;
}

/** Confere `X-Hub-Signature-256: sha256=<hex>` = HMAC-SHA256(app_secret, corpo bruto), tempo constante. */
export function conferirAssinaturaMeta(corpoBruto: string, cabecalho: string | null, appSecret: string | undefined) {
  if (!cabecalho || !appSecret) throw new Error('webhook da Meta sem assinatura ou sem app secret');
  const m = /^sha256=([0-9a-f]{64})$/i.exec(cabecalho.trim());
  if (!m) throw new Error('X-Hub-Signature-256 malformado');
  const esperado = crypto.createHmac('sha256', appSecret).update(corpoBruto, 'utf8').digest('hex');
  if (!crypto.timingSafeEqual(Buffer.from(m[1]!.toLowerCase()), Buffer.from(esperado))) {
    throw new Error('assinatura do webhook da Meta não confere');
  }
}

interface CorpoMeta {
  object?: string;
  entry?: {
    changes?: {
      field?: string;
      value?: {
        metadata?: { phone_number_id?: string };
        contacts?: { wa_id?: string; profile?: { name?: string } }[];
        messages?: { id?: string; from?: string; timestamp?: string; type?: string; text?: { body?: string }; button?: { text?: string }; interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } } }[];
        statuses?: { id?: string; status?: string; timestamp?: string }[];
      };
    }[];
  }[];
}

const quando = (ts?: string) => (ts && /^\d+$/.test(ts) ? new Date(Number(ts) * 1000) : new Date());

/** Rótulo para mídia que ainda não mostramos (o texto da conversa diz o que chegou). */
const ROTULO_MIDIA: Record<string, string> = {
  image: '📷 Foto',
  audio: '🎤 Áudio',
  video: '🎬 Vídeo',
  document: '📄 Documento',
  sticker: 'Figurinha',
  location: '📍 Localização',
  contacts: '👤 Contato',
};

export const meta: ProvedorWhatsApp = {
  modo: 'oficial',

  async testar(c) {
    try {
      const r = await chamar<{ display_phone_number?: string; verified_name?: string }>(c, 'GET', `/${encodeURIComponent(c.phone_number_id ?? '')}?fields=display_phone_number,verified_name`);
      return { ok: true, numero: r.display_phone_number };
    } catch (e) {
      return { ok: false, detalhe: e instanceof Error ? e.message : 'falhou' };
    }
  },

  async enviarTexto(c, para, texto) {
    const r = await chamar<{ messages?: { id?: string }[] }>(c, 'POST', `/${encodeURIComponent(c.phone_number_id ?? '')}/messages`, {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: para,
      type: 'text',
      text: { preview_url: true, body: texto },
    });
    return { externoId: r.messages?.[0]?.id };
  },

  lerWebhook(c, corpoBruto, cabecalhos) {
    conferirAssinaturaMeta(corpoBruto, cabecalhos.get('x-hub-signature-256'), c.app_secret);
    const corpo = JSON.parse(corpoBruto) as CorpoMeta;
    if (corpo.object !== 'whatsapp_business_account') return [];
    const eventos: EventoWhatsApp[] = [];
    for (const entrada of corpo.entry ?? []) {
      for (const mudanca of entrada.changes ?? []) {
        const v = mudanca.value;
        if (mudanca.field !== 'messages' || !v) continue;
        // aviso de OUTRO número (mesmo app da Meta com vários números) não é desta conexão
        if (v.metadata?.phone_number_id && c.phone_number_id && v.metadata.phone_number_id !== c.phone_number_id) continue;
        const nomes = new Map((v.contacts ?? []).map((ct) => [ct.wa_id, ct.profile?.name]));
        for (const msg of v.messages ?? []) {
          if (!msg.id || !msg.from || !/^[0-9]{8,15}$/.test(msg.from)) continue;
          const texto =
            msg.text?.body ?? msg.button?.text ?? msg.interactive?.button_reply?.title ?? msg.interactive?.list_reply?.title ?? ROTULO_MIDIA[msg.type ?? ''] ?? 'Mensagem';
          eventos.push({ tipo: 'mensagem', externoId: msg.id, de: msg.from, nome: nomes.get(msg.from), texto: texto.slice(0, 4096), tipoMidia: msg.type ?? 'text', em: quando(msg.timestamp) });
        }
        for (const st of v.statuses ?? []) {
          if (st.id && st.status) eventos.push({ tipo: 'status', externoId: st.id, status: st.status, em: quando(st.timestamp) });
        }
      }
    }
    return eventos;
  },
};
