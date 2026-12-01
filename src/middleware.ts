import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { rateLimit } from '@/lib/security/rate-limit';
import { detectAttack } from '@/lib/security/attack-detector';
import { isHostPlataforma, resolverDominioPersonalizado } from '@/lib/dominio';
import { logger } from '@/lib/logger';
import { ipDoCliente, requestIdPara } from '@/lib/http/requisicao';

/**
 * Middleware principal — executa em TODA requisição
 *
 * Camadas de defesa (na ordem):
 *  0. requestId + IP real (CF-Connecting-IP) + log de acesso
 *  1. Bot / scanner / path-traversal detection
 *  2. Rate limiting (IP + endpoint)
 *  3. CSRF token verification em mutations
 *  4. Refresh da sessão Supabase
 *  5. Proteção de rotas privadas
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ── 0. Identidade da requisição (ADR-008) ──────────────────
  const ip = ipDoCliente(req.headers);
  const requestId = requestIdPara(req.headers);
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set('x-request-id', requestId);
  const comId = <T extends Response>(res: T): T => {
    res.headers.set('x-request-id', requestId);
    return res;
  };
  // Log de acesso: prova que o IP real chega e liga um erro ao pedido que o causou.
  // 'local' sai como 127.0.0.1 para a auditoria contar como loopback, não como público.
  logger.info('acesso', {
    requestId,
    ip: ip === 'local' ? '127.0.0.1' : ip,
    method: req.method,
    path: pathname,
    ray: req.headers.get('cf-ray') ?? undefined,
  });

  // ── 1. Detecção de ataques óbvios ─────────────────────────
  const attackResult = detectAttack(req);
  if (attackResult.blocked) {
    logger.warn('[SECURITY] attack blocked', { requestId, reason: attackResult.reason, ip, pathname });
    return comId(new NextResponse('Forbidden', { status: 403 }));
  }

  // ── 2. Rate limiting ───────────────────────────────────────
  // Mais agressivo em endpoints sensíveis
  const isAuth = pathname.startsWith('/api/auth') || pathname.startsWith('/(auth)');
  // Webhook de gateway chega em rajada: fica no balde geral (100/min). Quem protege é a assinatura do corpo.
  const isApi = pathname.startsWith('/api') && !pathname.startsWith('/api/webhooks/');
  const limit = isAuth ? 'auth' : isApi ? 'api' : 'global';

  const rl = await rateLimit(ip, limit);
  if (rl.indisponivel) {
    //sem o contador, rota de autenticação não abre
    return comId(
      NextResponse.json(
        {
          error: {
            code: 'SERVICO_EXTERNO_INDISPONIVEL',
            message: 'Estamos com instabilidade. Tente de novo em alguns segundos.',
            requestId,
          },
        },
        { status: 503, headers: { 'Retry-After': String(rl.reset) } }
      )
    );
  }
  if (!rl.success) {
    logger.warn('[SECURITY] rate limit', { requestId, ip, pathname, tipo: limit });
    return comId(
      new NextResponse(
        JSON.stringify({
          error: {
            code: 'MUITAS_REQUISICOES',
            message: 'Muitas requisições. Tente novamente em alguns instantes.',
            requestId,
          },
          retryAfter: rl.reset,
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': String(rl.reset),
            'X-RateLimit-Limit': String(rl.limit),
            'X-RateLimit-Remaining': String(rl.remaining),
          },
        }
      )
    );
  }

  // ── 3. CSRF check em mutations ─────────────────────────────
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.headers.get('origin');
    const host = req.headers.get('host');
    const allowedOrigins = [
      `https://${host}`,
      `http://${host}`,
      process.env.NEXT_PUBLIC_SITE_URL,
    ].filter(Boolean);

    if (origin && !allowedOrigins.some((a) => origin === a)) {
      logger.warn('[SECURITY] CSRF blocked', { requestId, ip, origin, host });
      return comId(new NextResponse('CSRF: Origin não permitida', { status: 403 }));
    }
  }

  // ── 3.5 Domínio personalizado (premium) ────────────────────
  // Se o host não é da plataforma, é um domínio próprio do prestador.
  // Reescreve internamente para /[slug] (todo o site = o microsite).
  const host = req.headers.get('host') ?? '';
  if (host && !isHostPlataforma(host) && !pathname.startsWith('/api')) {
    const slug = await resolverDominioPersonalizado(host);
    if (slug) {
      const url = req.nextUrl.clone();
      url.pathname = `/${slug}${pathname === '/' ? '' : pathname}`;
      return comId(NextResponse.rewrite(url, { request: { headers: requestHeaders } }));
    }
    // Domínio não verificado/inexistente → 404 limpo
    return comId(new NextResponse('Domínio não configurado', { status: 404 }));
  }

  // ── 4. Refresh da sessão Supabase ──────────────────────────
  const sessionResponse = await updateSession(req, requestHeaders);
  const hasSession = sessionResponse.headers.get('x-supabase-session') === 'active';
  // Sinal interno entre updateSession e este middleware; não precisa chegar ao navegador.
  sessionResponse.headers.delete('x-supabase-session');

  // ── 5. Proteção de rotas privadas ──────────────────────────
  const isPrivate =
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/perfil') ||
    pathname.startsWith('/assinatura') ||
    pathname.startsWith('/anuncios') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/seguranca') ||
    pathname.startsWith('/super-admin');

  if (isPrivate && !hasSession) {
    // atrás do túnel, req.nextUrl tem origem localhost:3003; o destino
    // precisa sair do endereço público, senão o visitante vai parar num localhost que não existe.
    const url = new URL('/login', process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin);
    url.searchParams.set('next', pathname);
    return comId(NextResponse.redirect(url));
  }

  // ── 6. Geo-IP: semeia cookie de região se ainda não existir ──
  // Vercel Edge injeta req.geo (city/region/country) em produção,
  // sem custo. Em dev local não há geo → mantém default no server.
  if (!req.cookies.get('sf_regiao')) {
    const geo = (req as unknown as { geo?: { city?: string; region?: string } }).geo;
    if (geo?.city) {
      // Apenas dica leve (cidade aproximada); o server resolve o slug real.
      // Cookie não-httpOnly pois o seletor client precisa ler/atualizar.
      sessionResponse.cookies.set(
        'sf_geo_hint',
        encodeURIComponent(JSON.stringify({ city: geo.city, region: geo.region ?? '' })),
        { maxAge: 60 * 60 * 24 * 30, sameSite: 'lax', path: '/' }
      );
    }
  }

  return comId(sessionResponse);
}

export const config = {
  // Runtime Node (estável no Next 15.5): o rate limit fala TCP com o Redis, o que o Edge não faz.
  runtime: 'nodejs',
  matcher: [
    // Tudo exceto assets estáticos e imagens otimizadas
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)',
  ],
};
