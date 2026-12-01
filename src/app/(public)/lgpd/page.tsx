import { InstitucionalLayout } from '@/components/ui/InstitucionalLayout';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'LGPD — Lei Geral de Proteção de Dados' };

export default function LGPDPage() {
  return (
    <InstitucionalLayout
      title="🇧🇷 LGPD"
      subtitle="Nosso compromisso com a Lei Geral de Proteção de Dados"
    >
      <p>
        Estamos em conformidade com a <strong>Lei 13.709/2018 (LGPD)</strong>, que regula o tratamento
        de dados pessoais no Brasil.
      </p>

      <h2>Seus direitos</h2>
      <p>Como titular de dados, você tem direito a:</p>
      <ol>
        <li><strong>Acessar</strong> seus dados em /perfil</li>
        <li><strong>Corrigir</strong> dados incorretos ou desatualizados</li>
        <li><strong>Solicitar exclusão</strong> (anonimização em 90 dias)</li>
        <li><strong>Portar</strong> seus dados em formato JSON</li>
        <li><strong>Revogar consentimentos</strong> a qualquer momento</li>
        <li><strong>Saber com quem compartilhamos</strong> (ver Privacidade)</li>
        <li><strong>Reclamar à ANPD</strong> (Autoridade Nacional)</li>
      </ol>

      <h2>Bases legais</h2>
      <ul>
        <li><strong>Consentimento</strong> — para cadastro, GPS, analytics</li>
        <li><strong>Execução de contrato</strong> — funcionamento do marketplace</li>
        <li><strong>Legítimo interesse</strong> — segurança, prevenção a fraudes</li>
        <li><strong>Obrigação legal</strong> — audit log, retenção fiscal</li>
      </ul>

      <h2>DPO (Encarregado)</h2>
      <p>
        <strong>E-mail:</strong> <a href="mailto:dpo@atriaon.com.br">dpo@atriaon.com.br</a><br/>
        <strong>Telefone:</strong> (67) 9XXXX-XXXX<br/>
        Resposta em até 15 dias úteis.
      </p>

      <h2>Em caso de incidente</h2>
      <p>
        Em caso de violação de dados que possa causar risco aos titulares, comunicamos a ANPD em até
        72 horas e os titulares afetados por e-mail.
      </p>

      <h2>Para solicitar exercício de direitos</h2>
      <p>
        Envie e-mail para <a href="mailto:dpo@atriaon.com.br">dpo@atriaon.com.br</a> ou use o
        formulário em <a href="/contato">/contato</a>.
      </p>

      <p className="mt-8 rounded-lg bg-blue-50 p-4 text-sm">
        <strong>ℹ️ Saiba mais:</strong> <a href="https://www.gov.br/anpd" target="_blank">Autoridade Nacional de Proteção de Dados (ANPD)</a>
      </p>
    </InstitucionalLayout>
  );
}
