import Redis from 'ioredis';
import { logger } from '@/lib/logger';

/**
 * Rate limit por IP real (ADR-008), em Redis próprio do ServiçosFácil (`servico-redis`).
 *
 *   global: 100 req/min por IP · api: 30 req/min · auth: 5 req/min (login, cadastro, callback)
 *
 * Janela fixa com INCR+EXPIRE atômicos num script Lua: dois processos (ou duas instâncias, no futuro)
 * contam juntos. Se o Redis cair:
 *   - `auth` falha FECHADA (503) — brute force não pode passar porque o contador sumiu;
 *   - o resto cai para um contador local com teto de chaves — degrada, não derruba o site.
 * IP 'local' (sem CF-Connecting-IP = chamada do próprio servidor: monitor, smoke) não é limitado.
 */

export type TipoLimite = 'global' | 'api' | 'auth';

const LIMITES: Record<TipoLimite, { max: number; janelaSeg: number }> = {
  global: { max: 100, janelaSeg: 60 },
  api: { max: 30, janelaSeg: 60 },
  auth: { max: 5, janelaSeg: 60 },
};

export interface ResultadoLimite {
  success: boolean;
  limit: number;
  remaining: number;
  /** segundos até a janela virar */
  reset: number;
  /** true quando o store caiu e a rota é sensível: responder 503, não 429 */
  indisponivel?: boolean;
}

const CONTAR = `
local c = redis.call('INCR', KEYS[1])
if c == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return c`;

let cliente: Redis | null = null;
let avisouQueda = 0;

function redis(): Redis | null {
  const url = process.env.RATE_LIMIT_REDIS_URL;
  if (!url) return null;
  if (!cliente) {
    cliente = new Redis(url, {
      lazyConnect: false,
      enableOfflineQueue: false, // sem fila: com o Redis fora, o comando falha na hora
      maxRetriesPerRequest: 0,
      connectTimeout: 2_000,
      commandTimeout: 250,
      //reconecta para sempre, com espera crescente até 30 s
      retryStrategy: (tentativa) => Math.min(tentativa * 500, 30_000),
    });
    cliente.on('error', (err) => {
      // um aviso por minuto, para o log não virar enxurrada enquanto o Redis está fora
      if (Date.now() - avisouQueda > 60_000) {
        avisouQueda = Date.now();
        logger.error('rate limit: Redis indisponível', { erro: err.message });
      }
    });
  }
  return cliente;
}

// Contador local de reserva: teto de chaves para não virar vazamento de memória com IPs novos.
const MAX_CHAVES_LOCAIS = 10_000;
const local = new Map<string, { count: number; reset: number }>();

function contarLocal(chave: string, janelaMs: number): { count: number; resetMs: number } {
  const agora = Date.now();
  const atual = local.get(chave);
  if (!atual || agora > atual.reset) {
    if (local.size >= MAX_CHAVES_LOCAIS) local.clear();
    local.set(chave, { count: 1, reset: agora + janelaMs });
    return { count: 1, resetMs: janelaMs };
  }
  atual.count++;
  return { count: atual.count, resetMs: atual.reset - agora };
}

export async function rateLimit(ip: string, tipo: TipoLimite = 'global'): Promise<ResultadoLimite> {
  const { max, janelaSeg } = LIMITES[tipo];
  if (ip === 'local') return { success: true, limit: max, remaining: max, reset: janelaSeg };

  const janela = Math.floor(Date.now() / 1000 / janelaSeg);
  const chave = `sf:rl:${tipo}:${ip}:${janela}`;
  const resetSeg = janelaSeg - (Math.floor(Date.now() / 1000) % janelaSeg);

  const r = redis();
  if (r && (r.status === 'connecting' || r.status === 'connect')) {
    // logo após o boot: espera a conexão por até 1 s em vez de negar login à toa
    await Promise.race([new Promise((ok) => r.once('ready', ok)), new Promise((ok) => setTimeout(ok, 1_000))]);
  }
  if (r && r.status === 'ready') {
    try {
      const count = Number(await r.eval(CONTAR, 1, chave, String(janelaSeg + 1)));
      return { success: count <= max, limit: max, remaining: Math.max(0, max - count), reset: resetSeg };
    } catch {
      // cai para o tratamento de store indisponível logo abaixo
    }
  }

  if (tipo === 'auth' && process.env.NODE_ENV === 'production') {
    return { success: false, limit: max, remaining: 0, reset: 30, indisponivel: true };
  }
  const { count, resetMs } = contarLocal(chave, janelaSeg * 1000);
  return { success: count <= max, limit: max, remaining: Math.max(0, max - count), reset: Math.ceil(resetMs / 1000) };
}
