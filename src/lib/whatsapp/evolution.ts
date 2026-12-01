/**
 * WhatsApp modo 3 — API não oficial (Evolution API v2 e compatíveis), F17, ADR-007.
 * ⚠️ Usa o WhatsApp Web por trás: o número PODE ser bloqueado pelo WhatsApp. O painel avisa antes.
 *
 * Configuração (cifrada em whatsapp_conexoes):
 *   url          endereço https do servidor Evolution do prestador (validado contra SSRF)
 *   api_key      chave da API (cabeçalho `apikey`)
 *   instancia    nome da instância
 *   webhook_token  segredo NOSSO, vai na URL do webhook (`?t=`): a Evolution não assina os avisos
 *
 * Toda chamada passa por `requisicaoExterna` (só https, IP conferido na conexão, sem redirecionamento,
 * tempo e tamanho limitados) e por um disjuntor: servidor que falha seguido fica 60 s sem ser chamado,
 * para a lentidão dele não travar o painel.
 */
import 'server-only';
import { mesmoSegredo } from '@/lib/cobranca/nucleo';
import { ErroDestino, requisicaoExterna } from '@/lib/http/requisicao-externa';
import { ErroProvedor, type ConfigConexao, type EventoWhatsApp, type ProvedorWhatsApp } from './provedor';

// ── disjuntor por servidor ────────────────────────────────────────────────────────────────
const FALHAS_PARA_ABRIR = 3;
const ABERTO_MS = 60_000;
const disjuntor = new Map<string, { falhas: number; ate: number }>();

async function chamar<T>(c: ConfigConexao, metodo: 'GET' | 'POST', caminho: string, corpo?: unknown): Promise<T> {
  if (!c.url || !c.api_key || !c.instancia) throw new ErroProvedor('credencial', 'Conexão sem endereço, chave ou instância.');
  const base = c.url.replace(/\/+$/, '');
  const estado = disjuntor.get(base);
  if (estado && estado.ate > Date.now()) throw new ErroProvedor('indisponivel', 'O servidor Evolution falhou várias vezes seguidas; tentamos de novo em 1 minuto.');
  try {
    const r = await requisicaoExterna(`${base}${caminho}`, {
      metodo,
      cabecalhos: { apikey: c.api_key },
      corpo: corpo === undefined ? undefined : JSON.stringify(corpo),
      tempoMs: 10_000,
    });
    disjuntor.delete(base);
    const json = r.corpo ? (JSON.parse(r.corpo) as unknown) : {};
    if (r.status === 401 || r.status === 403) throw new ErroProvedor('credencial', 'O servidor Evolution recusou a chave da API.');
    if (r.status === 404) throw new ErroProvedor('credencial', 'Instância não encontrada no servidor Evolution.');
    if (r.status < 200 || r.status >= 300) {
      const msg = (json as { response?: { message?: unknown } }).response?.message;
      throw new ErroProvedor('indisponivel', `Evolution ${r.status}${msg ? `: ${String(msg).slice(0, 200)}` : ''}`);
    }
    return json as T;
  } catch (e) {
    if (e instanceof ErroDestino) throw new ErroProvedor('credencial', e.message);
    if (e instanceof ErroProvedor && e.motivo === 'credencial') throw e;
    const atual = disjuntor.get(base) ?? { falhas: 0, ate: 0 };
    atual.falhas += 1;
    if (atual.falhas >= FALHAS_PARA_ABRIR) {
      atual.ate = Date.now() + ABERTO_MS;
      atual.falhas = 0;
    }
    disjuntor.set(base, atual);
    if (e instanceof ErroProvedor) throw e;
    throw new ErroProvedor('indisponivel', 'O servidor Evolution não respondeu.');
  }
}

const inst = (c: ConfigConexao) => encodeURIComponent(c.instancia ?? '');

