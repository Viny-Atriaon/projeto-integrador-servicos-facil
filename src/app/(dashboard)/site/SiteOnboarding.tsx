'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Globe, ArrowRight, Loader2 } from 'lucide-react';
import { mascararTelefone } from '@/lib/utils/mascara';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

interface Cat { id: string; nome: string; emoji: string | null; }

interface Props {
  categorias: Cat[];
}

const ESTADOS = [
  'AC','AL','AM','AP','BA','CE','DF','ES','GO','MA',
  'MG','MS','MT','PA','PB','PE','PI','PR','RJ','RN',
  'RO','RR','RS','SC','SE','SP','TO',
];

export function SiteOnboarding({ categorias }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => { abortRef.current?.abort(); }, []);

  const [form, setForm] = useState({
    categoria_id: '',
    nome_exibicao: '',
    descricao: '',
    servicos: '',
    telefone: '',
    whatsapp: '',
    cidade: '',
    estado: '',
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setError(null);
    setLoading(true);
    try {
      const payload = {
        ...form,
        servicos: form.servicos.split(',').map((s) => s.trim()).filter(Boolean),
        email_contato: undefined,
        horario_atendimento: undefined,
      };
      const res = await fetch('/api/prestadores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(mensagemDeErro(data, 'Erro ao salvar. Tente novamente.'));
        return;
      }
      // Recarrega a página — agora com o prestador criado, o SiteBuilderForm vai aparecer
      router.refresh();
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError('Erro de conexão. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-6">
      {/* Hero explicativo */}
      <div className="mb-6 flex items-start gap-4 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 p-6 text-white shadow-lg">
        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-white/20">
          <Globe className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold">Crie seu site profissional grátis</h2>
          <p className="mt-1 text-sm text-white/80">
            Preencha as informações abaixo para montar seu perfil profissional.
            Em seguida, você personaliza cores, banner, serviços e muito mais.
          </p>
        </div>
      </div>

      {/* Formulário de onboarding */}
      <form
        onSubmit={onSubmit}
        className="space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200/60"
      >
        <h3 className="text-sm font-bold uppercase tracking-wider text-gray-500">
          Etapa 1 de 2 — Informações básicas
        </h3>

        {/* Categoria */}
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">
            Categoria do serviço <span className="text-red-500">*</span>
          </label>
          <select
            required
            value={form.categoria_id}
            onChange={(e) => setForm({ ...form, categoria_id: e.target.value })}
            className="input mt-1 w-full"
          >
            <option value="">Selecione a categoria...</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji} {c.nome}
              </option>
            ))}
          </select>
        </div>

        {/* Nome */}
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">
            Nome / Empresa <span className="text-red-500">*</span>
          </label>
          <input
            required
            maxLength={120}
            value={form.nome_exibicao}
            onChange={(e) => setForm({ ...form, nome_exibicao: e.target.value })}
            className="input mt-1 w-full"
            placeholder="Ex: João Elétrica, Maria Pinturas, Silva & Cia"
          />
        </div>

        {/* Descrição */}
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">
            Sobre você / sua empresa <span className="text-red-500">*</span>
          </label>
          <textarea
            required
            minLength={20}
            maxLength={2000}
            rows={3}
            value={form.descricao}
            onChange={(e) => setForm({ ...form, descricao: e.target.value })}
            className="input mt-1 w-full"
            placeholder="Descreva sua experiência, anos de atuação, diferenciais..."
          />
        </div>

        {/* Serviços */}
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">
            Serviços (separados por vírgula) <span className="text-red-500">*</span>
          </label>
          <input
            required
            value={form.servicos}
            onChange={(e) => setForm({ ...form, servicos: e.target.value })}
            className="input mt-1 w-full"
            placeholder="Ex: Instalação elétrica, Troca de disjuntores, Laudos"
          />
        </div>

        {/* Telefone + WhatsApp */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">
              Telefone <span className="text-red-500">*</span>
            </label>
            <input
              required
              type="tel"
              maxLength={15}
              value={form.telefone}
              onChange={(e) => setForm({ ...form, telefone: mascararTelefone(e.target.value) })}
              className="input mt-1 w-full"
              placeholder="(67) 99999-9999"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">
              WhatsApp (opcional)
            </label>
            <input
              type="tel"
              maxLength={15}
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: mascararTelefone(e.target.value) })}
              className="input mt-1 w-full"
              placeholder="(67) 99999-9999"
            />
          </div>
        </div>

        {/* Cidade + UF */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="col-span-2 sm:col-span-2">
            <label className="text-xs font-bold uppercase text-gray-600">
              Cidade <span className="text-red-500">*</span>
            </label>
            <input
              required
              maxLength={80}
              value={form.cidade}
              onChange={(e) => setForm({ ...form, cidade: e.target.value })}
              className="input mt-1 w-full"
              placeholder="Taguatinga"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">
              UF <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={form.estado}
              onChange={(e) => setForm({ ...form, estado: e.target.value })}
              className="input mt-1 w-full"
            >
              <option value="">UF</option>
              {ESTADOS.map((uf) => (
                <option key={uf} value={uf}>{uf}</option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="btn-accent inline-flex w-full items-center justify-center gap-2 py-3"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
            </>
          ) : (
            <>
              Continuar para o builder do site <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
