# GLOSSÁRIO — ServiçosFácil
> Um termo por conceito. Nome novo de tabela, rota ou tela confere aqui antes.

| Termo | Significa | No código |
|---|---|---|
| Prestador | Profissional ou empresa que anuncia e assina um pacote. É o cliente do SaaS. | `profiles.role = 'prestador'`, tabela `prestadores` |
| Cliente | Pessoa que procura serviço no marketplace. | `profiles.role = 'cliente'` |
| Cliente do prestador | Contato no mini CRM do prestador (não tem login). | `clientes_crm` |
| Anúncio | Perfil público do prestador no marketplace. | `prestadores` (status `anuncio_status`) |
| Microsite | Site próprio do prestador em `/[slug]` ou domínio dele. | `microsites` |
| Pacote | O que o prestador assina; libera funcionalidades e limites. | `planos` |
| Funcionalidade | Item do catálogo que um pacote liga ou limita (chave estável). | `src/lib/entitlements/catalogo.ts` |
| Direitos | O que um prestador pode usar agora, resolvido pela assinatura. | `getDireitos()` |
| Assinatura | Vínculo recorrente prestador ↔ pacote num gateway. | `assinaturas` |
| Carência | Dias após uma cobrança falhar em que o pacote continua valendo. | `assinaturas.status = 'em_carencia'` |
| Gateway | Provedor de pagamento (Asaas, Stripe, Mercado Pago, PayPal, Pagar.me, PagBank). | `gateway_configs`, `src/lib/payments/` |
| Patrocínio | Destaque pago avulso no marketplace (banner, boost, pin). | `patrocinios` |
| Orçamento | Proposta de preço do prestador para um cliente, com link público. | `orcamentos`, `/proposta/[token]` |
| Ordem de serviço (OS) | Trabalho agendado/executado a partir de um orçamento aprovado. | (F18) |
| Job / pedido | Pedido de serviço publicado por um cliente para receber cotações. | `jobs`, `cotacoes` |
| Super admin | Dono do SaaS (Atriaon): pacotes, cobrança, gateways. | `/super-admin` |
| Admin | Moderador do marketplace: aprova anúncios e avaliações. | `profiles.role = 'admin'`, `/admin` |
