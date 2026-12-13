# 🚀 Guia de Deploy

> **Desatualizado como descrição da produção.** A produção real é self-hosted (ADR-002); o roteiro
> que vale está em `docs/OPERACOES.md` › Deploy em produção. Este guia fica como referência das
> opções avaliadas no início do projeto.

3 opções, da mais simples para a mais robusta.

---

## Opção 1: Vercel (RECOMENDADO para começar)

**Tempo: 10 minutos. Custo: GRÁTIS até 100GB/mês.**

### Passo a passo

1. **Crie conta no Supabase** → https://supabase.com
   - New Project → escolha região mais próxima (São Paulo)
   - Anote: URL do projeto + Anon Key + Service Role Key

2. **Rode as migrations**
   ```bash
   npx supabase login
   npx supabase link --project-ref <seu-ref>
   npx supabase db push
   ```

3. **Crie conta no Upstash** → https://upstash.com
   - Create Redis Database → região próxima
   - Anote: REST URL + REST Token

4. **Faça push do código para o GitHub** (repo privado)

5. **Conecte no Vercel** → https://vercel.com
   - New Project → Import do GitHub
   - Framework: Next.js (auto-detectado)
   - Environment Variables:
     ```
     NEXT_PUBLIC_SUPABASE_URL=...
     NEXT_PUBLIC_SUPABASE_ANON_KEY=...
     SUPABASE_SERVICE_ROLE_KEY=...
     UPSTASH_REDIS_REST_URL=...
     UPSTASH_REDIS_REST_TOKEN=...
     NEXT_PUBLIC_SITE_URL=https://seu-dominio.com
     ```
   - Deploy!

6. **Domínio customizado** (opcional)
   - Vercel → Settings → Domains
   - Adicione `servicosfacil.com.br`
   - Configure DNS conforme instruções

7. **Cloudflare na frente** (recomendado para produção)
   - Mude nameservers do domínio para Cloudflare
   - Modo: **Full (Strict)**
   - WAF: ative regras Managed
   - Page Rules: cache aggressive

---

## Opção 2: Docker (self-hosted)

**Para quem quer controle total, VPS própria.**

### Pré-requisitos
- VPS Ubuntu 22.04+ com 2GB RAM mínimo
- Docker + Docker Compose
- Domínio apontado para o IP
- Certificado SSL (use **Let's Encrypt**)

### Setup

```bash
# 1. Na VPS, clone o repo
git clone <repo> /opt/servicos-facil
cd /opt/servicos-facil

# 2. Configure .env.local
cp .env.example .env.local
nano .env.local  # preencha tudo

# 3. Gere certificado SSL
sudo apt install certbot
sudo certbot certonly --standalone -d servicosfacil.com.br
sudo cp /etc/letsencrypt/live/servicosfacil.com.br/*.pem nginx/certs/

# 4. Build e start
docker-compose up -d --build

# 5. Verifique
curl http://localhost:3000/api/health
docker-compose logs -f web
```

### Renovação automática SSL

```bash
# Crontab
0 3 * * 0 certbot renew --pre-hook "docker-compose -f /opt/servicos-facil/docker-compose.yml stop nginx" --post-hook "docker-compose -f /opt/servicos-facil/docker-compose.yml start nginx"
```

### Backup automático

```bash
# /opt/servicos-facil/scripts/backup.sh
#!/bin/bash
DATE=$(date +%Y%m%d)
docker exec supabase-db pg_dump -U postgres > /backups/db-$DATE.sql
aws s3 cp /backups/db-$DATE.sql s3://meu-bucket/backups/
find /backups -mtime +30 -delete
```

---

## Opção 3: Kubernetes (escala enterprise)

Para quando você passar de 100k usuários/mês.

Stack sugerida:
- **EKS** (AWS) ou **GKE** (Google) ou **DigitalOcean Kubernetes**
- **Helm chart** próprio para deploy
- **HPA** (Horizontal Pod Autoscaler)
- **PgBouncer** na frente do Supabase/Postgres
- **Redis Cluster** para rate limit
- **CloudFront/Cloud CDN** para assets

Documentação detalhada disponível mediante contrato com a Atriaon.

---

## Checklist Pós-Deploy

- [ ] HTTPS funcionando (https://yoursite.com)
- [ ] `/api/health` retornando 200
- [ ] Cadastro de usuário funciona end-to-end
- [ ] Verificação de e-mail chegando
- [ ] Login funciona
- [ ] CSP não está quebrando nada (dev tools → console)
- [ ] **SSL Labs A+** → https://www.ssllabs.com/ssltest/
- [ ] **Security Headers A** → https://securityheaders.com
- [ ] Sitemap acessível em `/sitemap.xml`
- [ ] robots.txt acessível em `/robots.txt`
- [ ] Sentry capturando erros teste
- [ ] Backup configurado e testado
- [ ] Monitoring/uptime configurado
- [ ] DNS com TTL razoável (300s ok)

---

## Rollback

Vercel: clique no deployment anterior → Promote to Production.

Docker:
```bash
git checkout <commit-anterior>
docker-compose up -d --build
```

---

## Variáveis críticas

NUNCA esqueça de configurar em produção:

```bash
NODE_ENV=production
NEXT_PUBLIC_SITE_URL=https://servicosfacil.com.br
SUPABASE_SERVICE_ROLE_KEY=<NUNCA PÚBLICO>
UPSTASH_REDIS_REST_TOKEN=<NUNCA PÚBLICO>
IP_HASH_SALT=<gerar 32 chars aleatórios>
```

---

## Custos estimados (mês)

### MVP (até 10k usuários)
- Vercel Hobby: **R$ 0**
- Supabase Free: **R$ 0**
- Upstash Free: **R$ 0**
- Domínio: **R$ 4/mês** (registro.br)
- **Total: ~R$ 4/mês**

### Crescimento (10k–100k usuários)
- Vercel Pro: $20 = **R$ 110**
- Supabase Pro: $25 = **R$ 140**
- Upstash Pay-as-you-go: **R$ 30**
- Cloudflare Pro: $20 = **R$ 110**
- **Total: ~R$ 390/mês**

### Escala (>100k usuários)
Cotação caso a caso.
