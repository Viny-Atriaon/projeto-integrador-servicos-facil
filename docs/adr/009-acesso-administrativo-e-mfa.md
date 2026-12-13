# ADR-009: Papel administrativo no banco e MFA obrigatório
> Data: 2026-11-15 · Status: aceito · Decisor: Vinicius Dourado

## Contexto
O super admin era "a sessão cujo e-mail é X", com o e-mail fixo em três arquivos e uma página pública
que criava a conta. O admin de moderação era `profiles.role = 'admin'`, sem segundo fator, e as ações de
moderação (server actions) não conferiam o papel de quem chamava. Nenhuma conta tinha papel de admin,
então os anúncios ficavam pendentes para sempre. exige MFA em papel administrativo.

## Decisão
1. Dois papéis em `profiles.role`: `admin` (moderação: `/admin`) e `super_admin` (dono do SaaS:
   `/super-admin` e também `/admin`). Papel administrativo é dado só por operação (SQL documentado em
   `docs/OPERACOES.md`), nunca por cadastro; a política `profiles_update_own` já impede o usuário de
   mudar o próprio papel.
2. MFA por TOTP do Supabase Auth, obrigatório para os dois papéis: sem sessão `aal2` o servidor
   redireciona para `/seguranca/mfa` e o banco também recusa (`is_admin()` e `is_super_admin()` exigem
   `aal2` no JWT — migration 021). Senha vazada sozinha não abre nada administrativo.
3. Uma checagem só no servidor (`src/lib/auth/acesso.ts`): página, rota de API e server action. Toda
   server action administrativa confere de novo, porque é endpoint público por baixo.
4. Sai a página pública `/configurar-super-admin` e a rota que dizia se a conta existia.

## Alternativas rejeitadas
- Lista de e-mails em variável de ambiente — papel continua fora do banco, e o RLS não enxerga.
- MFA só no front — o banco é exposto pela chave pública; precisa valer na política.
- MFA por SMS — custo por mensagem e mais fraco que TOTP.

## Consequências
- No primeiro acesso depois do deploy, o super admin cadastra o app autenticador (QR code).
- Perder o celular sem código de recuperação = recuperar o fator pelo painel do Supabase (dono da conta).