/** QR code (imagem em base64) para o prestador escanear no celular. */
export async function qrEvolution(c: ConfigConexao): Promise<{ imagem?: string; codigoPareamento?: string }> {
  const r = await chamar<{ base64?: string; pairingCode?: string }>(c, 'GET', `/instance/connect/${inst(c)}`);
  const imagem = typeof r.base64 === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(r.base64) ? r.base64 : undefined;
  return { imagem, codigoPareamento: typeof r.pairingCode === 'string' ? r.pairingCode.slice(0, 20) : undefined };
}

/** Aponta os avisos da instância para o nosso webhook (com o segredo na URL). */
export async function configurarWebhookEvolution(c: ConfigConexao, urlWebhook: string) {
  await chamar(c, 'POST', `/webhook/set/${inst(c)}`, {
    webhook: { enabled: true, url: urlWebhook, webhookByEvents: false, webhookBase64: false, events: ['MESSAGES_UPSERT'] },
  });
}

interface AvisoEvolution {
  event?: string;
  instance?: string;
  data?: {
    key?: { remoteJid?: string; fromMe?: boolean; id?: string };
    pushName?: string;
    message?: { conversation?: string; extendedTextMessage?: { text?: string }; imageMessage?: { caption?: string }; videoMessage?: { caption?: string } };
    messageType?: string;
    messageTimestamp?: number | string;
  };
}

const ROTULO: Record<string, string> = {
  imageMessage: '📷 Foto',
  audioMessage: '🎤 Áudio',
  videoMessage: '🎬 Vídeo',
  documentMessage: '📄 Documento',
  stickerMessage: 'Figurinha',
  locationMessage: '📍 Localização',
  contactMessage: '👤 Contato',
};

export const evolution: ProvedorWhatsApp = {
  modo: 'nao_oficial',

  async testar(c) {
    try {
      const r = await chamar<{ instance?: { state?: string } }>(c, 'GET', `/instance/connectionState/${inst(c)}`);
      const estado = r.instance?.state;
      if (estado === 'open') return { ok: true };
      return { ok: false, detalhe: estado === 'connecting' ? 'Aguardando você escanear o QR code.' : 'Número desconectado: gere o QR code e escaneie no celular.' };
    } catch (e) {
      return { ok: false, detalhe: e instanceof Error ? e.message : 'falhou' };
    }
  },

  async enviarTexto(c, para, texto) {
    const r = await chamar<{ key?: { id?: string } }>(c, 'POST', `/message/sendText/${inst(c)}`, { number: para, text: texto });
    return { externoId: r.key?.id };
  },

  lerWebhook(c, corpoBruto, _cabecalhos, url) {
    if (!mesmoSegredo(url?.searchParams.get('t'), c.webhook_token)) throw new Error('token do webhook da Evolution não confere');
    const av = JSON.parse(corpoBruto) as AvisoEvolution;
    if (av.event !== 'messages.upsert' || !av.data?.key) return [];
    if (av.instance && c.instancia && av.instance !== c.instancia) return [];
    const { key, message, messageType } = av.data;
    // grupo, status e o que o próprio número mandou não entram como conversa recebida
    if (key.fromMe || !key.id || !key.remoteJid?.endsWith('@s.whatsapp.net')) return [];
    const de = key.remoteJid.split('@')[0]!;
    if (!/^[0-9]{8,15}$/.test(de)) return [];
    const texto =
      message?.conversation ?? message?.extendedTextMessage?.text ?? message?.imageMessage?.caption ?? message?.videoMessage?.caption ?? ROTULO[messageType ?? ''] ?? 'Mensagem';
    const ts = Number(av.data.messageTimestamp);
    const evento: EventoWhatsApp = {
      tipo: 'mensagem',
      externoId: key.id.slice(0, 200),
      de,
      nome: av.data.pushName?.slice(0, 120),
      texto: texto.slice(0, 4096),
      tipoMidia: (messageType ?? 'text').slice(0, 30),
      em: Number.isFinite(ts) && ts > 0 ? new Date(ts * 1000) : new Date(),
    };
    return [evento];
  },
};
