import { InstitucionalLayout } from '@/components/ui/InstitucionalLayout';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Sobre nós' };

export default function SobrePage() {
  return (
    <InstitucionalLayout title="Sobre o ServiçosFácil" subtitle="Conectando profissionais e clientes na sua região">
      <p className="lead text-lg">
        O ServiçosFácil nasceu com uma missão simples: <strong>facilitar a vida de quem busca um
        profissional de confiança</strong> e <strong>dar visibilidade aos prestadores de serviço locais</strong>.
      </p>

      <h2>Nossa história</h2>
      <p>
        Criado em 2026 pela <strong>Atriaon Tecnologia & Inovação Digital</strong>, começamos em Corumbá-MS
        com a visão de transformar como pessoas encontram serviços. Hoje conectamos milhares de clientes
        e profissionais em todo o Brasil.
      </p>

      <h2>Como funciona</h2>
      <p>É simples:</p>
      <ol>
        <li><strong>Cliente busca</strong> profissionais por categoria, cidade ou GPS</li>
        <li><strong>Vê perfis completos</strong> com fotos, avaliações e contato</li>
        <li><strong>Solicita orçamento</strong> ou fala direto pelo WhatsApp</li>
        <li><strong>Avalia o serviço</strong> após realização</li>
      </ol>

      <h2>Valores</h2>
      <ul>
        <li>🔒 <strong>Segurança</strong> — Camadas técnicas e moderação rigorosa</li>
        <li>🤝 <strong>Confiança</strong> — Verificação de identidade dos prestadores</li>
        <li>⚡ <strong>Agilidade</strong> — Contato direto, sem intermediários</li>
        <li>💚 <strong>Acessibilidade</strong> — 100% gratuito para buscar</li>
        <li>🌍 <strong>Comunidade local</strong> — Foco em economia da sua região</li>
      </ul>

      <h2>Tecnologia</h2>
      <p>
        Construído com tecnologia de ponta: Next.js 14, Supabase, Tailwind, Capacitor (futuro app mobile)
        e infraestrutura na nuvem para garantir velocidade, segurança e disponibilidade.
      </p>

      <h2>Quer fazer parte?</h2>
      <p>
        Se você é prestador de serviço, <a href="/cadastro">cadastre-se grátis</a> e comece a receber
        clientes hoje mesmo. Se busca um profissional, <a href="/buscar">comece sua busca aqui</a>.
      </p>
    </InstitucionalLayout>
  );
}
