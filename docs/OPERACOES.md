# 🛠️ Operações — Runbook

Guia para o time de ops/devops. O que fazer quando a casa pega fogo.

## Produção real (ADR-002) — vale sobre o resto deste arquivo

| Peça | Onde |
|---|---|
| Código | `C:\atriaon\servicos-facil` (só `git pull` da `main`; nunca editar ali) |
| Processo | `next start -p 3003`, tarefa `\Atriaon\ServicoSupervisor` (reinicia sozinha se o processo sair) |
| Logs | `C:\atriaon-ops\log\servico.log` (supervisor) e `servico-app.log` (app, UTF-16) |
| Borda | Cloudflare Tunnel `servico.atriaon.com.br → 127.0.0.1:3003` (`C:\atriaon-ops\cloudflared\config.yml`) |
| Banco/Auth/Storage | Supabase Cloud Free, **us-east-2 (Ohio)**; direto só por IPv6 (`db.<ref>.supabase.co`); IPv4 pelo pooler `aws-1-us-east-2.pooler.supabase.com:5432`, usuário `postgres.<ref>` |
| Anti-pausa do Supabase | tarefa `\Atriaon\ServicoSupabaseKeepAlive` 08:30 → `servico-keepalive.log` |
| Credenciais | `C:\atriaon-ops\secrets\servicos-facil-supabase.txt` (fora do repo) |

### Deploy em produção (1 mudança atômica por vez)
1. `develop` verde (pre-push), merge em `main`, push; confirmar `git fetch` + `HEAD == origin/main`.
2. Ligar o vigia da produção (laço de `curl` nos sistemas do servidor, alerta em falha ou > 3 s).
3. Se há migration: snapshot do banco (F2) e depois `node scripts/db/migrate.mjs apply` com
   `SF_DB_URL` de produção (montada a partir do arquivo de credenciais, nunca digitada no histórico).
4. `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\ops\deploy-producao.ps1` (de qualquer
   pasta). Para no primeiro erro, com trava contra execução dupla. A produção só é tocada no fim: tudo
   é preparado no worktree `C:\atriaon\sf-build` — commit novo da `main`, `.env.local` copiado,
   dependências (lockfile igual → junção para o `node_modules` da produção; mudou → `npm ci` no
   worktree, nunca na produção, porque o `npm ci` apaga a pasta antes), `next build` em prioridade
   baixa com o site no ar. Depois: `git merge --ff-only` na produção e troca de `.next` (e do
   `node_modules`, se mudou) pelo AdminExec, que para o app; o supervisor religa em ~5 s.
5. Smoke de paridade (11 rotas: `/`, `/planos`, `/login`, `/cadastro`, `/termos`, `/robots.txt`,
   `/sitemap.xml`, `/api/health`, `/api/planos`, `/super-admin`, `/dashboard`): status diferente do
   "antes" → o script volta sozinho para a build anterior (`.next-anterior`). O código no git continua
   no commit novo: fazer `git revert` na `main` antes do próximo deploy.
6. Voltar manualmente para a build anterior: o mesmo script com `-Rollback`.

### Migrations
- `node scripts/db/migrate.mjs status` mostra aplicadas (`✓` runner, `B` linha de base) e pendentes.
- Migration aplicada nunca é editada (o runner recusa hash diferente). Correção = migration nova.
- Ensaio antes de produção: Postgres 17.6 descartável + `scripts/db/shim-supabase.sql` (ADR-002):
  ```bash
  docker run -d --rm --name sf-migtest --memory 256m --cpus 0.5 -e POSTGRES_PASSWORD=ensaio -p 127.0.0.1:55432:5432 postgres:17.6-alpine
  docker exec -i sf-migtest psql -U postgres -q -v ON_ERROR_STOP=1 < scripts/db/shim-supabase.sql
  SF_DB_URL=postgres://postgres:ensaio@127.0.0.1:55432/postgres node scripts/db/migrate.mjs apply
  for t in scripts/db/testes/*.sql; do docker exec -i sf-migtest psql -U postgres -q -v ON_ERROR_STOP=1 < "$t"; done
  docker stop sf-migtest
  ```
