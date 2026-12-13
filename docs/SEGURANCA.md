# 🔒 Guia de Segurança — ServiçosFácil

> Documento de referência para todas as camadas de segurança do sistema. Mantenha atualizado.

---

## Filosofia

**Defense in Depth (Defesa em Profundidade).** Nenhuma camada sozinha é suficiente. O atacante precisa furar TODAS as camadas para causar dano.

```
┌─────────────────────────────────────────────┐
│ 1. CDN/WAF (Cloudflare) — DDoS, geo-block   │
├─────────────────────────────────────────────┤
│ 2. Nginx — rate limit, path block, TLS      │
├─────────────────────────────────────────────┤
│ 3. Next.js Middleware — attack detect, CSRF │
├─────────────────────────────────────────────┤
│ 4. App Layer — Zod, sanitize, RBAC          │
├─────────────────────────────────────────────┤
│ 5. Supabase RLS — row-level policies        │
├─────────────────────────────────────────────┤
│ 6. PostgreSQL — constraints, audit, encrypt │
└─────────────────────────────────────────────┘
```

---

## 1. Camada de Rede (CDN/Edge)

**Recomendado: Cloudflare em modo proxy.**

Ative:
- ✅ **DDoS Protection** (automático)
- ✅ **WAF Managed Rules** — bloqueia OWASP Top 10
- ✅ **Rate Limiting** — 1000 req/min por IP global
- ✅ **Bot Fight Mode**
- ✅ **Geo-blocking** se aplicável (ex: bloquear Coreia do Norte, Irã)
- ✅ **SSL/TLS Full (Strict)** — TLS 1.3
- ✅ **Always Use HTTPS**
- ✅ **HSTS** — 2 anos com preload
- ✅ **Email Obfuscation**
- ✅ **Hotlink Protection** (imagens)
- ✅ **Cache Everything** para HTML estático
- ✅ **Page Rules** para `/api/*`: Bypass Cache

---

## 2. Reverse Proxy (Nginx)

Configurado em [`nginx/nginx.conf`](../nginx/nginx.conf):

- Rate limiting por IP (3/s em /api/auth, 10/s em /api, 30/s geral)
- Connection limit por IP (20 conn simultâneas)
- Bloqueio de paths perigosos (.env, .git, /wp-admin, phpmyadmin)
- TLS 1.2+ apenas, ciphers modernos
- Server tokens off (não vaza versão)
- Anti-Slowloris (timeouts curtos)
- Limite de body 5MB

---

## 3. Application Middleware

[`src/middleware.ts`](../src/middleware.ts) executa em TODA requisição:

### a. Detector de ataques
[`src/lib/security/attack-detector.ts`](../src/lib/security/attack-detector.ts)

Bloqueia:
- **Path traversal**: `../`, `%2e%2e`
- **Config files**: `.env`, `.git`, `wp-config.php`
- **SQL injection** em query strings
- **XSS** em query strings
- **Scanners**: nikto, sqlmap, nmap, burpsuite, etc
- **User-agent vazio** em POST/PUT/DELETE

### b. Rate Limiting
[`src/lib/security/rate-limit.ts`](../src/lib/security/rate-limit.ts)

| Endpoint | Limite |
|---|---|
| Global | 100 req/min/IP |
| `/api/*` | 30 req/min/IP |
| `/api/auth/*` | 5 req/min/IP |

Usa **Upstash Redis** em produção (serverless, edge-compatible). Fallback in-memory em dev.

### c. CSRF Protection
Cookies `SameSite=Lax` + verificação de `Origin` em mutations.

### d. Session Refresh
Renova token Supabase automaticamente.

---

## 4. Camada de Aplicação

### a. Headers de segurança
[`next.config.mjs`](../next.config.mjs)

- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), payment=()`
- `Content-Security-Policy: ...` (estrito)
- `Cross-Origin-Opener-Policy: same-origin`

### b. Validação rigorosa com Zod
[`src/lib/validations/schemas.ts`](../src/lib/validations/schemas.ts)

TODO input do usuário passa por schema Zod ANTES de tocar o banco.

```ts
const parsed = signupSchema.safeParse(body);
if (!parsed.success) return badRequest();
```

### c. Sanitização
[`src/lib/security/sanitize.ts`](../src/lib/security/sanitize.ts)

- **DOMPurify** remove HTML perigoso
- Validação de CPF/CNPJ
- Normalização de emails, telefones, URLs
- Slug-safe para URLs

### d. Autenticação
- **Supabase Auth** com **PKCE flow** (mais seguro que implicit)
- Senhas mínimas: 8 chars, maiúscula, minúscula, número, símbolo
- E-mail verification obrigatório
- 2FA disponível (TOTP)
- Lockout após 5 falhas (gerenciado pelo Supabase)
- **Reset password**: sempre retorna sucesso (não revela se email existe)

### e. Autorização (RBAC)
3 roles: `cliente`, `prestador`, `admin`

Verificação dupla:
1. Middleware redireciona se não autenticado
2. RLS no banco bloqueia operações não autorizadas

### f. Upload seguro
[`src/app/api/upload/route.ts`](../src/app/api/upload/route.ts)

- Limite 2MB (imagens) / 5MB (galeria)
- Apenas `image/jpeg|png|webp|gif`
- **Magic number check** (não confia só no mime declarado)
- Arquivos salvos em `bucket/user_id/uuid.ext` (RLS bloqueia outro usuário)

---

## 5. Banco de Dados (Supabase / PostgreSQL)

### a. Row Level Security (RLS) ⭐
[`supabase/migrations/002_rls_policies.sql`](../supabase/migrations/002_rls_policies.sql)

**Regra de ouro: DENY BY DEFAULT.** Toda tabela tem RLS habilitado.

Exemplo: um usuário só vê seu próprio perfil:
```sql
create policy "profiles_select_own_or_admin" on profiles
  for select using (auth.uid() = id or is_admin());
