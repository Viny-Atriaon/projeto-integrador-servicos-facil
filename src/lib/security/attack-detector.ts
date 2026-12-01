import type { NextRequest } from 'next/server';

/**
 * Detecta padrões clássicos de ataque ANTES de chegar na aplicação.
 *
 * Bloqueia:
 *  - Path traversal (../, ..\\, %2e%2e)
 *  - Tentativas de acesso a config files (.env, .git, wp-config)
 *  - SQL injection óbvio em query strings
 *  - XSS em query strings
 *  - User-agents de scanners conhecidos (nikto, sqlmap, nmap, etc)
 *  - Bots maliciosos sem user-agent
 */

const MALICIOUS_PATHS = [
  // Config files
  /\/\.env/i,
  /\/\.git\//i,
  /\/\.aws\//i,
  /\/\.ssh\//i,
  /\/wp-config\.php/i,
  /\/web\.config/i,

  // CMS exploits
  /\/wp-admin/i,
  /\/wp-login/i,
  /\/phpmyadmin/i,
  /\/adminer/i,
  /\/manager\/html/i,

  // Path traversal
  /\.\.\//,
  /\.\.\\/,
  /%2e%2e%2f/i,
  /%2e%2e\//i,

  // Shell/server probes
  /\/cgi-bin/i,
  /\/server-status/i,
  /\/server-info/i,
];

const MALICIOUS_QUERY_PATTERNS = [
  // SQL injection (heurística básica — DB protegido por RLS e queries parametrizadas)
  /(\bunion\b.+\bselect\b)/i,
  /(\bselect\b.+\bfrom\b.+\bwhere\b)/i,
  /(\bdrop\b\s+\btable\b)/i,
  /(\binsert\b\s+\binto\b)/i,
  /(';.*--)/,

  // XSS
  /<script[^>]*>/i,
  /javascript:/i,
  /on(error|load|click|mouseover)\s*=/i,
  /<iframe/i,

  // Command injection
  /;\s*(cat|ls|pwd|whoami|id|uname)/i,
  /\|\s*(nc|curl|wget|bash|sh)/i,
];

const SCANNER_USER_AGENTS = [
  /nikto/i,
  /sqlmap/i,
  /nmap/i,
  /masscan/i,
  /zgrab/i,
  /nessus/i,
  /openvas/i,
  /acunetix/i,
  /burpsuite/i,
  /metasploit/i,
  /havij/i,
  /jaascois/i,
  /zmeu/i,
  /gobuster/i,
  /dirbuster/i,
  /wfuzz/i,
];

export interface AttackResult {
  blocked: boolean;
  reason?: string;
}

export function detectAttack(req: NextRequest): AttackResult {
  const pathname = req.nextUrl.pathname;
  const search = req.nextUrl.search;
  const userAgent = req.headers.get('user-agent') ?? '';

  // 1. Path malicioso
  for (const pattern of MALICIOUS_PATHS) {
    if (pattern.test(pathname)) {
      return { blocked: true, reason: `malicious-path:${pathname}` };
    }
  }

  // 2. Query string suspeita
  if (search) {
    const decoded = decodeURIComponent(search);
    for (const pattern of MALICIOUS_QUERY_PATTERNS) {
      if (pattern.test(decoded)) {
        return { blocked: true, reason: `malicious-query` };
      }
    }
  }

  // 3. Scanner / vulnerability scanner
  for (const pattern of SCANNER_USER_AGENTS) {
    if (pattern.test(userAgent)) {
      return { blocked: true, reason: `scanner-ua:${userAgent.slice(0, 40)}` };
    }
  }

  // 4. User-agent vazio em POST/PUT/DELETE (bots automáticos)
  if (!userAgent && ['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
    return { blocked: true, reason: 'empty-ua-on-mutation' };
  }

  return { blocked: false };
}