- Produção: snapshot antes (`scripts\ops\backup-banco.ps1 -SemUpload`), depois `migrate.mjs apply --dry-run`
  e `apply` (use `--ate <arquivo>` para não levar migration de fase que ainda não vai para o ar).
- Depois de toda migration: `node scripts/db/check-rls.mjs`.
- Conexão: prefira o pooler IPv4 (`aws-1-us-east-2.pooler.supabase.com:5432`, usuário
  `postgres.<ref>`); o host direto é só IPv6 e às vezes esgota o tempo.

### Papéis administrativos (ADR-009)
- Dar papel (rodar com a conexão de produção, `node` + `pg`, ou no SQL Editor do Supabase):
  `update public.profiles set role = 'admin' where id = (select id from auth.users where email = '<e-mail>');`
  (`'super_admin'` para dono do SaaS). Tirar: voltar para `'prestador'` ou `'cliente'`.
- No primeiro acesso a `/admin` ou `/super-admin`, a pessoa cadastra o app autenticador em
  `/seguranca/mfa`. Celular perdido: Supabase › Authentication › Users › a pessoa › remover o fator MFA;
  no próximo acesso ela cadastra de novo.
- Hoje (2026-11-15): 1 `super_admin` (conta da Atriaon), nenhum `admin`.

### Redis do rate limit (ADR-008)
- Container `servico-redis` (`redis:7-alpine`, `--restart unless-stopped`, 64 MB, 0,25 CPU), só em
  `127.0.0.1:6391`, config em `C:\atriaon-ops\servico-redis\redis.conf` (senha em
  `C:\atriaon-ops\secrets\servico-redis.txt`; sem persistência — contador de limite não precisa
  sobreviver a reinício). URL no `.env.local` de produção: `RATE_LIMIT_REDIS_URL`.
- Recriar do zero: `docker run -d --name servico-redis --restart unless-stopped --memory 64m --cpus 0.25
  -p 127.0.0.1:6391:6379 -v "C:\atriaon-ops\servico-redis\redis.conf:/usr/local/etc/redis/redis.conf:ro"
  redis:7-alpine redis-server /usr/local/etc/redis/redis.conf`
- Redis fora do ar: login/cadastro respondem 503 (falha fechada); o resto do site segue.
- Pós-reinício do host ou do Docker: `docker ps` mostra `servico-redis` Up; com a
  senha, `redis-cli ping` = PONG; `curl -s 127.0.0.1:3003/api/health` = ok; `/login` público 200.

### Supervisor e auditoria diária
- O app escuta só em `127.0.0.1:3003`. A tarefa `\Atriaon\ServicoSupervisor` roda
  `C:\atriaon-ops\servico-supervisor.ps1`, cópia de `scripts\ops\servico-supervisor.ps1`: ao mudar o do
  repo, copiar para lá e reiniciar a tarefa pelo AdminExec (`Stop-ScheduledTask` derruba o app junto).

### Backup do banco
- Tarefa diária `\Atriaon\ServicoBackup` (03:45, depois dos backups dos outros sistemas) →
  `scripts\ops\backup-banco.ps1`; log em
  `C:\atriaon-ops\log\servico-backup.log`.
- O que faz: `pg_dump -Fc` (schemas `public`, `auth`, `storage`, `ops`) num container descartável
  `postgres:17.6-alpine` → cifra AES-256-CBC/PBKDF2 (100k) com `C:\atriaon-ops\servico-backup.key` →
  apaga o dump em claro → `gdrive:Atriaon-Backups/servico-db` → retenção 7 diários + 4 semanais.
