import { InstitucionalLayout } from '@/components/ui/InstitucionalLayout';
import { Mail, MessageCircle, MapPin, Clock } from 'lucide-react';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Contato' };

export default function ContatoPage() {
  return (
    <InstitucionalLayout title="Fale conosco" subtitle="Estamos aqui para ajudar">
      <div className="not-prose grid grid-cols-1 gap-4 sm:grid-cols-2">
        <a href="mailto:contato@atriaon.com.br" className="flex items-start gap-3 rounded-xl border border-gray-200 p-4 hover:border-accent-400 hover:bg-accent-50">
          <Mail className="h-5 w-5 text-accent-500" />
          <div>
            <p className="text-xs font-bold uppercase text-gray-500">E-mail geral</p>
            <p className="font-semibold">contato@atriaon.com.br</p>
          </div>
        </a>

        <a href="https://wa.me/5567999999999" target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 rounded-xl border border-gray-200 p-4 hover:border-accent-400 hover:bg-accent-50">
          <MessageCircle className="h-5 w-5 text-accent-500" />
          <div>
            <p className="text-xs font-bold uppercase text-gray-500">WhatsApp</p>
            <p className="font-semibold">(67) 9XXXX-XXXX</p>
          </div>
        </a>

        <div className="flex items-start gap-3 rounded-xl border border-gray-200 p-4">
          <MapPin className="h-5 w-5 text-accent-500" />
          <div>
            <p className="text-xs font-bold uppercase text-gray-500">Endereço</p>
            <p className="font-semibold">Corumbá / MS, Brasil</p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-gray-200 p-4">
          <Clock className="h-5 w-5 text-accent-500" />
          <div>
            <p className="text-xs font-bold uppercase text-gray-500">Horário</p>
            <p className="font-semibold">Seg-Sex 9h-18h</p>
          </div>
        </div>
      </div>

      <h2 className="mt-10">Canais especializados</h2>
      <ul>
        <li><strong>Suporte técnico:</strong> <a href="mailto:suporte@servicosfacil.com.br">suporte@servicosfacil.com.br</a></li>
        <li><strong>Privacidade (LGPD):</strong> <a href="mailto:dpo@atriaon.com.br">dpo@atriaon.com.br</a></li>
        <li><strong>Imprensa:</strong> <a href="mailto:imprensa@atriaon.com.br">imprensa@atriaon.com.br</a></li>
        <li><strong>Parcerias / Patrocínios:</strong> <a href="mailto:parcerias@atriaon.com.br">parcerias@atriaon.com.br</a></li>
        <li><strong>Segurança (vulnerabilidades):</strong> <a href="mailto:security@atriaon.com.br">security@atriaon.com.br</a></li>
      </ul>
    </InstitucionalLayout>
  );
}
