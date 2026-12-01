'use client';

import { useState, useRef, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { Save, Lock, Trash2, Building2 } from 'lucide-react';
import type { Tables } from '@/types/database';
import { mascararTelefone } from '@/lib/utils/mascara';
import { UploadFoto } from '@/components/ui/UploadFoto';

export function PerfilForm({ profile, userEmail }: { profile: Tables<'profiles'>; userEmail: string }) {
  const router = useRouter();
  const [form, setForm] = useState({
    nome: profile?.nome ?? '',
    telefone: profile?.telefone ?? '',
    cidade: profile?.cidade ?? '',
    estado: profile?.estado ?? '',
  });

  // Logo e dados da empresa (para propostas)
  const [logoUrl, setLogoUrl] = useState(profile?.logo_proposta_url ?? '');
  const [empresa, setEmpresa] = useState({
    empresa_nome:     profile?.empresa_nome     ?? '',
    empresa_cnpj:     profile?.empresa_cnpj     ?? '',
    empresa_endereco: profile?.empresa_endereco ?? '',
  });
  const [logoMsg, setLogoMsg] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);
  const [logoLoading, setLogoLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => { abortRef.current?.abort(); }, []);
  const [novaSenha, setNovaSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);

  async function salvarLogo() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLogoLoading(true);
    setLogoMsg(null);
    try {
      const res = await fetch('/api/perfil/logo-proposta', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ logo_proposta_url: logoUrl || null, ...empresa }),
        signal: ctrl.signal,
      });
      if (res.ok) {
        setLogoMsg({ tipo: 'ok', texto: '✅ Logo e dados da empresa salvos!' });
        router.refresh();
      } else {
        setLogoMsg({ tipo: 'err', texto: 'Erro ao salvar. Tente novamente.' });
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setLogoMsg({ tipo: 'err', texto: 'Erro de conexão.' });
    } finally {
      setLogoLoading(false);
    }
  }

  async function salvarDados(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);

    const supabase = createClient();
    const { error } = await supabase.from('profiles').update(form).eq('id', profile.id);
    setLoading(false);
    if (error) {
      setMsg({ tipo: 'err', texto: error.message });
    } else {
      setMsg({ tipo: 'ok', texto: '✅ Dados atualizados!' });
      router.refresh();
    }
  }

  async function trocarSenha() {
    if (novaSenha.length < 8) {
      setMsg({ tipo: 'err', texto: 'Senha precisa de pelo menos 8 caracteres' });
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: novaSenha });
    setLoading(false);
    if (error) setMsg({ tipo: 'err', texto: error.message });
    else {
      setMsg({ tipo: 'ok', texto: '✅ Senha alterada!' });
      setNovaSenha('');
    }
  }

  async function deletarConta() {
    if (!confirm('Tem certeza? Esta ação não pode ser desfeita.')) return;
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase
      .from('profiles')
      .update({ deleted_at: new Date().toISOString(), ativo: false })
      .eq('id', profile.id);
    if (error) {
      setMsg({ tipo: 'err', texto: 'Erro ao excluir conta. Tente novamente.' });
      setLoading(false);
      return;
    }
    await supabase.auth.signOut();
    router.push('/');
  }

  return (
    <div className="mt-6 space-y-6">

      {/* ── Logo & Empresa ─────────────────────────────────────── */}
      <div className="space-y-4 rounded-xl bg-white p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <Building2 className="h-4 w-4 text-[#1a3c5e]" /> Logo & dados da empresa
        </h2>
        <p className="text-xs text-gray-500">
          Sua logo aparece nos seus anúncios, no microsite e nas <strong>propostas de orçamento</strong>.
          Alterar aqui atualiza automaticamente em todos os lugares.
        </p>

        <div className="flex flex-wrap items-start gap-6">
          <div>
            <p className="mb-2 text-xs font-bold uppercase text-gray-600">Logo</p>
            <UploadFoto
              bucket="logos-propostas"
              currentUrl={logoUrl || null}
              onUpload={(url) => setLogoUrl(url)}
              onRemove={() => setLogoUrl('')}
              label="Carregar logo"
              preset="logo"
            />
            <p className="mt-1.5 text-[10px] text-gray-400">JPG, PNG ou WebP · recomendado fundo transparente</p>
          </div>

          <div className="flex-1 min-w-[220px] space-y-3">
            <div>
              <label className="text-xs font-bold uppercase text-gray-600">Nome da empresa</label>
              <input
                type="text" maxLength={120}
                value={empresa.empresa_nome}
                onChange={(e) => setEmpresa((p) => ({ ...p, empresa_nome: e.target.value }))}
                placeholder={profile.nome}
                className="input mt-1 w-full"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-gray-600">CNPJ / CPF</label>
              <input
                type="text" maxLength={20}
                value={empresa.empresa_cnpj}
                onChange={(e) => setEmpresa((p) => ({ ...p, empresa_cnpj: e.target.value }))}
                placeholder="00.000.000/0001-00"
                className="input mt-1 w-full"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-gray-600">Endereço</label>
              <input
                type="text" maxLength={200}
                value={empresa.empresa_endereco}
                onChange={(e) => setEmpresa((p) => ({ ...p, empresa_endereco: e.target.value }))}
                placeholder="Rua, número, bairro – Cidade/UF"
                className="input mt-1 w-full"
              />
            </div>
          </div>
        </div>

        {logoMsg && (
          <div className={`rounded-lg border p-3 text-sm ${
            logoMsg.tipo === 'ok'
              ? 'border-green-200 bg-green-50 text-green-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}>{logoMsg.texto}</div>
        )}

        <button
          type="button"
          onClick={salvarLogo}
          disabled={logoLoading}
          className="btn-accent"
        >
          <Save className="mr-1.5 inline h-4 w-4" />
          {logoLoading ? 'Salvando...' : 'Salvar logo e empresa'}
        </button>
      </div>

      {/* ── Dados pessoais ─────────────────────────────────────── */}
      <form onSubmit={salvarDados} className="space-y-4 rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-sm font-bold text-gray-900">Dados pessoais</h2>

        <div>
          <label className="text-xs font-bold uppercase text-gray-600">E-mail</label>
          <input type="email" value={userEmail} disabled className="input mt-1 cursor-not-allowed bg-gray-100" />
          <p className="mt-1 text-[10px] text-gray-500">O e-mail não pode ser alterado.</p>
        </div>

        <div>
          <label className="text-xs font-bold uppercase text-gray-600">Nome</label>
          <input
            type="text" required maxLength={120}
            value={form.nome}
            onChange={(e) => setForm({ ...form, nome: e.target.value })}
            className="input mt-1"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Telefone</label>
            <input
              type="tel" maxLength={15}
              value={form.telefone}
              onChange={(e) => setForm({ ...form, telefone: mascararTelefone(e.target.value) })}
              className="input mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Cidade</label>
            <input
              type="text" maxLength={80}
              value={form.cidade}
              onChange={(e) => setForm({ ...form, cidade: e.target.value })}
              className="input mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">UF</label>
            <input
              type="text" maxLength={2}
              value={form.estado}
              onChange={(e) => setForm({ ...form, estado: e.target.value.toUpperCase() })}
              className="input mt-1"
            />
          </div>
        </div>

        {msg && (
          <div className={`rounded-lg border p-3 text-sm ${
            msg.tipo === 'ok' ? 'border-green-200 bg-green-50 text-green-700' : 'border-red-200 bg-red-50 text-red-700'
          }`}>{msg.texto}</div>
        )}

        <button type="submit" disabled={loading} className="btn-accent w-full py-2.5">
          <Save className="mr-1.5 inline h-4 w-4" /> Salvar
        </button>
      </form>

      {/* Trocar senha */}
      <div className="space-y-3 rounded-xl bg-white p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <Lock className="h-4 w-4" /> Trocar senha
        </h2>
        <div>
          <label className="text-xs font-bold uppercase text-gray-600">Nova senha</label>
          <input
            type="password" minLength={8} maxLength={128}
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            className="input mt-1"
            placeholder="••••••••"
          />
          <p className="mt-1 text-[10px] text-gray-500">Mínimo 8 caracteres.</p>
        </div>
        <button onClick={trocarSenha} disabled={loading || !novaSenha} className="btn-outline">
          Alterar senha
        </button>
      </div>

      {/* Zona perigosa */}
      <div className="rounded-xl border border-red-200 bg-red-50 p-6">
        <h2 className="flex items-center gap-2 text-sm font-bold text-red-700">
          <Trash2 className="h-4 w-4" /> Excluir conta
        </h2>
        <p className="mt-1 text-xs text-red-700">
          Esta ação é permanente. Seus dados serão anonimizados em 90 dias (LGPD).
        </p>
        <button
          onClick={deletarConta}
          disabled={loading}
          className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
        >
          Excluir minha conta
        </button>
      </div>
    </div>
  );
}
