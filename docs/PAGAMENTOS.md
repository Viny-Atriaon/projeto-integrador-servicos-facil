# 💳 Pagamentos — Multi-Gateway

Suportamos **4 gateways** simultaneamente. Usuário escolhe na hora do checkout.

| Gateway | PIX | Cartão | Boleto | Taxa PIX | Taxa Cartão |
|---|---|---|---|---|---|
| **Mercado Pago** | ✅ | ✅ | ✅ | 0,99% | 3,79% |
| **Pagar.me** | ✅ | ✅ | ✅ | 0,99% | 3,99% |
| **PagBank** | ✅ | ✅ | ✅ | **0,40%** | 2,99-4,99% |
| **Stripe** | ✅ | ✅ | ❌ | 1,2% | 3,99% + R$0,39 |

---

## Como funciona

```
┌───────────────────────────────────────────────────────┐
│ 1. Usuário clica "Contratar" em um plano              │
│ 2. Abre Modal de Checkout (CheckoutModal.tsx)         │
│ 3. Usuário escolhe: Provider + Método                 │
│ 4. POST /api/checkout                                 │
│ 5. Backend cria Transação (status: pendente)          │
│ 6. Chama getPaymentGateway(provider).createPayment()  │
│ 7. Gateway retorna URL ou QR PIX                      │
│ 8. Usuário paga                                       │
│ 9. Gateway envia webhook → /api/webhooks/{provider}   │
│ 10. Webhook atualiza Transação → status: pago         │
│ 11. Trigger SQL ativa o patrocínio automaticamente    │
│ 12. Notificação enviada ao usuário                    │
└───────────────────────────────────────────────────────┘
```

---

## 🧪 Modo desenvolvimento (sem credenciais)

Por padrão, todos os adapters operam em **modo MOCK** se não houver credenciais configuradas.

No mock:
- Retorna uma URL local de "sucesso"
- Click em "Pagar agora" → redireciona para `/checkout/sucesso?mock=true`
- Página de sucesso simula a aprovação atualizando o status para `pago`
- Trigger SQL ativa o patrocínio normalmente
- Perfeito para testar todo o fluxo end-to-end sem dinheiro real

---

## 🔧 Como configurar cada gateway

### 1. Mercado Pago

1. Acesse https://www.mercadopago.com.br/developers
2. **Suas integrações** → Crie uma aplicação
3. Copie:
   - **TEST Access Token** → `MP_ACCESS_TOKEN=TEST-xxx-xxx`
   - **Secret Webhooks** → `MP_WEBHOOK_SECRET=xxx`
4. Configure webhook em "Webhooks":
   - URL: `https://seudominio.com/api/webhooks/mercadopago`
   - Eventos: **Payments**

### 2. Pagar.me

1. Acesse https://dashboard.pagar.me
2. **Desenvolvedores** → **Chaves de API**
3. Copie a **Secret Key** (sk_test_xxx em sandbox)
   - `PAGARME_SECRET_KEY=sk_test_xxx`
4. Em **Webhooks**:
   - Crie endpoint: `https://seudominio.com/api/webhooks/pagarme`
   - Eventos: `charge.paid`, `charge.payment_failed`, `order.paid`
   - Copie o **HMAC Secret** → `PAGARME_WEBHOOK_SECRET=xxx`

### 3. PagBank

1. Acesse https://acesso.pagseguro.uol.com.br/integracao
2. Gere um **Token** da API v4 (Bearer)
   - `PAGBANK_TOKEN=xxx`
3. Em **Notificações**, configure:
   - URL: `https://seudominio.com/api/webhooks/pagbank`
   - Crie um token customizado → `PAGBANK_WEBHOOK_TOKEN=xxx`
4. Em produção, defina `PAGBANK_PRODUCTION=true`

### 4. Stripe

1. Acesse https://dashboard.stripe.com/test/apikeys
2. Copie:
   - **Secret key** → `STRIPE_SECRET_KEY=sk_test_xxx`
   - **Publishable key** → `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_xxx`