- **A chave não está em lugar nenhum além deste servidor**: sem ela o backup não abre. Guardar cópia
  no gerenciador de senhas (pendência do Vinicius no ESTADO).
- Os **arquivos** do Storage (logos, fotos, vídeos) não entram no dump — só os metadados. Ver ESTADO.
- Restaurar num banco de ensaio (nunca direto em produção):
  1. `openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -in X.dump.enc -out X.dump -pass file:C:\atriaon-ops\servico-backup.key`
  2. Postgres 17.6 descartável + `scripts/db/preparar-restore.sql` (papéis e extensões que o dump não leva)
  3. `pg_restore --no-owner --no-privileges -d postgres X.dump`
  4. Conferir contagem das tabelas principais contra produção; apagar o `X.dump` em claro.

---

## Monitoramento

### Dashboards
- **Vercel**: https://vercel.com/dashboard
- **Supabase**: https://app.supabase.com → projeto → Reports
- **Upstash**: https://console.upstash.com
- **Cloudflare**: https://dash.cloudflare.com
- **Sentry**: https://sentry.io

### Métricas-chave (SLI/SLO)

| Métrica | Target |
|---|---|
| Uptime | 99.9% (43min downtime/mês) |
| p95 latency `/` | < 1s |
| p95 latency `/api/*` | < 500ms |
| Error rate | < 0.1% |
| Banco CPU | < 70% |

### Alertas configurados

**Crítico (acorda dev):**
- Site offline > 2 min
- Error rate > 5%
- DB CPU > 90% por 5 min

**Warning:**
- Latência p95 > 2s
- Rate limit excessivo (possível ataque)
- Disk usage > 80%

---

## Runbooks

### 🚨 Site fora do ar

1. **Verifique status pages**:
   - https://status.supabase.com
   - https://www.vercel-status.com
   - https://www.cloudflarestatus.com
2. **Verifique deploy recente**: último deploy quebrou?
   - Vercel → Deployments → rollback se necessário
3. **Verifique logs**: Vercel → Logs → Filter errors
4. **Healthcheck**: `curl https://servicosfacil.com.br/api/health`
5. **Se Supabase down**: comunique usuários via Twitter/banner

### 🚨 Ataque DDoS

1. Cloudflare → Security → ative "Under Attack Mode"
2. Reduza rate limit no nginx/middleware temporariamente
3. Bloqueie IPs/países atacando: CF → WAF → Rules
4. Monitore impacto: latência, error rate
5. Comunique status

### 🚨 Vazamento de dados suspeito

1. **Contenha**: revogue keys comprometidas imediatamente
   - Supabase → Settings → API → Reset
   - Upstash → reset token
