/**
 * Logger estruturado com Data Masking — conformidade LGPD.
 * Mascara emails, telefones e tokens antes de logar.
 * Saída em JSON para integração com Datadog / Logtail / Grafana Loki.
 */

type LogLevel = 'info' | 'warn' | 'error' | 'debug';

interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  context?: Record<string, unknown>;
}

const MASK_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  // Email
  { pattern: /([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, replacement: '***@$2' },
  // Telefone brasileiro
  { pattern: /(\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4})/g, replacement: '(**) ****-****' },
  // Bearer / JWT
  { pattern: /Bearer\s+[A-Za-z0-9._-]+/g, replacement: 'Bearer [REDACTED]' },
  // Chaves de API e senhas em pares key=value
  {
    pattern: /(key|token|secret|password|senha|apikey)["']?\s*[:=]\s*["']?[A-Za-z0-9._\-]{8,}/gi,
    replacement: '$1=[REDACTED]',
  },
];

/** Exportado para o envio ao GlitchTip usar a mesma máscara do log. */
export function maskValue(value: unknown): unknown {
  if (typeof value === 'string') {
    return MASK_PATTERNS.reduce(
      (str, { pattern, replacement }) => str.replace(pattern, replacement),
      value
    );
  }
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, maskValue(v)])
    );
  }
  if (Array.isArray(value)) {
    return value.map(maskValue);
  }
  return value;
}

function emit(level: LogLevel, message: string, context?: Record<string, unknown>) {
  const entry: LogEntry = {
    level,
    message,
    timestamp: new Date().toISOString(),
    context: context ? (maskValue(context) as Record<string, unknown>) : undefined,
  };
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export const logger = {
  info:  (msg: string, ctx?: Record<string, unknown>) => emit('info',  msg, ctx),
  warn:  (msg: string, ctx?: Record<string, unknown>) => emit('warn',  msg, ctx),
  error: (msg: string, ctx?: Record<string, unknown>) => emit('error', msg, ctx),
  debug: (msg: string, ctx?: Record<string, unknown>) => {
    if (process.env.NODE_ENV !== 'production') emit('debug', msg, ctx);
  },
};