3. Em **Webhooks**:
   - Endpoint: `https://seudominio.com/api/webhooks/stripe`
   - Eventos: `checkout.session.completed`, `checkout.session.expired`, `payment_intent.succeeded`, `payment_intent.payment_failed`
   - Copie o **Signing secret** → `STRIPE_WEBHOOK_SECRET=whsec_xxx`

---

## 🔒 Segurança

### Validação de webhooks

Cada gateway tem sua forma de assinar webhooks. Implementamos verificação em todos:

| Gateway | Método de assinatura |
|---|---|
| Mercado Pago | HMAC-SHA256 com `x-signature` |
| Pagar.me | HMAC-SHA256 com `x-hub-signature` |
| PagBank | Token customizado em `x-authenticity-token` |
| Stripe | HMAC-SHA256 com `stripe-signature` (timestamp incluso) |

⚠️ **Sem o webhook secret configurado**, a assinatura não é validada (permitido só em DEV).

### Idempotência

Todo webhook é registrado em `webhook_events` com `external_event_id`. Webhook duplicado é detectado e ignorado.

### Anti-replay

Headers de timestamp são validados (Stripe), e o secret HMAC garante que o payload não pode ser forjado.

---

## 🧪 Testando localmente

### 1. Modo MOCK (sem credenciais)

```bash
npm run dev
```

Acesse `/patrocinar` → Contratar → "Pagar agora" → você verá a página de sucesso simulada.

### 2. Modo Sandbox (com credenciais TEST)

Preencha `.env.local` com chaves de teste e use:

#### Cartões de teste

| Gateway | Cartão | CVV | Validade |
|---|---|---|---|
| Mercado Pago | 5031 4332 1540 6351 | 123 | 11/30 |
| Pagar.me | 4111 1111 1111 1111 | 123 | 12/30 |
| PagBank | 4111 1111 1111 1111 | 123 | 12/30 |
| Stripe | 4242 4242 4242 4242 | 123 | 12/30 |

#### Webhooks locais (com ngrok ou similar)

```bash
# Em outro terminal, expor localhost via tunnel
npx localtunnel --port 3000
# ou
ngrok http 3000

# Use a URL pública nos webhooks dos gateways
```

---

## 📊 Tabelas do banco

### `transacoes`
Toda intenção de pagamento. Campos chave:
- `user_id`, `referencia_tipo`, `referencia_id`
- `valor`, `provider`, `metodo`, `status`
- `external_id` (ID no gateway), `external_payment_url`
- `webhook_payload` (debug), `webhook_recebido_em`

### `webhook_events`
Log de TODOS os webhooks recebidos. Garante idempotência via `(provider, external_event_id)`.

### Trigger
Quando `transacoes.status` muda para `'pago'`:
- Ativa o patrocínio correspondente
- Cria notificação para o usuário

---

## 🚀 Adicionando um novo gateway

1. Crie `src/lib/payments/providers/{nome}.ts` implementando `PaymentGateway`
2. Adicione ao `getPaymentGateway` em `src/lib/payments/index.ts`
3. Adicione ao enum no SQL: `ALTER TYPE payment_provider ADD VALUE 'novo'`
4. Adicione card no `CheckoutModal.tsx`
5. Configure env vars

A interface `PaymentGateway` garante que tudo funciona automaticamente.

---

## 💡 Próximos passos sugeridos

- [ ] **Antifraude** — integrar Cybersource ou ClearSale
- [ ] **Recorrência** — assinatura mensal de patrocínio (Asaas é melhor pra isso)
- [ ] **Split de pagamento** — comissão da plataforma + repasse ao prestador (Pagar.me Split)
- [ ] **Carteira / Saldo** — usuário compra créditos e gasta na plataforma
- [ ] **Reembolso automático** — via API se houver problema
- [ ] **Notas fiscais** — integrar emissor (NFE.io, eNotas, etc)
- [ ] **Conciliação** — relatório financeiro mensal por gateway

---

## 📞 Suporte dos gateways

| Gateway | Email | Telefone |
|---|---|---|
| Mercado Pago | desenvolvedores@mercadopago.com | 4003-1071 |
| Pagar.me | suporte@pagar.me | (11) 4000-7676 |
| PagBank | desenvolvedores@pagseguro.com | 4003-7000 |
| Stripe | support@stripe.com (chat 24/7) | (em inglês) |
