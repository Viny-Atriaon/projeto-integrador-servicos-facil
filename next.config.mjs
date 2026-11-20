/** @type {import('next').NextConfig} */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

// ============================================================
// SECURITY HEADERS — Defense in depth
// Bloqueia XSS, Clickjacking, MIME-sniffing, vazamento de referrer,
// força HTTPS, isola origins (COOP/COEP), e bloqueia features
// ============================================================
const securityHeaders = [
  // HTTPS forçado por 2 anos + subdomínios + preload list
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  // Bloqueia MIME-sniffing — força tipo declarado
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Anti-clickjacking — não pode ser embedado em iframe
  { key: 'X-Frame-Options', value: 'DENY' },
  // Referrer mínimo — não vaza URLs internas
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Bloqueia DNS prefetch
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
  // Isolamento de origins — previne Spectre-like attacks
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  // Bloqueia recursos do navegador para terceiros (camera, mic, etc)
  {
    key: 'Permissions-Policy',
    value:
      'camera=(), microphone=(), geolocation=(self), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()',
  },
  // CSP — Content Security Policy — última linha de defesa contra XSS
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "img-src 'self' data: blob: https: http: *.supabase.co",
      "font-src 'self' data: https://fonts.gstatic.com",
      // Em dev, permite localhost/127.0.0.1 (Supabase local via Docker)
      `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://www.google-analytics.com ${
        process.env.NODE_ENV === 'development'
          ? 'http://127.0.0.1:* http://localhost:* ws://127.0.0.1:* ws://localhost:*'
          : ''
      }`,
      // vídeos do microsite servidos pelo Storage (Supabase em prod, localhost em dev)
      `media-src 'self' blob: https://*.supabase.co ${
        process.env.NODE_ENV === 'development'
          ? 'http://127.0.0.1:* http://localhost:*'
          : ''
      }`,
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      ...(process.env.NODE_ENV === 'development' ? [] : ['upgrade-insecure-requests']),
    ].join('; '),
  },
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false, // Esconde "X-Powered-By: Next.js"
  compress: true,

  // Lint não bloqueia o build de produção (type-check via `tsc --noEmit` cobre os tipos;
  // o lint roda no CI). Evita falha por resolução de regra do ESLint no ambiente do servidor.
  eslint: { ignoreDuringBuilds: true },

  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'img.youtube.com' },
      // Supabase Storage local (Docker) — dev apenas
      { protocol: 'http', hostname: '127.0.0.1', port: '54341' },
      { protocol: 'http', hostname: 'localhost', port: '54341' },
    ],
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60,
  },

  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },

  // Redirects de segurança — remove paths sensíveis (mantenha /admin pra nosso painel!)
  async redirects() {
    return [
      { source: '/.env', destination: '/404', permanent: false },
      { source: '/.git/:path*', destination: '/404', permanent: false },
      { source: '/wp-admin/:path*', destination: '/404', permanent: false },
      { source: '/phpmyadmin/:path*', destination: '/404', permanent: false },
    ];
  },

  experimental: {
    serverActions: { bodySizeLimit: '2mb' },
  },

  // Workaround: Device Guard bloqueia @next/swc-win32-x64-msvc → Lightning CSS não roda
  // e .next/browser/default-stylesheet.css nunca é criado.
  // Este plugin webpack copia o maior CSS gerado para o caminho esperado após emissão.
  webpack(config, { isServer, dev }) {
    if (!dev && !isServer) {
      const path = require('path');
      const fs = require('fs');
      config.plugins.push({
        apply(compiler) {
          compiler.hooks.afterEmit.tapAsync('CreateBrowserDefaultStylesheet', (_compilation, cb) => {
            try {
              // compiler.context = raiz do projeto (C:\atriaon\servicos-facil)
              const nextDir = path.join(compiler.context, '.next');
              const cssDir = path.join(nextDir, 'static', 'css');
              const browserDir = path.join(nextDir, 'browser');
              if (!fs.existsSync(cssDir)) { cb(); return; }
              const cssFiles = fs.readdirSync(cssDir).filter(f => f.endsWith('.css'));
              if (!cssFiles.length) { cb(); return; }
              let largest = cssFiles[0];
              let largestSize = 0;
              for (const f of cssFiles) {
                const size = fs.statSync(path.join(cssDir, f)).size;
                if (size > largestSize) { largestSize = size; largest = f; }
              }
              fs.mkdirSync(browserDir, { recursive: true });
              fs.copyFileSync(path.join(cssDir, largest), path.join(browserDir, 'default-stylesheet.css'));
            } catch (_) { /* ignorar */ }
            cb();
          });
        }
      });
    }
    return config;
  },
};

export default nextConfig;
