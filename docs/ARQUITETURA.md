# 🏗️ Arquitetura — ServiçosFácil

> **Diferença da produção real:** o diagrama abaixo mostra Vercel/Upstash/Sentry, o plano original.
> Hoje roda em servidor próprio com Cloudflare Tunnel, Supabase Cloud e GlitchTip (ADR-002). Pacotes
> e direitos: ADR-004. Cobrança recorrente: ADR-005. WhatsApp: ADR-007.

## Visão Geral

Sistema fullstack monolítico-leve, otimizado para **time-to-market rápido** e **escalabilidade futura sem refactor**.

```
┌──────────────────────────────────────────────────────────────┐
│                          USUÁRIO                              │
│  ┌──────────┐    ┌──────────┐    ┌──────────────────────┐    │
│  │ Web      │    │ PWA      │    │ App iOS/Android      │    │
│  │ (browser)│    │ (mobile) │    │ (Capacitor)          │    │
│  └────┬─────┘    └────┬─────┘    └──────────┬───────────┘    │
└───────┼───────────────┼─────────────────────┼─────────────────┘
        │               │                     │
        └───────────────┴─────────────────────┘
                        │
                  ┌─────▼─────┐
                  │ Cloudflare│  (CDN + WAF + DDoS)
                  └─────┬─────┘
                        │
                  ┌─────▼─────┐
                  │  Vercel   │  (Edge Network + SSR)
                  │  Next.js  │
                  └─────┬─────┘
                        │
        ┌───────────────┼───────────────┐
        │               │               │
   ┌────▼────┐    ┌─────▼────┐    ┌────▼─────┐
   │Supabase │    │ Upstash  │    │ Sentry   │
   │ (DB+Auth│    │  (Redis  │    │ (errors) │
   │ Storage)│    │ rate-lim)│    │          │
   └─────────┘    └──────────┘    └──────────┘
```

---

## Decisões Arquiteturais

### Por que Next.js 14 (App Router)?
- **SSR/ISR** — SEO e performance
- **Server Components** — menos JS no client
- **API Routes** — backend no mesmo projeto
- **Middleware** — segurança centralizada
- **Streaming** — UX rápida
- **Edge Runtime** — latência baixa global

### Por que Supabase?
- Postgres real (não NoSQL limitado)
- Auth embutido com OAuth, OTP, 2FA
- Storage com policies
- **Row Level Security nativa** — segurança no banco
- Realtime quando necessário
- Backups automáticos

### Por que Capacitor (não React Native)?
- **Zero reescrita** de UI
- Mesma codebase web + mobile
- Acesso nativo via plugins (Camera, Push, Geolocation, etc)
- Apps menores
- Submissão nas lojas simples

---

## Fluxo de Requisição

### 1. GET / (Home pública)

```
1. Cloudflare → cache hit? Sim → retorna direto
                              Não → continua
2. Vercel Edge → middleware.ts
   - Verifica rate limit (Redis)
   - Detecta ataques (path, query)
   - Refresh sessão Supabase
3. Next.js renderiza Server Component
   - createClient() server-side
   - supabase.rpc('listar_prestadores_aleatorio')
   - RLS: apenas registros com status=ativo
4. HTML retornado, cache-control: ISR 60s
```

### 2. POST /api/prestadores (criar anúncio)

```
1. Cloudflare WAF → bloqueia se padrão suspeito
2. Middleware
   - Attack detector (limpo)
   - Rate limit /api (30/min)
   - CSRF: origin check
   - Verifica sessão
3. Route handler
   - parse JSON
   - Zod validation (rejeita se inválido)
   - sanitize text
   - supabase.from('prestadores').insert(...)
     ↓
   - RLS: verifica auth.uid() = user_id
   - Trigger: gera slug
   - Trigger: audit_log INSERT
4. Retorna 201 com {id, slug}
```

---

## Modelo de Dados

```
auth.users (Supabase)
    │
    │ 1:1
    ▼
profiles ─────► role (cliente|prestador|admin)
    │
    │ 1:N
    ▼
prestadores ─────► categorias (N:1)
    │
    ├─── 1:N ───► avaliacoes
    │
    └─── 1:N ───► denuncias

audit_log (tudo que importa)
rate_limit_log (backup do Redis)
```

Veja [`supabase/migrations/001_initial_schema.sql`](../supabase/migrations/001_initial_schema.sql).

---

## Padrões de Código

### Estrutura de arquivos
- `(grupo)/` — agrupa rotas sem afetar URL
- `_private/` — pasta privada, não vira rota
- Componentes em PascalCase, hooks em camelCase
- 1 export default por arquivo de página

### Server Components vs Client Components
- **Padrão: Server Component** (`async` permitido, sem `useState`)
- `'use client'` apenas quando precisa de interatividade
- Componentes UI puros: Server Component
- Forms, modais, dropdowns: Client Component

### Data Fetching
- **Server Components**: `await supabase.from(...)`
- **Client Components**: SWR ou Server Actions
- **Mutations**: API routes ou Server Actions

### Error Handling
- Try/catch em API routes → retorna JSON com `error`
- Server Components → throw → boundary `error.tsx`
- Client → toast / state

---

## Escalabilidade

### Atual (MVP)
- Vercel Hobby ou Pro
- Supabase Free (500MB DB, 1GB storage)
- Upstash Free (10k commands/dia)
- **Capacidade**: ~10k usuários/mês

### Próximos passos quando crescer
1. **Supabase Pro** ($25/mês) — 8GB DB, sem limite de transferência
2. **Vercel Pro** ($20/mês) — analytics, edge config
3. **Upstash Pay-as-you-go** — sem limites
4. **Read replicas** no Supabase para queries pesadas
5. **CDN agressivo** — todo HTML em ISR/static
6. **Cache de queries** com SWR/React Query

### Quando virar app nativo?
A qualquer momento — Capacitor já está integrado. Custo extra: R$ 3k–8k.

Veja [MOBILE.md](./MOBILE.md).

---

## Performance Targets

| Métrica | Meta |
|---|---|
| LCP (Largest Contentful Paint) | < 2.5s |
| FID (First Input Delay) | < 100ms |
| CLS (Cumulative Layout Shift) | < 0.1 |
| TTFB (Time to First Byte) | < 600ms |
| Lighthouse score | > 90 |

Monitorar via Vercel Analytics + Web Vitals API.

---

## Stack alternativo (caso necessário)

| Substituível | Alternativa |
|---|---|
| Vercel | Cloudflare Pages, Netlify, self-hosted Docker |
| Supabase | PocketBase, Firebase, Postgres self-hosted |
| Upstash | Redis self-hosted, Memcached |
| Sentry | Better Stack Logs, self-hosted GlitchTip |
