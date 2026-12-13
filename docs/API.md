# 📡 API Reference

Base URL: `https://servico.atriaon.com.br/api`

Todas as respostas em JSON. Autenticação via cookies (Supabase Auth com PKCE).

---

## Envelope de erro (— vale sobre o resto deste arquivo)

```json
{ "error": { "code": "PLANO_SEM_ACESSO", "message": "texto para a pessoa", "requestId": "uuid", "detalhes": {} } }
```

Toda resposta traz `x-request-id`. Rotas antigas ainda podem devolver `{ "error": "texto" }`; o front lê os
dois formatos (`src/lib/api/mensagem-erro.ts`). Codes estáveis (`src/lib/api/erros.ts`):

| code | HTTP | quando |
|---|---|---|
| `NAO_AUTENTICADO` | 401 | sem sessão |
| `ACESSO_NEGADO` | 403 | sem o papel exigido |
| `MFA_OBRIGATORIO` | 403 | rota administrativa sem MFA verificado na sessão (ADR-009) |
| `PLANO_SEM_ACESSO` | 403 | o pacote não inclui a funcionalidade — `detalhes.funcionalidade` |
| `PLANO_LIMITE_ATINGIDO` | 403 | chegou ao limite do pacote — `detalhes.funcionalidade`, `detalhes.limite` |
| `NAO_ENCONTRADO` | 404 | recurso inexistente ou de outra pessoa |
| `CONFLITO` | 409 | duplicidade |
| `ENTRADA_INVALIDA` | 422 | validação |
| `MUITAS_REQUISICOES` | 429 | rate limit (com `Retry-After`) |
| `ERRO_INTERNO` | 500 | inesperado (detalhe só no log, pelo requestId) |
| `SERVICO_EXTERNO_INDISPONIVEL` | 502/503 | banco/Redis/gateway fora — em login, falha fechada (503) |

### Funcionalidade por pacote (ADR-004)
| Rota | Exige |
|---|---|
| `POST /api/prestadores` | `anuncios.max` (gatilho no banco) |
| `POST /api/fotos` | `fotos.max_por_anuncio` (gatilho no banco) |
| `POST /api/microsite` | `microsite.ativo` |
| `POST /api/microsite/dominio` | `microsite.dominio_proprio` |
| `POST /api/orcamentos`, `PATCH /api/orcamentos/:id`, `POST/PATCH /api/servicos-catalogo`, `PATCH /api/perfil/logo-proposta` | `orcamentos.ativo` |
| `POST /api/clientes`, `PATCH /api/clientes/:id` | `crm.ativo` |

Ler e apagar os próprios dados nunca depende do pacote.

### Outras rotas novas
- `POST /api/telemetria/erro` — erro do navegador (`{mensagem, stack?, digest?, escopo?, url?}`, campos
  extras recusados com 422, corpo ≤ 8 KB); responde 204. Público, contido pelo rate limit de API.

---

## Convenções

### Status codes
| Code | Significado |
|---|---|
| 200 | OK |
| 201 | Created |
| 400 | Bad Request (validação) |
| 401 | Não autenticado |
| 403 | Sem permissão / CSRF |
| 404 | Não encontrado |
| 409 | Conflito (duplicata) |
| 413 | Payload muito grande |
| 429 | Rate limit excedido |
| 500 | Erro interno |

### Erros padronizados
```json
{
  "error": "Mensagem amigável em pt-BR",
  "details": { "campo": ["mensagem"] }   // opcional, só em 400
}
```

### Rate Limits
| Endpoint | Limite |
|---|---|
| `/api/auth/*` | 5 req/min/IP |
| `/api/*` | 30 req/min/IP |

Headers retornados:
- `X-RateLimit-Limit`
- `X-RateLimit-Remaining`
- `Retry-After` (quando 429)

---

## Endpoints

### Health Check

#### `GET /api/health`
Verifica se a aplicação está no ar.

**Auth:** não requer.

**Response 200:**
```json
{ "status": "ok", "timestamp": "2026-05-13T12:00:00Z", "version": "1.0.0" }
```

---

### Autenticação

#### `GET /api/auth/callback?code=...&next=/dashboard`
Callback OAuth — recebe redirect do Supabase após verificação de e-mail ou OAuth login.

**Não chame diretamente.**

#### `POST /api/auth/logout`
Encerra sessão do usuário.

