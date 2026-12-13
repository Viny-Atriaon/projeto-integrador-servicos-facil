# ADR-005: Cobrança recorrente com vários gateways
> Data: 2026-11-15 · Status: aceito (carência inicial provisória — o Vinicius ajusta no painel) · Decisor: Vinicius Dourado

## Contexto
O Vinicius quer cobrança automática pronta para conectar e ativar com Asaas, Stripe, Mercado Pago,
PayPal e "algum outro que fizer sentido". O código atual cobra só pagamento avulso (patrocínio) e
ativa assinatura por gatilho de banco na transação paga, sem renovação nem inadimplência.

## Decisão
1. **Gateways:** Asaas (PIX, boleto e cartão recorrentes — forte no Brasil), Stripe (cartão, Billing),
   Mercado Pago (assinaturas/preapproval), PayPal (Subscriptions) e **Pagar.me** como quinto: tem
   assinatura recorrente madura em cartão e boleto e o adaptador avulso já existe. PagBank segue só
   para avulsos.
2. **O gateway é a fonte da verdade**. Espelho local mínimo em `assinaturas` +
   `assinatura_eventos` (append-only). Acesso liberado só por webhook assinado e confirmado.
3. **Máquina de estados só-para-frente:** `aguardando_pagamento` → `ativa` → `em_carencia` →
   `suspensa` → `cancelada`/`expirada`; volta de `em_carencia`/`suspensa` para `ativa` só com
   pagamento confirmado. Evento fora de ordem ou repetido (mesmo `provider` + `event_id`) não muda nada.
4. **Inadimplência:** falhou a cobrança → `em_carencia` por N dias (configuração global, padrão 7),
   avisando por e-mail e no painel; vencida a carência → `suspensa` e o prestador cai para o pacote
   grátis. Nada é apagado. O Vinicius não escolheu na entrevista: ficou configurável, padrão = recomendado.
5. **Credenciais** cifradas em `gateway_configs` (só chave de serviço), com modo `sandbox`/`producao`,
   botão "testar conexão" e segredo de webhook por gateway.
6. **Reconciliação diária** consulta no gateway as assinaturas ativas/em carência e corrige o espelho.
7. Interface única `GatewayAssinatura` (criar cliente, criar assinatura, cancelar, consultar,
   validar webhook e traduzir evento) — um adaptador por gateway, uma fase por gateway.

## Alternativas rejeitadas
- Cobrança recorrente feita por nós (cobrar todo mês um pagamento avulso) — guardar cartão é PCI;
  gateways já fazem retentativa e cobrança automática.
- Um gateway só — o Vinicius quer escolha; a interface única mantém o custo marginal baixo.

## Consequências
- Cada gateway exige a conta do Vinicius para validar em sandbox; sem credencial o adaptador fica
  pronto e testado com respostas simuladas, mas desligado.
- Troca de pacote vale no próximo ciclo (proration fora do escopo). No MVP, quem tem assinatura ativa
  cancela e assina o outro pacote (o checkout recusa uma segunda assinatura viva).
- **Provisório (2026-11-15, confirmar com o Vinicius):** cupom vale para todas as cobranças da assinatura
  enquanto ela durar (o valor com desconto vai para o gateway). Alternativa: só na 1ª cobrança.
- CPF/CNPJ é pedido no checkout: os gateways brasileiros exigem para emitir a cobrança.

## Decisões dos adaptadores (F8–F12, 2026-11-15)
| Gateway | Formas | Página de pagamento | Como o webhook é conferido |
|---|---|---|---|
| Asaas | PIX, boleto, cartão | fatura do Asaas (`invoiceUrl`) | token próprio no cabeçalho `asaas-access-token` (tempo constante) |
| Stripe | cartão | Checkout Session (`mode=subscription`) | HMAC-SHA256 de `t.corpo` (`Stripe-Signature`), tolerância 5 min, só `v1` |
| Mercado Pago | cartão | `init_point` da preapproval | `x-signature` (HMAC do manifesto) **e** estado lido de volta na API |
| PayPal | cartão/saldo PayPal | link `approve` da assinatura | API `verify-webhook-signature` com o nosso `webhook_id`; `cert_url` só de `*.paypal.com` |
| Pagar.me | boleto | PDF/URL do boleto da 1ª fatura | autenticação básica (se configurada) **e** estado lido de volta na API |

- **Modelo "puxar"** (Mercado Pago e Pagar.me): o aviso só diz "algo mudou em X"; o estado vem da API do
  gateway com a nossa chave. Motivo: a documentação pública desses dois não fecha todos os detalhes da
  assinatura do aviso (formato do `ts` no MP; nenhum esquema documentado no Pagar.me) — puxando, um aviso
  forjado ou repetido não muda nada que o gateway não confirme.
- **Pagar.me só no boleto:** cartão lá exige coletar o número do cartão na nossa página (checkout
  transparente) e traria o servidor para o escopo PCI. Cartão fica com Stripe, Mercado Pago e PayPal.
- **Id externo provisório (Stripe):** a assinatura `sub_` só existe depois do Checkout; grava-se a sessão
  `cs_` e o primeiro evento que traz `metadata.assinatura_id` troca pelo definitivo — só se o gravado for
  provisório; id definitivo diferente é recusado (não sequestra a linha de outra pessoa).
- **Reconciliação sem inventar pagamento:** `consultar` só devolve fim de período quando ele significa
  período PAGO (Stripe `active`); teste grátis e gateways sem esse dado devolvem só o status.
- **Fatura zerada do Stripe** (início de teste) não é pagamento: ignorada.
- **Não verificado contra os gateways de verdade:** tudo foi testado com respostas simuladas; cada um
  precisa de uma rodada no sandbox com a conta do Vinicius.
