import { InstitucionalLayout } from '@/components/ui/InstitucionalLayout';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Política de Privacidade' };

export default function PrivacidadePage() {
  return (
    <InstitucionalLayout title="Política de Privacidade" subtitle="Última atualização: maio de 2026">
      <h2>1. Quem somos</h2>
      <p>
        <strong>ServiçosFácil</strong>, desenvolvido pela Atriaon Tecnologia & Inovação Digital,
        respeita sua privacidade e leva a sério a proteção dos seus dados pessoais.
      </p>

      <h2>2. Dados que coletamos</h2>
      <h3>Você nos fornece:</h3>
      <ul>
        <li>Nome, e-mail, telefone, cidade, estado</li>
        <li>Dados do anúncio (descrição, serviços, fotos)</li>
        <li>Avaliações e mensagens</li>
        <li>Senha (criptografada com bcrypt)</li>
      </ul>
      <h3>Coletados automaticamente:</h3>
      <ul>
        <li>IP (com hash para anonimização)</li>
        <li>Navegador e dispositivo (user-agent)</li>
        <li>Localização aproximada via GPS — <strong>apenas com sua permissão</strong></li>
        <li>Cookies essenciais e (com consentimento) analytics</li>
      </ul>

      <h2>3. Por que coletamos (finalidade)</h2>
      <ul>
        <li>Permitir cadastro e login</li>
        <li>Conectar clientes e prestadores</li>
        <li>Personalizar a experiência (busca por proximidade)</li>
        <li>Segurança e prevenção a fraudes (audit log)</li>
        <li>Cumprir obrigações legais</li>
      </ul>

      <h2>4. Compartilhamento</h2>
      <p>Compartilhamos dados estritamente necessários com:</p>
      <ul>
        <li><strong>Supabase</strong> — hospedagem do banco e autenticação</li>
        <li><strong>Vercel</strong> — hospedagem da aplicação</li>
        <li><strong>Cloudflare</strong> — CDN e proteção DDoS</li>
        <li><strong>Upstash</strong> — rate limiting</li>
        <li><strong>SendGrid</strong> — e-mails transacionais (opcional)</li>
        <li><strong>Sentry</strong> — monitoramento de erros (opcional)</li>
      </ul>
      <p>Não vendemos seus dados a terceiros.</p>

      <h2>5. Cookies</h2>
      <p>Usamos cookies essenciais (sessão, CSRF) e, com seu consentimento, cookies analíticos.</p>

      <h2>6. Segurança</h2>
      <ul>
        <li>HTTPS obrigatório em toda comunicação</li>
        <li>Row-Level Security (RLS) no banco de dados</li>
        <li>Senhas com hash bcrypt</li>
        <li>Rate limiting e WAF</li>
        <li>Audit log de acessos sensíveis</li>
        <li>Backups diários criptografados</li>
      </ul>

      <h2>7. Seus direitos (LGPD)</h2>
      <p>Você pode, a qualquer momento:</p>
      <ul>
        <li>Acessar seus dados (em /perfil)</li>
        <li>Corrigir ou atualizar</li>
        <li>Solicitar exclusão (em /perfil → "Excluir conta")</li>
        <li>Portar dados (export JSON)</li>
        <li>Revogar consentimentos</li>
      </ul>
      <p>Saiba mais em <a href="/lgpd">nossa página LGPD</a>.</p>

      <h2>8. Retenção</h2>
      <table>
        <thead><tr><th>Dado</th><th>Retenção</th></tr></thead>
        <tbody>
          <tr><td>Conta ativa</td><td>Enquanto ativa</td></tr>
          <tr><td>Conta excluída</td><td>90 dias (depois anonimizada)</td></tr>
          <tr><td>Audit log</td><td>1 ano</td></tr>
          <tr><td>Logs de servidor</td><td>30 dias</td></tr>
          <tr><td>Backups</td><td>30 dias</td></tr>
        </tbody>
      </table>

      <h2>9. Crianças</h2>
      <p>Não coletamos dados de menores de 18 anos sem autorização do responsável.</p>

      <h2>10. Alterações</h2>
      <p>
        Atualizações nesta política serão notificadas por e-mail ou banner no site.
      </p>

      <h2>11. Contato — DPO</h2>
      <p>
        <strong>Encarregado de Proteção de Dados (DPO):</strong><br/>
        E-mail: <a href="mailto:dpo@atriaon.com.br">dpo@atriaon.com.br</a><br/>
        Resposta em até 15 dias úteis.
      </p>
    </InstitucionalLayout>
  );
}