```

Mesmo que um atacante consiga rodar SQL arbitrário com a chave **anon**, ele não acessa dados de outros usuários.

### b. Constraints fortes
- UUIDs (não enumeráveis)
- Length limits em TODOS os campos texto
- Regex em telefones, UFs, slugs
- Enum types para status
- Foreign keys com `ON DELETE CASCADE` ou `SET NULL`

### c. Soft Delete
DELETE físico bloqueado. Use `deleted_at`.

### d. Audit Log
[`supabase/migrations/001_initial_schema.sql`](../supabase/migrations/001_initial_schema.sql) — tabela `audit_log`

Triggers registram automaticamente:
- INSERT/UPDATE/DELETE em tabelas sensíveis
- Login/logout
- Tentativas de login falhadas
- IP + user-agent

Retention: 1 ano (configurar job de cleanup).

### e. Backups
- **Supabase**: backup diário automático (7 dias grátis, 30 no Pro)
- **Backup adicional**: configure `pg_dump` semanal para S3/R2

### f. Encryption at Rest
Supabase usa AES-256 automaticamente. Dados ultra-sensíveis (CPF, CNPJ no futuro) devem usar `pgcrypto`:

```sql
INSERT INTO documentos (cpf_encrypted)
VALUES (pgp_sym_encrypt('12345678900', current_setting('app.encrypt_key')));
```

---

## 6. Secrets Management

### Variáveis de ambiente
- `.env.local` — NUNCA commitado (`.gitignore`)
- `NEXT_PUBLIC_*` — exposto no client (apenas anon key, URLs)
- `SUPABASE_SERVICE_ROLE_KEY` — APENAS server-side

### Produção
- Use **Vercel Environment Variables** ou **Doppler** / **AWS Secrets Manager**
- Rotacione keys a cada 90 dias
- Use **secret scanning** no GitHub (já habilitado por padrão)

### Cheat sheet — onde NÃO colocar secrets:
- ❌ Código-fonte
- ❌ Commits
- ❌ Logs
- ❌ Mensagens de erro
- ❌ Headers HTTP
- ❌ URLs/Query strings
- ❌ Cookies não-HttpOnly

---

## 7. LGPD — Lei Geral de Proteção de Dados

Veja [LGPD.md](./LGPD.md) para detalhes. Resumo:

- ✅ Consentimento explícito no cadastro
- ✅ Política de privacidade clara
- ✅ Direito ao esquecimento (soft delete + cleanup job)
- ✅ Portabilidade de dados (export JSON)
- ✅ Audit log de acessos
- ✅ Notificação de violações em 72h
- ✅ DPO designado (atriaon@atriaon.com.br)

---

## 8. Monitoramento & Incident Response

### Logs
- Nginx: `/var/log/nginx/access.log`, `error.log`
- App: Sentry (configurado em prod)
- Supabase: dashboard → Logs

### Alertas
Configure:
- **Sentry** → erros em produção
- **Better Uptime** ou **UptimeRobot** → ping `/api/health`
- **Cloudflare Notifications** → ataques detectados
- **Supabase Alerts** → DB CPU/conexões altas

### Plano de Incident Response
1. **Detectar** (alerta)
2. **Conter** (banir IP, desabilitar feature, modo manutenção)
3. **Erradicar** (patch, mudar credenciais)
4. **Recuperar** (restore backup se necessário)
5. **Post-mortem** (documento público dentro de 7 dias)
6. **Notificar** ANPD em 72h se vazamento de dados pessoais

---

## 9. Checklist de Deploy Seguro

Antes de cada release:

- [ ] `npm audit` sem vulnerabilidades CRITICAL/HIGH
- [ ] `npm run lint` sem erros
- [ ] `npm run type-check` sem erros
- [ ] Variáveis de ambiente revisadas (sem secrets em `NEXT_PUBLIC_*`)
- [ ] CSP testado (não quebrou nada)
- [ ] Headers verificados em https://securityheaders.com
- [ ] SSL Labs A+ em https://ssllabs.com/ssltest
- [ ] Rate limits testados manualmente
- [ ] RLS policies testadas com usuário de teste
- [ ] Logs limpos (sem secrets, sem PII)

---

## 10. Pen Test & Auditorias

Recomendado:
- **A cada 6 meses**: pentest externo (empresa especializada)
- **Mensal**: scan automatizado (OWASP ZAP, Burp Suite Community)
- **Contínuo**: SAST no CI (Semgrep, configurado em [ci.yml](../.github/workflows/ci.yml))

---

## Contato — Reporte de Vulnerabilidade

Encontrou uma falha?

📧 **security@atriaon.com.br** (chave PGP em /pgp.txt)

Bug bounty: caso a caso, mediante validação.

**Por favor, dê 90 dias de prazo antes de divulgação pública.**
