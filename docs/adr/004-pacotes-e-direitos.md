# ADR-004: Pacotes, funcionalidades e direitos de acesso
> Data: 2026-11-15 · Status: aceito (valores iniciais provisórios — o Vinicius ajusta no painel) · Decisor: Vinicius Dourado

## Contexto
O Vinicius quer, no super admin, criar, ocultar, excluir e publicar pacotes que ativam funcionalidades
no sistema. Hoje `planos` tem `features` (texto de vitrine) e `acessos` (JSON livre) que nenhum código
consulta: o pacote não libera nem bloqueia nada.

## Decisão
1. **Catálogo de funcionalidades no código** (`src/lib/entitlements/catalogo.ts`): cada funcionalidade
   tem chave estável (`microsite.dominio_proprio`, `whatsapp.api_oficial`, `gestao.financeiro`...),
   nome, descrição e tipo (liga/desliga ou limite numérico). Chave nova só nasce com o código que a usa.
2. **Pacote** guarda, por chave, o valor (ligado ou limite). Estados: `rascunho` → `publicado` ⇄
   `oculto` → `arquivado`. Só `publicado` aparece em `/planos`; `oculto` continua valendo para quem já
   assina; excluir de verdade só pacote sem nenhuma assinatura (com assinatura vira `arquivado` —
   registro financeiro nunca some).
3. **Resolvedor de direitos no servidor** (`getDireitos(userId)`): assinatura em dia ou em carência →
   pacote dela; senão → pacote grátis padrão. Cache curto (≤ 60 s) com invalidação na mudança de
   assinatura. Toda rota de funcionalidade paga chama `exigirDireito()` e responde
   `403 {code: "PLANO_SEM_ACESSO"}` ou `{code: "PLANO_LIMITE_ATINGIDO"}`.
   Limite contado com verificação atômica no banco.
4. **Entrada:** existe um pacote grátis padrão (marcado `padrao_gratis`). Teste grátis de pacote pago
   é configurável por pacote (`dias_teste`, 0 = sem teste). Valores iniciais: pacote grátis com 1
   anúncio e microsite básico; 0 dias de teste. O Vinicius não escolheu na entrevista de 2026-11-15:
   ficou configurável no painel, com a recomendação como padrão.

## Alternativas rejeitadas
- Funcionalidades livres digitadas no painel — nada no código saberia o que bloquear.
- Checar direito só no front — esconder botão não é limite.

## Consequências
- Funcionalidade nova paga = chave no catálogo + `exigirDireito()` na rota + gate na tela.
- Pacote publicado com assinantes não pode perder funcionalidade sem aviso: o painel avisa quantos
  assinantes serão afetados antes de salvar.