**Response:** 302 redirect para `/`.

---

### Prestadores

#### `GET /api/prestadores?categoria=encanador&cidade=corumba&q=encanamento&page=1`
Lista prestadores com filtros + ordenação aleatória.

**Auth:** não requer.

**Query params (todos opcionais):**
- `categoria` — slug da categoria
- `cidade` — busca parcial (ilike %x%)
- `q` — busca full-text (português) em nome e descrição
- `page` — paginação (default: 1)

**Response 200:**
```json
{
  "data": [
    {
      "id": "uuid",
      "slug": "joao-encanamentos",
      "nome_exibicao": "João Encanamentos",
      "descricao": "...",
      "servicos": ["Desentupimento", "Troca de canos"],
      "categoria_nome": "Encanador",
      "categoria_emoji": "🔧",
      "cidade": "Corumbá",
      "estado": "MS",
      "logo_url": "https://...",
      "destaque": true,
      "visualizacoes": 142
    }
  ],
  "page": 1,
  "perPage": 24
}
```

#### `POST /api/prestadores`
Cria novo anúncio. **Auth requerida.**

**Body (JSON):**
```json
{
  "categoria_id": "uuid",
  "nome_exibicao": "João Encanamentos",
  "descricao": "Mínimo 20 caracteres...",
  "servicos": ["Desentupimento", "..."],
  "telefone": "67999999999",
  "whatsapp": "67999999999",
  "email_contato": "opcional@email.com",
  "cidade": "Corumbá",
  "estado": "MS",
  "bairros": ["Centro", "Cristo Rei"],
  "horario_atendimento": "Seg-Sex 8h–18h",
  "logo_url": "https://..."
}
```

**Response 201:**
```json
{ "data": { "id": "uuid", "slug": "joao-encanamentos" } }
```

**Errors:**
- 400: validação Zod falhou (`details` com campos)
- 401: não autenticado
- 409: usuário já tem anúncio nessa categoria

#### `GET /api/prestadores/[id]`
Detalhes de um prestador.

**Response 200:**
```json
{
  "data": {
    "id": "uuid",
    "nome_exibicao": "...",
    "descricao": "...",
    "telefone": "67999999999",
    ...
    "categorias": { "slug": "encanador", "nome": "Encanador", "emoji": "🔧" }
  }
}
```

#### `PATCH /api/prestadores/[id]`
Atualiza anúncio. **Auth requerida, só o dono.**

**Body:** mesmos campos do POST, todos opcionais.

#### `DELETE /api/prestadores/[id]`
Soft delete (marca `deleted_at`, muda status para `pausado`).

**Response:** `{ "ok": true }`

---

### Upload

#### `POST /api/upload`
Upload de imagem (logo ou foto). **Auth requerida.**

**Body:** `multipart/form-data`
- `file` — arquivo (max 2MB para avatar, 5MB para foto)
- `bucket` — `"avatars"` ou `"fotos"`

**Validações:**
- MIME: `image/jpeg | image/png | image/webp | image/gif`
- Magic number validado (não confia só no mime)
- Tamanho ≤ limit do bucket
- Salva em `bucket/user_id/timestamp-uuid.ext`

**Response 200:**
```json
{
  "url": "https://xxx.supabase.co/storage/v1/object/public/avatars/user_id/timestamp-uuid.jpg",
  "path": "user_id/timestamp-uuid.jpg"
}
```

**Errors:**
- 400: tipo inválido / magic number errado / sem arquivo
- 401: não autenticado
- 413: arquivo grande demais

---

## Webhooks (futuro)

Endpoints planejados para integrações:

- `POST /api/webhooks/supabase` — eventos do banco
- `POST /api/webhooks/pagamento` — quando integrar Pagar.me

---

## SDK / Client Code

### Usando do navegador
```ts
import { createClient } from '@/lib/supabase/client';

const supabase = createClient();
const { data, error } = await supabase
  .from('prestadores')
  .select('*')
  .eq('status', 'ativo');
// RLS limita automaticamente
```

### Usando da API
```ts
const res = await fetch('/api/prestadores', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ /* ... */ }),
});
```

---

## CORS

Apenas mesmo origem (`servicosfacil.com.br`).
Outras origens são bloqueadas no middleware (CSRF check).

Para integrações de parceiros, contate atriaon@atriaon.com.br para configurar allow-list.
