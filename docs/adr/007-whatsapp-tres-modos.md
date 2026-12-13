# ADR-007: WhatsApp em três modos
> Data: 2026-11-15 · Status: aceito · Decisor: Vinicius Dourado

## Contexto
O Vinicius pediu, em 2026-11-15: link + API oficial, e também a opção de usar APIs não oficiais,
além do link com mensagens prontas.

## Decisão
Três modos, escolhidos pelo prestador conforme o pacote:
1. **Link + mensagens prontas** — botão flutuante e links `wa.me` com texto pré-preenchido e
   biblioteca de modelos com variáveis. Sem conexão de número. Disponível a todos.
2. **API oficial (Meta WhatsApp Cloud API)** — o prestador conecta o número dele (conta Meta própria);
   envio e recebimento por webhook assinado (`X-Hub-Signature-256`). Sem risco de banimento.
3. **APIs não oficiais** — provedor configurável (Evolution API e compatíveis por URL + chave). O painel
   mostra aviso claro de risco de banimento do número. Não usamos a instância Evolution do servidor da
   Atriaon por padrão: cada conexão por QR consome memória numa máquina que já é o teto de produção;
   o super admin pode cadastrar um servidor Evolution para os prestadores.
Os modos 2 e 3 implementam a mesma interface (`ProvedorWhatsApp`: enviar, validar webhook, traduzir
mensagem recebida), então as conversas no painel não dependem do modo.

## Alternativas rejeitadas
- Só API oficial — o Vinicius pediu também as não oficiais.
- Evolution do servidor como padrão para todos — memória e CPU do host de produção.

## Consequências
- Tokens dos provedores são segredos: cifrados como os de gateway.
- O modo 3 depende de software de terceiros sem garantia; falha dele não pode derrubar o painel
  (timeout + circuit breaker — /).

## Decisões da implementação (F15–F16, 2026-11-15)
- **Modo 1** não guarda nada do cliente: monta `wa.me` com o texto. Mensagens prontas do prestador em
  `mensagens_prontas` (só o dono, teto 50); 6 modelos iniciais no código; variável sem valor fica
  visível (`{servico}`) para a pessoa completar; `preencher` usa `Object.hasOwn` (nada de protótipo).
- **Modo 2:** uma URL de webhook por conexão (`/api/webhooks/whatsapp/<id>`) — cada prestador usa o app
  dele na Meta, então o segredo certo (app secret) é escolhido ANTES de ler o corpo. `verify_token` é
  gerado por nós e mantido ao trocar credenciais. Tokens cifrados com a mesma chave dos gateways; a
  tabela de conexões não é legível pela sessão do usuário. Conversas/mensagens: o dono só LÊ; quem
  escreve é o servidor (webhook assinado e envio), para nenhuma "mensagem recebida" ser forjada.
- **Janela de 24 h da Meta:** texto livre fora dela vira erro explicado; envio de modelo aprovado fica
  para depois (precisa do cadastro dos modelos na Meta).
- **Caixa de conversas** atualiza a cada 10 s com a aba visível (sem tempo real por enquanto).
- **Direitos de pacote:** `whatsapp.api_oficial` e `whatsapp.nao_oficial` (super admin › Pacotes).
- **Modo 3 (F17):** o prestador informa o servidor Evolution DELE (não usamos a instância do servidor
  da Atriaon). Toda chamada passa por `requisicaoExterna` (só https, IP privado/loopback/
  link-local/CGNAT barrado no momento da conexão, sem seguir redirecionamento). A Evolution não assina
  os avisos: o segredo vai na URL do webhook (`?t=`), configurada por nós na instância ao testar.
  Disjuntor por servidor (3 falhas → 60 s sem chamar). Aceite do risco de bloqueio é obrigatório e fica
  gravado (`risco_aceito_em`). Uma conexão por prestador (oficial OU não oficial).