2. **Investigue**: audit log no Supabase
3. **Notifique DPO**: dpo@atriaon.com.br
4. **Siga procedimento LGPD**: ver [LGPD.md](./LGPD.md#incident-response)

### 🚨 Vulnerabilidade descoberta

1. Crie issue privada no GitHub
2. Patch em branch `hotfix/*`
3. Deploy direto em main (com aprovação)
4. Audit log: confirme que ninguém explorou ainda
5. Post-mortem em 7 dias

---

## Backup & Restore

### Backups automáticos
- **Supabase Pro**: diário, 30 dias retenção
- **Backup adicional**: cron job `pg_dump` semanal → S3/R2

### Restore (procedimento)

```bash
# Caso pior: restaurar banco do backup
# 1. Acesse Supabase Dashboard → Database → Backups
# 2. Clique "Restore to new project" (cria projeto novo, NÃO sobrescreve)
# 3. Aponte env vars da app para o novo projeto
# 4. Teste antes de fazer cutover DNS
```

### Backup manual

```bash
# Exporta DB completo
pg_dump postgresql://postgres:[password]@db.xxx.supabase.co:5432/postgres > backup-$(date +%Y%m%d).sql

# Restaura
psql postgresql://... < backup-20260513.sql
```

---

## Atualizações de dependências

### Mensal
```bash
npm outdated
npm update                  # patches
npx npm-check-updates -u    # majors (revisar diff)
npm audit fix               # vulnerabilidades
```

### Bumping major (Next, React, Supabase)
1. Branch `chore/upgrade-X`
2. Atualize uma de cada vez
3. Rode todos os tests
4. Deploy staging
5. Smoke test manual
6. Merge para main

---

## Capacity Planning

### Limites Supabase Free
- 500 MB DB
- 1 GB storage
- 2 GB transfer/mês
- 500 MB / 50k MAU auth

**Quando upgradar para Pro ($25/mês):**
- DB > 400 MB ou
- Storage > 800 MB ou
- Transfer > 1.5 GB/mês ou
- MAU > 40k

### Limites Vercel Hobby
- 100 GB transfer/mês
- Edge functions: 100k invocações/mês

**Quando upgradar para Pro ($20/mês):**
- Transfer > 80 GB/mês ou
- Edge invocações > 80k/mês

---

## Maintenance Mode

Quando precisar derrubar tudo para manutenção:

### Opção 1: Vercel
Deploy temporário de página de manutenção apontando domínio para ela.

### Opção 2: Cloudflare
Workers + Page Rule → retorna HTML estático "Em manutenção".

### Opção 3: Nginx (Docker)
```nginx
location / {
  return 503 '<h1>Em manutenção</h1>';
  add_header Content-Type text/html;
}
```

**Sempre** comunique usuários ANTES (24h+) em horário de baixo movimento (3–5h da manhã).

---

## Custos — Como otimizar

### Banco crescendo rápido?
- Audit log: cleanup mensal (delete > 1 ano)
- Imagens: comprimir antes de upload (já fazemos com Next Image)
- Logs Nginx: rotação 30 dias

### Transfer alta?
- Cloudflare Cache Everything HTML
- Imagens via CDN (Supabase Storage já é CDN)
- Compress: gzip/brotli (Vercel faz)

### Funções Edge gastando muito?
- Use ISR onde possível (revalida 60s, não server)
- Cache headers agressivos

---

## Plano de Disaster Recovery

| Cenário | RTO | RPO | Procedimento |
|---|---|---|---|
| Bug crítico em deploy | 5 min | 0 | Rollback no Vercel |
| Banco corrompido | 1h | 1 dia | Restore último backup Supabase |
| Conta Supabase comprometida | 4h | < 1 dia | Restore para projeto novo + DNS cutover |
| Conta Vercel comprometida | 4h | 0 | Re-deploy do GitHub em novo projeto |
| Domínio sequestrado | 24h | 0 | Contate registro.br + suporte |

**RTO** = Recovery Time Objective (quanto tempo para voltar)
**RPO** = Recovery Point Objective (quanto dado pode perder)

---

## Contatos de emergência

| Quem | Quando chamar | Contato |
|---|---|---|
| DevOps Lead | Tudo crítico | (67) 9XXXX-XXXX |
| DPO | Vazamento de dados | dpo@atriaon.com.br |
| Suporte Supabase | Banco em pane | support@supabase.io |
| Suporte Vercel | Plataforma em pane | https://vercel.com/help |
| ANPD | Notificação obrigatória | https://www.gov.br/anpd |

---

## Checklist — Primeira semana em produção

- [ ] DNS estável (TTL 300s)
- [ ] HTTPS A+ no SSL Labs
- [ ] Security headers A no securityheaders.com
- [ ] Cloudflare configurado
- [ ] Sentry capturando erros
- [ ] Uptime monitor configurado
- [ ] Backup testado (restore drill)
- [ ] On-call rotation definida
- [ ] Status page criada (Better Uptime ou Statuspage.io)
- [ ] Política de privacidade publicada
- [ ] Termos de uso publicados
- [ ] Cookies banner ativo
- [ ] Email de "bem-vindo" testado
- [ ] LGPD requests endpoint funcionando
