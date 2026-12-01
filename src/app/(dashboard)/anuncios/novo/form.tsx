'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { prestadorSchema } from '@/lib/validations/schemas';
import { mascararTelefone } from '@/lib/utils/mascara';
import { UploadFoto } from '@/components/ui/UploadFoto';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

interface Cat { id: string; slug: string; nome: string; emoji: string | null; }

export function NovoAnuncioForm({ categorias, logoInicial }: { categorias: Cat[]; logoInicial?: string | null }) {
  const router = useRouter();
  const [logoUrl, setLogoUrl] = useState(logoInicial ?? '');
  const [form, setForm] = useState({
    categoria_id: '', nome_exibicao: '', descricao: '',
    servicos: '', telefone: '', whatsapp: '', email_contato: '',
    cidade: '', estado: '', horario_atendimento: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => { abortRef.current?.abort(); }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const payload = {
      ...form,
      logo_url: logoUrl || undefined,
      servicos: form.servicos.split(',').map((s) => s.trim()).filter(Boolean),
    };

    const parsed = prestadorSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message ?? 'Verifique os dados');
      return;
    }

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setLoading(true);
    try {
      const res = await fetch('/api/prestadores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
        signal: ctrl.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(mensagemDeErro(data, 'Erro ao criar anúncio'));
        return;
      }
      // Sincroniza logo com perfil (silencioso)
      if (logoUrl) {
        fetch('/api/perfil/logo-proposta', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ logo_proposta_url: logoUrl }),
        }).catch(() => {});
      }
      router.push('/dashboard');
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
    <form onSubmit={onSubmit} className="mt-6 space-y-4 rounded-xl bg-white p-6 shadow-sm">

      {/* Logo */}
      <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
        <label className="text-xs font-bold uppercase text-gray-600">Logo da empresa / profissional</label>
        <p className="mt-0.5 text-[11px] text-gray-400">
          Aparece no seu anúncio, no microsite e nas propostas de orçamento. Você pode alterar depois no seu perfil.
        </p>
        <div className="mt-3">
          <UploadFoto
            bucket="logos-propostas"
            currentUrl={logoUrl || null}
            onUpload={(url) => setLogoUrl(url)}
            onRemove={() => setLogoUrl('')}
            label="Carregar logo"
            preset="logo"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-bold uppercase text-gray-600">Categoria</label>
        <select required value={form.categoria_id} onChange={(e) => setForm({ ...form, categoria_id: e.target.value })} className="input mt-1">
          <option value="">Selecione...</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>{c.emoji} {c.nome}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-xs font-bold uppercase text-gray-600">Nome / Empresa</label>
        <input required maxLength={120} value={form.nome_exibicao} onChange={(e) => setForm({ ...form, nome_exibicao: e.target.value })} className="input mt-1" placeholder="Ex: João Encanamentos" />
      </div>

      <div>
        <label className="text-xs font-bold uppercase text-gray-600">Descrição (min 20 chars)</label>
        <textarea required minLength={20} maxLength={2000} value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} className="input mt-1 min-h-[100px]" placeholder="Descreva seu serviço, experiência, diferenciais..." />
      </div>

      <div>
        <label className="text-xs font-bold uppercase text-gray-600">Serviços (separados por vírgula)</label>
        <input required value={form.servicos} onChange={(e) => setForm({ ...form, servicos: e.target.value })} className="input mt-1" placeholder="Ex: Desentupimento, Troca de canos, Instalação hidráulica" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">Telefone</label>
          <input required maxLength={15} value={form.telefone} onChange={(e) => setForm({ ...form, telefone: mascararTelefone(e.target.value) })} className="input mt-1" placeholder="(67) 99999-9999" />
        </div>
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">WhatsApp (opcional)</label>
          <input maxLength={15} value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: mascararTelefone(e.target.value) })} className="input mt-1" placeholder="(67) 99999-9999" />
        </div>
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">E-mail contato (opcional)</label>
          <input type="email" maxLength={255} value={form.email_contato} onChange={(e) => setForm({ ...form, email_contato: e.target.value })} className="input mt-1" placeholder="contato@empresa.com" />
        </div>
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">Horário</label>
          <input maxLength={200} value={form.horario_atendimento} onChange={(e) => setForm({ ...form, horario_atendimento: e.target.value })} className="input mt-1" placeholder="Seg-Sex 8h–18h" />
        </div>
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">Cidade</label>
          <input required maxLength={80} value={form.cidade} onChange={(e) => setForm({ ...form, cidade: e.target.value })} className="input mt-1" placeholder="Corumbá" />
        </div>
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">UF</label>
          <input required maxLength={2} value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value.toUpperCase() })} className="input mt-1" placeholder="MS" />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      <button type="submit" disabled={loading} className="btn-accent w-full py-3">
        {loading ? 'Salvando...' : 'Publicar anúncio'}
      </button>
    </form>
  );
}
