# 💻 Guia de Desenvolvimento

Padrões, boas práticas e fluxo de trabalho para devs do time.

---

## Setup local

```bash
git clone <repo>
cd servicos-facil
npm install
cp .env.example .env.local      # preencher
npx supabase start              # banco local em Docker
npm run dev                     # http://localhost:3000
```

### Supabase local (Docker)
```bash
npx supabase start              # sobe DB local
npx supabase db reset           # zera + roda migrations + seed
npx supabase status             # mostra URLs e keys locais
npx supabase db diff -f nome    # gera migration a partir de mudanças
```

Quando você gera uma migration nova:
```bash
npx supabase db push            # aplica no remoto (cuidado em prod!)
```

---

## Estrutura de branches

```
main                # produção (auto-deploy)
develop             # staging
feat/<nome>         # features
fix/<nome>          # bugs
hotfix/<nome>       # urgências em prod
chore/<nome>        # tarefas técnicas (deps, ci, docs)
```

### Fluxo
1. Branch a partir de `develop`
2. Commits pequenos e atômicos
3. Pull Request para `develop`
4. Code review + CI green
5. Merge squash
6. `develop` → `main` (deploy auto)

---

## Convenções

### Commits (Conventional Commits)
```
feat: adiciona filtro por cidade
fix: corrige validação de telefone
docs: atualiza README
chore: bump deps
refactor: simplifica rate-limit
test: adiciona testes do schema
perf: otimiza query de listagem
```

### Naming
- Componentes: `PascalCase` (`PrestadorCard.tsx`)
- Hooks: `camelCase` com prefixo `use` (`usePrestador.ts`)
- Utils: `camelCase` (`formatPhone.ts`)
- Pasta de rotas Next: `kebab-case` (`recuperar-senha/`)
- Variáveis de ENV: `SCREAMING_SNAKE_CASE`

### TypeScript
- `strict: true` sempre
- `noUncheckedIndexedAccess: true` — arrays sempre `T | undefined`
- Evite `any`. Use `unknown` se precisar e narrow depois.
- Tipos derivados do Zod:
  ```ts
  export type PrestadorInput = z.infer<typeof prestadorSchema>;
  ```

---

## Padrões obrigatórios

### 1. Toda mutation passa por Zod

❌ Errado:
```ts
const body = await req.json();
await supabase.from('prestadores').insert(body);
```

✅ Certo:
```ts
const body = await req.json();
const parsed = prestadorSchema.safeParse(body);
if (!parsed.success) return badRequest(parsed.error);
await supabase.from('prestadores').insert(parsed.data);
```

### 2. Nunca confie em IDs do client sem RLS

❌ Errado:
```ts
await supabase.from('prestadores').delete().eq('id', body.id);
```

✅ Certo (RLS já garante, mas seja explícito):
```ts
await supabase.from('prestadores')
  .delete()
  .eq('id', body.id)
  .eq('user_id', user.id);  // dupla verificação
```

### 3. Sempre escape user content em HTML

React escapa automaticamente em `{}`. ⚠️ Cuidado com `dangerouslySetInnerHTML`:

```tsx
// Se PRECISAR mesmo:
<div dangerouslySetInnerHTML={{ __html: sanitizeRichText(html) }} />
```

### 4. Logs sem secrets ou PII

❌ Errado:
```ts
console.log('Login:', email, password);
```

✅ Certo:
```ts
console.log('Login attempt:', { userId: user?.id ?? 'anon' });
```

### 5. Tratamento de erros em Server Actions/Routes

```ts
try {
  // ...
} catch (err) {
  console.error('[ROUTE] /api/foo error:', err);
  // Não vaze a mensagem original ao usuário
  return NextResponse.json({ error: 'Algo deu errado' }, { status: 500 });
}
```

---

## Testes

### Unitários (Vitest)
- `src/**/*.test.ts`
- Foco em: validações, sanitização, utils puros

```ts
// schemas.test.ts
import { describe, it, expect } from 'vitest';
import { signupSchema } from './schemas';

describe('signupSchema', () => {
  it('rejeita senha fraca', () => {
    const r = signupSchema.safeParse({ password: '12345' });
    expect(r.success).toBe(false);
  });
});
```

### E2E (Playwright)
- `tests/e2e/*.spec.ts`
- Roda no CI em PRs para `main`
- Foco: fluxos críticos (cadastro, login, criar anúncio)

```bash
npm run test:e2e
npx playwright test --ui    # modo visual
```

---

## Performance

### Server Components > Client Components
- Renderize tudo que puder no servidor
- `'use client'` apenas quando precisa interagir

### Image Optimization
Sempre use `<Image />` do Next:
```tsx
import Image from 'next/image';
<Image src={url} alt="" width={200} height={200} loading="lazy" />
```

### Carregar JS sob demanda
```tsx
const Heavy = dynamic(() => import('./Heavy'), { ssr: false });
```

### Database queries
- Use índices apropriados
- Evite `select '*'` — peça campos específicos
- Pagine sempre (`limit`)
- `EXPLAIN ANALYZE` queries lentas

---

## Acessibilidade

Mandatório:
- Cores com contraste mínimo 4.5:1 (use https://webaim.org/resources/contrastchecker/)
- Todos os botões/inputs com `aria-label` quando ícone-only
- `<label>` em todo input
- Focus visible (já no globals.css)
- Navegação por teclado funcional
- `lang="pt-BR"` no HTML

Teste com:
- Lighthouse (Chrome DevTools)
- axe DevTools extensão
- VoiceOver (Mac) ou NVDA (Win)

---

## Code Review Checklist

Antes de aprovar:

- [ ] Build passou
- [ ] Lint passou
- [ ] Tests passaram
- [ ] Cobertura de testes mantida ou melhorada
- [ ] Sem `console.log` esquecido
- [ ] Sem secret no código
- [ ] Sem `// TODO` sem justificativa
- [ ] Validação Zod em mutations
- [ ] Mensagens de erro em pt-BR
- [ ] Strings UI em pt-BR
- [ ] Acessibilidade verificada
- [ ] Mobile/responsivo verificado
- [ ] Docs atualizadas se aplicável

---

## Debug

### Server Components
- `console.log` aparece no terminal do `npm run dev`
- Use `next/server`'s `NextResponse.next()` com headers para debug

### Supabase queries lentas
- Dashboard → Database → Query Performance
- `EXPLAIN ANALYZE` no SQL Editor

### Rate limit local
- Veja em `memCache` (fallback) ou Upstash dashboard

---

## Recursos

- Next.js: https://nextjs.org/docs
- Supabase: https://supabase.com/docs
- Capacitor: https://capacitorjs.com/docs
- Tailwind: https://tailwindcss.com/docs
- Zod: https://zod.dev
