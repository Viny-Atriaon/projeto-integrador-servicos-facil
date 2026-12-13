# 🇧🇷 Conformidade LGPD

> Lei Geral de Proteção de Dados (Lei 13.709/2018)

---

## Princípios aplicados

| Princípio | Implementação |
|---|---|
| **Finalidade** | Dados coletados apenas para o serviço de classificados |
| **Adequação** | Apenas dados necessários (nome, e-mail, telefone, cidade) |
| **Necessidade** | Sem coleta excessiva (CPF não é obrigatório) |
| **Livre acesso** | Usuário acessa todos seus dados via `/perfil` |
| **Qualidade** | Dados verificáveis e atualizáveis |
| **Transparência** | Política de privacidade clara em `/privacidade` |
| **Segurança** | Camadas técnicas detalhadas em [SEGURANCA.md](./SEGURANCA.md) |
| **Não discriminação** | Sistema não discrimina por dados sensíveis |
| **Responsabilização** | Audit log de TODOS os acessos a dados pessoais |

---

## Bases legais de tratamento

| Dado | Base Legal |
|---|---|
| Cadastro de cliente/prestador | Consentimento (art. 7º, I) |
| Anúncio público do prestador | Consentimento explícito |
| Cookies essenciais | Legítimo interesse (art. 7º, IX) |
| Cookies analytics | Consentimento (banner) |
| Audit log | Cumprimento de obrigação legal |
| Backup | Legítimo interesse |

---

## Direitos do titular (art. 18)

Implementação técnica:

### 1. Confirmação e acesso
- Usuário logado vê seus dados em `/perfil` e `/dashboard`
- Endpoint futuro: `GET /api/lgpd/meus-dados` (export JSON completo)

### 2. Correção
- Atualizar via `/perfil`
- Atualizar anúncio via `/anuncios`

### 3. Anonimização, bloqueio ou eliminação
- **Anonimização**: substituir nome/email por hash, manter histórico estatístico
- **Bloqueio**: desativar conta sem deletar (campo `ativo = false`)
- **Eliminação**: soft delete (`deleted_at`) + cleanup job após 90 dias

### 4. Portabilidade
- Export JSON com todos os dados do usuário
- Formato: JSON estruturado com schema documentado

### 5. Eliminação de dados consentidos
- "Excluir minha conta" no dashboard
- Job: 90 dias após `deleted_at`, dados pessoais são anonimizados (mantém ID e estatísticas)

### 6. Informação sobre compartilhamento
- Política de privacidade lista TODOS os terceiros:
  - Supabase (hosting do banco)
  - Vercel (hosting da aplicação)
  - Upstash (cache)
  - Cloudflare (CDN/WAF)
  - Sentry (error tracking)

### 7. Revogação de consentimento
- Botão "Sair da newsletter" em todos os emails
- Toggle em `/perfil/preferencias`

---

## DPO (Data Protection Officer)

**Encarregado de Proteção de Dados:**
- Nome: [definir]
- E-mail: **dpo@atriaon.com.br**
- Telefone: (67) 9XXXX-XXXX

Solicitações de titular: respondidas em **até 15 dias**.

---

## Incident Response (violação de dados)

Em caso de vazamento confirmado:

1. **0–24h**: Conter o incidente, documentar
2. **24–48h**: Investigar escopo (quais dados, quantos titulares)
3. **48–72h**: **Notificar a ANPD** via canal oficial
4. **72h–7 dias**: Notificar titulares afetados por e-mail
5. **7–30 dias**: Publicar post-mortem público anonimizado

**Conteúdo da notificação à ANPD:**
- Descrição da natureza da violação
- Dados afetados (categorias, quantidade)
- Identificação do encarregado (DPO)
- Medidas técnicas adotadas
- Riscos relacionados
- Medidas de mitigação

---

## Dados sensíveis

❌ **Não coletamos** dados sensíveis (art. 5º, II):
- Origem racial/étnica
- Convicção religiosa
- Opinião política
- Saúde, vida sexual
- Dado genético/biométrico

Se um dia for necessário (improvável), exigirá consentimento específico e separado.

---

## Cookies

### Categorias

| Categoria | Cookies | Base legal |
|---|---|---|
| **Essenciais** | sessão Supabase, CSRF | Legítimo interesse |
| **Analytics** | Google Analytics (opcional) | Consentimento |
| **Marketing** | Não usamos | — |

Banner de cookies obrigatório se ativar analytics.

---

## Retenção de dados

| Dado | Retenção |
|---|---|
| Conta ativa | Enquanto ativa |
| Conta deletada | 90 dias (depois anonimizada) |
| Audit log | 1 ano |
| Logs Nginx | 30 dias |
| Backups | 30 dias |
| Email marketing | Até descadastro |

---

## Transferência internacional

⚠️ **Supabase e Vercel** podem hospedar dados em servidores fora do Brasil (EUA, UE).

Mitigação:
- Selecionamos região mais próxima (São Paulo quando disponível)
- Vercel: edge functions rodam globalmente, mas dados ficam no Supabase
- Cláusulas contratuais padrão aplicáveis

Informado na política de privacidade.

---

## Auditoria interna

- **Mensal**: revisar logs de acesso a dados pessoais
- **Trimestral**: revisar permissões de admin
- **Anual**: pentest + revisão completa do programa LGPD
- **Sempre**: incorporar privacy-by-design em features novas

---

## DPIA (Avaliação de Impacto)

Conduzir DPIA antes de:
- Lançar nova feature que processe categoria nova de dados
- Compartilhar dados com novo terceiro
- Implementar profiling/decisão automatizada
- Coletar dados sensíveis ou de crianças

Template em `/docs/templates/dpia.md` (a criar).

---

## Recursos

- Lei: http://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/L13709compilado.htm
- ANPD: https://www.gov.br/anpd
- Guia ANPD: https://www.gov.br/anpd/pt-br/documentos-e-publicacoes

---

## Contato

Para questões de privacidade ou exercício de direitos:

📧 **dpo@atriaon.com.br**

Resposta em até **15 dias úteis**.
