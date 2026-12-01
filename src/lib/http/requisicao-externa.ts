/**
 * Requisição HTTPS para servidor informado pelo USUÁRIO (ex.: Evolution API do prestador, F17) sem
 * abrir SSRF: só https; o IP é conferido NA HORA DA CONEXÃO (opção `lookup` do
 * https.request) — vale para todos os endereços do DNS e fecha DNS rebinding; nada de redirecionamento;
 * tempo e tamanho de resposta limitados.
 *
 * Bloqueia: loopback, rede privada, link-local, CGNAT, multicast, "this network", IPv6 local/ULA,
 * IPv4 mapeado em IPv6 privado. Sem isso, um prestador poderia apontar para 127.0.0.1:3001 e falar com
 * os sistemas internos deste servidor.
 */
import 'server-only';
import dns from 'node:dns';
import https from 'node:https';
import net from 'node:net';

export class ErroDestino extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErroDestino';
  }
}

function ipv4Privado(ip: string): boolean {
  const p = ip.split('.').map(Number) as [number, number, number, number];
  const [a, b] = p;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && p[2] === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

/** true = endereço que NÃO pode ser destino de requisição a pedido do usuário. */
export function ipBloqueado(ip: string): boolean {
  const tipo = net.isIP(ip);
  if (tipo === 4) return ipv4Privado(ip);
  if (tipo === 6) {
    const x = ip.toLowerCase();
    if (x === '::' || x === '::1') return true;
    const mapeado = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(x);
    if (mapeado) return ipv4Privado(mapeado[1]!);
    return x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe8') || x.startsWith('fe9') || x.startsWith('fea') || x.startsWith('feb') || x.startsWith('ff');
  }
  return true;
}

/** Valida a URL base informada pelo usuário (antes de gravar). */
export function validarUrlExterna(bruta: string): URL {
  let u: URL;
  try {
    u = new URL(bruta);
  } catch {
    throw new ErroDestino('Endereço inválido.');
  }
  if (u.protocol !== 'https:') throw new ErroDestino('Use um endereço https://.');
  if (u.username || u.password) throw new ErroDestino('Não coloque usuário e senha no endereço.');
  if (net.isIP(u.hostname.replace(/^\[|\]$/g, '')) && ipBloqueado(u.hostname.replace(/^\[|\]$/g, ''))) throw new ErroDestino('Endereço interno não é permitido.');
  if (/^(localhost|.*\.local|.*\.internal|.*\.localhost)$/i.test(u.hostname)) throw new ErroDestino('Endereço interno não é permitido.');
  return u;
}

const lookupSeguro: typeof dns.lookup = ((host: string, opcoes: dns.LookupOptions, cb: (e: NodeJS.ErrnoException | null, endereco: string | dns.LookupAddress[], familia?: number) => void) => {
  dns.lookup(host, { ...opcoes, all: true }, (erro, enderecos) => {
    if (erro) return cb(erro, '', 0);
    const lista = enderecos as dns.LookupAddress[];
    if (!lista.length || lista.some((e) => ipBloqueado(e.address))) {
      return cb(Object.assign(new Error('destino interno bloqueado'), { code: 'EDESTINO' }), '', 0);
    }
    if (opcoes.all) return cb(null, lista);
    return cb(null, lista[0]!.address, lista[0]!.family);
  });
}) as typeof dns.lookup;

export interface RespostaExterna {
  status: number;
  corpo: string;
}

export function requisicaoExterna(
  url: string,
  opcoes: { metodo?: 'GET' | 'POST' | 'PUT' | 'DELETE'; cabecalhos?: Record<string, string>; corpo?: string; tempoMs?: number; tetoBytes?: number } = {},
): Promise<RespostaExterna> {
  const teto = opcoes.tetoBytes ?? 1_000_000;
  return new Promise((resolve, reject) => {
    // validação dentro da promessa: quem chama recebe rejeição (não exceção síncrona)
    let u: URL;
    try {
      u = validarUrlExterna(url);
    } catch (e) {
      reject(e);
      return;
    }
    const req = https.request(
      {
        protocol: 'https:',
        hostname: u.hostname.replace(/^\[|\]$/g, ''),
        port: u.port || 443,
        path: `${u.pathname}${u.search}`,
        method: opcoes.metodo ?? 'GET',
        headers: { 'User-Agent': 'servicos-facil', ...(opcoes.corpo ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(opcoes.corpo) } : {}), ...opcoes.cabecalhos },
        lookup: lookupSeguro,
        timeout: opcoes.tempoMs ?? 10_000,
      },
      (res) => {
        // redirecionamento não é seguido: poderia levar a destino interno
        const partes: Buffer[] = [];
        let total = 0;
        res.on('data', (c: Buffer) => {
          total += c.length;
          if (total > teto) {
            req.destroy(new ErroDestino('Resposta grande demais.'));
            return;
          }
          partes.push(c);
        });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, corpo: Buffer.concat(partes).toString('utf8') }));
        res.on('error', reject);
      },
    );
    req.on('timeout', () => req.destroy(new ErroDestino('O servidor não respondeu a tempo.')));
    req.on('error', (e: NodeJS.ErrnoException) => reject(e.code === 'EDESTINO' ? new ErroDestino('Endereço interno não é permitido.') : e));
    if (opcoes.corpo) req.write(opcoes.corpo);
    req.end();
  });
}
