'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { UploadFoto } from '@/components/ui/UploadFoto';
import { GaleriaUploader } from '@/components/ui/GaleriaUploader';
import { Save, ShieldCheck } from 'lucide-react';
import type { Tables } from '@/types/database';
import { mascararTelefone } from '@/lib/utils/mascara';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

interface Cat { id: string; slug: string; nome: string; emoji: string | null; }
interface Foto { id: string; url: string; legenda: string | null; ordem: number; }

export function EditarAnuncioForm({
  prestador,
  categorias,
  fotos,
}: {
  prestador: Tables<'prestadores'>;
  categorias: Cat[];
  fotos: Foto[];
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    categoria_id: prestador.categoria_id,
    nome_exibicao: prestador.nome_exibicao,
    descricao: prestador.descricao,
    servicos: prestador.servicos.join(', '),
    telefone: prestador.telefone,
    whatsapp: prestador.whatsapp ?? '',
    email_contato: prestador.email_contato ?? '',
    cidade: prestador.cidade,
    estado: prestador.estado,
    horario_atendimento: prestador.horario_atendimento ?? '',
    logo_url: prestador.logo_url ?? '',
    raio_atendimento_km: prestador.raio_atendimento_km ?? 20,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [salvou, setSalvou] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => { abortRef.current?.abort(); }, []);

  async function solicitarVerificacao() {
    await fetch(`/api/prestadores/${prestador.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verificacao_status: 'pendente' }),
    });
    router.refresh();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setLoading(true);
    try {
      const payload = {
        ...form,
        servicos: form.servicos.split(',').map((s) => s.trim()).filter(Boolean),
      };
      const res = await fetch(`/api/prestadores/${prestador.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(mensagemDeErro(data, 'Erro ao salvar'));
        return;
      }
      setSalvou(true);
      setTimeout(() => setSalvou(false), 3000);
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
    <div className="mt-6 space-y-6">
      {/* Logo */}
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-sm font-bold text-gray-900">Logo da empresa / profissional</h2>
        <p className="mt-0.5 text-xs text-gray-400">
          Aparece no seu anúncio, microsite e propostas de orçamento. Alterar aqui atualiza em todos os lugares.
        </p>
        <div className="mt-3">
          <UploadFoto
            bucket="logos-propostas"
            currentUrl={form.logo_url || null}
            onUpload={(url) => {
              setForm({ ...form, logo_url: url });
              // Sincroniza com perfil e demais anúncios imediatamente
              fetch('/api/perfil/logo-proposta', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ logo_proposta_url: url }),
              }).catch(() => {});
            }}
            onRemove={() => {
              setForm({ ...form, logo_url: '' });
              fetch('/api/perfil/logo-proposta', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ logo_proposta_url: null }),
              }).catch(() => {});
            }}
            label="Carregar logo"
            preset="logo"
          />
        </div>
      </section>

      {/* Dados principais */}
      <form onSubmit={onSubmit} className="space-y-4 rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-sm font-bold text-gray-900">Informações</h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Categoria</label>
            <select
              required value={form.categoria_id}
              onChange={(e) => setForm({ ...form, categoria_id: e.target.value })}
              className="input mt-1"
            >
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>{c.emoji} {c.nome}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Nome / Empresa</label>
            <input
              type="text" required maxLength={120}
              value={form.nome_exibicao}
              onChange={(e) => setForm({ ...form, nome_exibicao: e.target.value })}
              className="input mt-1"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-bold uppercase text-gray-600">Descrição</label>
          <textarea
            required minLength={20} maxLength={2000}
            value={form.descricao}
            onChange={(e) => setForm({ ...form, descricao: e.target.value })}
            className="input mt-1 min-h-[100px]"
          />
        </div>

        <div>
          <label className="text-xs font-bold uppercase text-gray-600">Serviços (vírgula)</label>
          <input
            type="text" required value={form.servicos}
            onChange={(e) => setForm({ ...form, servicos: e.target.value })}
            className="input mt-1"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Telefone</label>
            <input
              type="tel" required maxLength={15}
              value={form.telefone}
              onChange={(e) => setForm({ ...form, telefone: mascararTelefone(e.target.value) })}
              className="input mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">WhatsApp (opcional)</label>
            <input
              type="tel" maxLength={15}
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: mascararTelefone(e.target.value) })}
              className="input mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">E-mail (opcional)</label>
            <input
              type="email" maxLength={255}
              value={form.email_contato}
              onChange={(e) => setForm({ ...form, email_contato: e.target.value })}
              className="input mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Horário</label>
            <input
              type="text" maxLength={200}
              value={form.horario_atendimento}
              onChange={(e) => setForm({ ...form, horario_atendimento: e.target.value })}
              className="input mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Cidade</label>
            <input
              type="text" required maxLength={80}
              value={form.cidade}
              onChange={(e) => setForm({ ...form, cidade: e.target.value })}
              className="input mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">UF</label>
            <input
              type="text" required maxLength={2}
              value={form.estado}
              onChange={(e) => setForm({ ...form, estado: e.target.value.toUpperCase() })}
              className="input mt-1"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-bold uppercase text-gray-600">Raio de atendimento (km)</label>
            <input
              type="number" min={1} max={500}
              value={form.raio_atendimento_km}
              onChange={(e) => setForm({ ...form, raio_atendimento_km: Number(e.target.value) })}
              className="input mt-1"
            />
          </div>
        </div>

        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {salvou && <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">✅ Salvo com sucesso!</div>}

        <button type="submit" disabled={loading} className="btn-accent w-full py-3">
          <Save className="mr-2 inline h-4 w-4" /> {loading ? 'Salvando...' : 'Salvar alterações'}
        </button>
      </form>

      {/* Galeria */}
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-sm font-bold text-gray-900">Galeria de trabalhos</h2>
        <div className="mt-3">
          <GaleriaUploader prestadorId={prestador.id} fotosIniciais={fotos} />
        </div>
      </section>

      {/* Verificação */}
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-8 w-8 flex-shrink-0 text-blue-500" />
          <div className="flex-1">
            <h2 className="text-sm font-bold text-gray-900">Verificação de identidade</h2>
            <p className="mt-1 text-xs text-gray-600">
              Conquiste o selo "Verificado" e aumente sua credibilidade.
              {prestador.verificacao_status === 'aprovada' && ' Você já é verificado! ✅'}
              {prestador.verificacao_status === 'pendente' && ' Sua solicitação está em análise.'}
              {prestador.verificacao_status === 'rejeitada' && ' Sua solicitação foi rejeitada.'}
            </p>
            {prestador.verificacao_status === 'nao_solicitada' && (
              <button
                onClick={solicitarVerificacao}
                className="mt-3 rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
              >
                Solicitar verificação
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
