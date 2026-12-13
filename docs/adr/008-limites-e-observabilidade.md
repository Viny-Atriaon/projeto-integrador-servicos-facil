# ADR-008: Rate limit em Redis local, IP real da Cloudflare e erros no GlitchTip
> Data: 2026-11-15 · Status: aceito · Decisor: Vinicius Dourado

## Contexto
O rate limit roda em memória do processo (`src/lib/security/rate-limit.ts`): zera a cada reinício,
cresce sem teto (cada IP novo é uma entrada a mais) e identifica o cliente pelo primeiro item do
`X-Forwarded-For`, que o próprio cliente pode enviar forjado — atrás da Cloudflare, o IP real vem no
`CF-Connecting-IP`. O Upstash previsto no projeto original nunca foi configurado. Não há error
tracking nem `requestId`.

## Decisão
1. **Store de rate limit = Redis próprio do ServiçosFácil** num container no servidor
   (`servico-redis`, `redis:7-alpine`, só em `127.0.0.1`, com senha, teto de 64 MB e
   `maxmemory-policy allkeys-lru`). Janela fixa por chave com `INCR` + `EXPIRE` atômicos.
   O middleware passa a rodar no runtime Node.js (estável no Next 15.5) para poder falar TCP.
2. **Falha fechada só onde importa**: Redis fora do ar → rotas de autenticação,
   checkout e webhook respondem 503; páginas públicas seguem sem limite (degradam, não caem).
3. **IP do cliente** = `CF-Connecting-IP`; só sem ele (acesso direto no servidor) cai para o IP do
   socket. `X-Forwarded-For` deixa de ser lido.
4. **requestId** gerado no middleware (ou aceito do `CF-Ray`), propagado no cabeçalho da requisição
   para as rotas e devolvido em `x-request-id`; todo erro da API leva o mesmo id
   (`src/lib/api/erros.ts`).
5. **Error tracking = GlitchTip** que já roda neste servidor (compatível com o SDK do Sentry), projeto
   próprio do ServiçosFácil, front e servidor, com mascaramento de PII antes do envio.

## Alternativas rejeitadas
- Upstash — serviço externo com plano grátis limitado e mais uma conta para cuidar; o servidor já roda
  Redis para outros sistemas e um container de 64 MB custa pouco.
- Rate limit no Postgres do Supabase — cada requisição ganharia uma ida e volta até Ohio (~130 ms).
- Reaproveitar o Redis de outro sistema — mistura falhas e senhas entre produtos.

## Consequências
- Mais um container no host (com teto declarado — ) e mais um item no checklist pós-reinício.
- Segunda instância do app (Nível 3) já encontra o contador compartilhado.
- O log de acesso guarda IP (dado pessoal pela LGPD) com base em legítimo interesse de segurança;
  retenção limitada pela rotação do supervisor (3 arquivos de 20 MB). E-mail e telefone continuam
  mascarados pelo logger.
