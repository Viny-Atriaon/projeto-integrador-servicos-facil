# ServiçosFácil

> Plataforma de classificados de prestadores de serviço — Web + futuro App Nativo iOS/Android

**Desenvolvido por [Atriaon — Tecnologia & Inovação Digital](https://atriaon.com.br)**

> Produção roda self-hosted (Next.js + Cloudflare Tunnel) com Supabase Cloud — ver
> [ADR-002](docs/adr/002-deploy-self-hosted-e-ambientes.md) e o roteiro de deploy em
> [`docs/OPERACOES.md`](docs/OPERACOES.md). Trechos abaixo que citam Vercel/Upstash são do plano original.

---

## 🎯 Sobre o Projeto

ServiçosFácil é uma plataforma marketplace que conecta moradores e empresas a prestadores de serviços locais (encanadores, eletricistas, pintores, diaristas, etc).

### Diferenciais
- 🔒 **Segurança em camadas** — RLS, rate limiting, sanitização, CSRF, HTTPS forçado
- 📱 **Responsivo + Mobile-first** — vira app nativo iOS/Android via Capacitor (sem reescrita)
- 🚀 **Performance** — SSR/ISR com Next.js 14, CDN global
- ♿ **Acessível** — WCAG 2.1 AA
- 🔍 **SEO completo** — sitemap, schema.org, OpenGraph
- 🛡️ **LGPD** — conformidade com proteção de dados pessoais

---

## 🏗️ Stack

| Camada | Tecnologia |
|---|---|
| Frontend | Next.js 14 (App Router) + React 18 + TypeScript |
| Estilo | Tailwind CSS 3.4 + Lucide Icons |
| Backend | Supabase (PostgreSQL + Auth + Storage + Realtime) |
| Validação | Zod + react-hook-form |
| Rate Limit | Upstash Redis (serverless) |
| Mobile | Capacitor 6 (iOS + Android) |
| Deploy Web | Vercel (recomendado) ou Docker |
| Reverse Proxy | Nginx (Docker) |
| CI/CD | GitHub Actions |
| Monitoring | Sentry (opcional) |

---

## 📁 Estrutura

```
servicos-facil/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── (public)/           # Páginas públicas (home, busca, perfil)
│   │   ├── (auth)/             # Login, cadastro, recuperar senha
│   │   ├── (dashboard)/        # Área logada
│   │   ├── api/                # API Routes
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── components/ui/          # Componentes reutilizáveis
│   ├── lib/
│   │   ├── supabase/           # Clients (browser, server, admin)
│   │   ├── security/           # Rate limit, attack detector, sanitize
│   │   ├── validations/        # Schemas Zod
│   │   └── utils/              # Helpers
│   ├── types/                  # TypeScript types
│   └── middleware.ts           # Middleware de segurança
├── supabase/
│   ├── migrations/             # SQL migrations
│   ├── seed.sql                # Dados iniciais
│   └── config.toml
├── public/                     # Assets estáticos
├── capacitor.config.ts         # Config app mobile
├── nginx/                      # Config reverse proxy
├── docs/                       # Documentação detalhada
└── .github/workflows/          # CI/CD
```

---

## 🚀 Quickstart

### Pré-requisitos
- Node.js 20+
- npm 10+
- Conta no [Supabase](https://supabase.com) (grátis)
- Conta no [Upstash](https://upstash.com) (grátis — para rate limit em prod)

### Instalação

```bash
# 1. Clone e instale dependências
git clone <repo>
cd servicos-facil
npm install

# 2. Configure variáveis de ambiente
cp .env.example .env.local
# Edite .env.local com suas credenciais Supabase

# 3. Configure o banco
npx supabase init
npx supabase link --project-ref <seu-projeto>
npx supabase db push  # roda migrations

# 4. Inicie em dev
npm run dev
```

Abra http://localhost:3000.

### Comandos úteis

```bash
npm run dev              # Dev server (porta 3000)
npm run build            # Build de produção
npm run start            # Start prod
npm run lint             # ESLint
npm run type-check       # TypeScript check
npm test                 # Tests unitários (Vitest)
npm run test:e2e         # Tests E2E (Playwright)
npm run security:audit   # npm audit
npm run db:types         # Gera tipos TS do banco
npm run cap:android      # Build app Android
npm run cap:ios          # Build app iOS
```

---

## 📚 Documentação

| Documento | Descrição |
|---|---|
| [ARQUITETURA.md](./docs/ARQUITETURA.md) | Visão geral arquitetural e decisões técnicas |
| [SEGURANCA.md](./docs/SEGURANCA.md) | Camadas de segurança detalhadas (LEIA!) |
| [DEPLOY.md](./docs/DEPLOY.md) | Como fazer deploy (Vercel, Docker, VPS) |
| [API.md](./docs/API.md) | Documentação dos endpoints |
| [MOBILE.md](./docs/MOBILE.md) | Build do app nativo iOS/Android |
| [DESENVOLVIMENTO.md](./docs/DESENVOLVIMENTO.md) | Guia para devs (padrões, testes, git) |
| [LGPD.md](./docs/LGPD.md) | Conformidade com Lei Geral de Proteção de Dados |
| [OPERACOES.md](./docs/OPERACOES.md) | Monitoramento, backup, incident response |

---

## 🔒 Segurança

Segurança é prioridade número 1 deste projeto. Camadas implementadas:

### Defesa em profundidade

```
1. Cloudflare/CDN     → DDoS, WAF, geo-blocking
2. Nginx (reverse proxy) → Rate limit, path blocking, SSL/TLS
3. Next.js Middleware → Attack detection, CSRF, rate limit
4. Application Layer  → Zod validation, sanitization, RBAC
5. Supabase RLS       → Row-level security no banco
6. PostgreSQL         → Constraints, audit log
```

### Resumo das proteções

| Ameaça | Mitigação |
|---|---|
| SQL Injection | Queries parametrizadas + Zod + WAF |
| XSS | CSP estrito + DOMPurify + React escaping |
| CSRF | SameSite cookies + Origin check |
| Clickjacking | X-Frame-Options DENY |
| Brute Force | Rate limit 5/min em auth + lockout |
| DDoS | Cloudflare + Nginx rate limit |
| Vazamento dados | RLS + audit log + LGPD |
| Path Traversal | Middleware bloqueia `../` |
| File Upload | Magic number + size + mime |
| Session Hijack | HttpOnly + Secure + SameSite |
| Account Takeover | 2FA-ready + email verification |

**Leia o [guia completo de segurança](./docs/SEGURANCA.md).**

---

## 📱 App Nativo

O projeto está pronto para virar app iOS/Android com Capacitor:

```bash
# Build inicial (uma vez)
npx cap add android
npx cap add ios

# Sempre que quiser atualizar o app:
npm run cap:sync
npm run cap:android   # ou cap:ios
```

Leia [MOBILE.md](./docs/MOBILE.md) para detalhes.

---

## 📜 Licença

Proprietário. Todos os direitos reservados — Atriaon.

---

## 🤝 Suporte

- E-mail: contato@atriaon.com.br
- WhatsApp: (67) 99999-9999
