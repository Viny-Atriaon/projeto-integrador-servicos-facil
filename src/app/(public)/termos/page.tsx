import { InstitucionalLayout } from '@/components/ui/InstitucionalLayout';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Termos de Uso' };

export default function TermosPage() {
  return (
    <InstitucionalLayout title="Termos de Uso" subtitle="Última atualização: maio de 2026">
      <h2>1. Aceitação dos Termos</h2>
      <p>
        Ao usar a plataforma ServiçosFácil, você concorda com estes Termos de Uso. Se não concordar,
        não utilize nossos serviços.
      </p>

      <h2>2. O Serviço</h2>
      <p>
        ServiçosFácil é uma plataforma de classificados que conecta clientes a prestadores de serviços.
        Não somos parte das transações entre clientes e prestadores — apenas facilitamos o contato.
      </p>

      <h2>3. Cadastro e Conta</h2>
      <p>Você é responsável por:</p>
      <ul>
        <li>Fornecer informações verdadeiras, completas e atualizadas</li>
        <li>Manter a confidencialidade de sua senha</li>
        <li>Notificar imediatamente uso não autorizado da conta</li>
        <li>Ter pelo menos 18 anos ou autorização do responsável legal</li>
      </ul>

      <h2>4. Conduta do Usuário</h2>
      <p>É proibido:</p>
      <ul>
        <li>Postar conteúdo falso, enganoso, ofensivo ou ilegal</li>
        <li>Fazer engenharia reversa, scraping ou uso automatizado da plataforma</li>
        <li>Tentar acesso não autorizado a contas ou dados</li>
        <li>Anunciar serviços ilegais ou que violem direitos de terceiros</li>
        <li>Criar múltiplas contas para mesma finalidade</li>
      </ul>

      <h2>5. Anúncios e Avaliações</h2>
      <p>
        Reservamos o direito de remover, sem aviso prévio, qualquer anúncio ou avaliação que viole
        estes termos ou a legislação brasileira. Avaliações são moderadas antes da publicação.
      </p>

      <h2>6. Patrocínios e Pagamentos</h2>
      <p>
        Serviços patrocinados são contratados conforme catálogo vigente. Pagamentos não são reembolsáveis
        após início da veiculação, exceto em casos previstos pela legislação consumerista.
      </p>

      <h2>7. Limitação de Responsabilidade</h2>
      <p>
        Não nos responsabilizamos pela qualidade, segurança ou legalidade dos serviços prestados.
        Recomendamos sempre verificar credenciais, contratar profissionais com nota fiscal e formalizar
        acordos por escrito.
      </p>

      <h2>8. Propriedade Intelectual</h2>
      <p>
        Todo conteúdo da plataforma (logo, design, código) é propriedade da Atriaon. Conteúdo postado por
        usuários permanece de sua propriedade, mas você nos concede licença para exibi-lo na plataforma.
      </p>

      <h2>9. Privacidade</h2>
      <p>
        O tratamento de dados pessoais segue nossa <a href="/privacidade">Política de Privacidade</a> e
        está em conformidade com a <a href="/lgpd">LGPD</a>.
      </p>

      <h2>10. Alterações</h2>
      <p>
        Estes termos podem ser atualizados a qualquer momento. Notificaremos por e-mail mudanças
        relevantes. O uso continuado após alterações implica aceitação.
      </p>

      <h2>11. Foro</h2>
      <p>Eleito o foro da Comarca de Corumbá-MS para dirimir questões oriundas destes termos.</p>

      <h2>12. Contato</h2>
      <p>Para dúvidas: <a href="/contato">contato@servicosfacil.com.br</a></p>
    </InstitucionalLayout>
  );
}
