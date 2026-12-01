'use client';

/**
 * Conectar por API não oficial — Evolution e compatíveis (F17, ADR-007). Aviso de risco obrigatório
 * antes de salvar; QR code para parear o celular; "testar" configura os avisos e liga o número.
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Loader2, Lock, QrCode, Unplug } from 'lucide-react';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

interface Estado {
  modo: string;
  ativo: boolean;
  numero: string | null;
  servidor: string | null;
  instancia: string | null;
  ultimoEventoEm: string | null;
}

export function ConexaoNaoOficial({ liberado }: { liberado: boolean }) {
  const [estado, setEstado] = useState<Estado | null | undefined>(undefined);
  const [form, setForm] = useState({ url: '', api_key: '', instancia: '' });
  const [risco, setRisco] = useState(false);
  const [qr, setQr] = useState<{ imagem?: string; codigoPareamento?: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  async function carregar() {
    const r = await fetch('/api/whatsapp/conexao');
    const j = await r.json().catch(() => ({}));
    setEstado(r.ok ? (j.conexao ?? null) : null);
  }
  useEffect(() => {
    if (liberado) carregar();
  }, [liberado]);

  async function acao<T>(fn: () => Promise<T>): Promise<T | undefined> {
    setOcupado(true);
    setMsg(null);
    try {
      return await fn();
    } catch (e) {
      setMsg({ tipo: 'erro', texto: e instanceof Error ? e.message : 'Não deu certo.' });
      return undefined;
    } finally {
      setOcupado(false);
    }
  }

  const salvar = () =>
    acao(async () => {
      const r = await fetch('/api/whatsapp/conexao', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modo: 'nao_oficial', risco_aceito: risco, ...form }) });
      if (!r.ok) throw new Error(mensagemDeErro(await r.json().catch(() => ({})), 'Não foi possível salvar.'));
      setForm({ url: '', api_key: '', instancia: '' });
      await carregar();
      setMsg({ tipo: 'ok', texto: 'Dados salvos (cifrados). Agora gere o QR code e escaneie no celular.' });
    });

  const gerarQr = () =>
    acao(async () => {
      const r = await fetch('/api/whatsapp/conexao/qr');
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(mensagemDeErro(j, 'Não foi possível gerar o QR code.'));
      setQr(j);
      if (!j.imagem && !j.codigoPareamento) setMsg({ tipo: 'ok', texto: 'O servidor não devolveu QR code — o número pode já estar conectado. Toque em "Testar conexão".' });
    });

  const testar = () =>
    acao(async () => {
      const r = await fetch('/api/whatsapp/conexao/testar', { method: 'POST' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(mensagemDeErro(j, 'Não foi possível testar.'));
      setMsg(j.ok ? { tipo: 'ok', texto: 'Conectado. As mensagens novas aparecem em Conversas.' } : { tipo: 'erro', texto: j.detalhe ?? 'Não conectou.' });
      if (j.ok) setQr(null);
      await carregar();
    });

  const desconectar = () =>
    acao(async () => {
      if (!window.confirm('Desconectar? Os dados de acesso são apagados; as conversas ficam.')) return;
      await fetch('/api/whatsapp/conexao', { method: 'DELETE' });
      setQr(null);
      await carregar();
    });

  if (!liberado) {
    return (
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <Lock className="h-4 w-4 text-gray-400" /> Conexão por QR code (não oficial)
        </h2>
        <p className="mt-1 text-sm text-gray-600">Disponível em pacotes com WhatsApp. <Link href="/planos" className="font-semibold text-brand-500">Ver pacotes</Link></p>
      </section>
    );
  }
  if (estado?.modo === 'oficial') return null; // já conectado pela API oficial (uma conexão por vez)

  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <QrCode className="h-4 w-4" /> Conexão por QR code (não oficial)
        </h2>
        {estado?.ativo && <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-bold text-green-700">Conectado</span>}
      </div>

      <div className="mt-3 flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Esta conexão usa o WhatsApp Web por trás, <strong>fora das regras do WhatsApp</strong>. O número pode ser <strong>bloqueado</strong> — principalmente se mandar
          muitas mensagens para quem não te chamou. Para uso profissional sem esse risco, prefira a API oficial.
        </p>
      </div>

      {msg && <p className={`mt-3 rounded-lg p-3 text-sm ${msg.tipo === 'ok' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>{msg.texto}</p>}

      {estado === undefined ? (
        <p className="mt-4 text-sm text-gray-500">Carregando…</p>
      ) : (
        <>
          {estado && (
            <p className="mt-3 text-xs text-gray-500">
              Servidor: <code>{estado.servidor}</code> · instância <code>{estado.instancia}</code>
            </p>
          )}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-bold uppercase text-gray-600">Endereço do servidor</span>
              <input className="input mt-1" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://evolution.seudominio.com" autoComplete="off" />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase text-gray-600">Chave da API</span>
              <input className="input mt-1" type="password" value={form.api_key} onChange={(e) => setForm({ ...form, api_key: e.target.value })} placeholder={estado ? '•••• (salva)' : ''} autoComplete="new-password" />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase text-gray-600">Instância</span>
              <input className="input mt-1" value={form.instancia} onChange={(e) => setForm({ ...form, instancia: e.target.value })} placeholder="minha-empresa" autoComplete="off" />
            </label>
          </div>
          <label className="mt-3 flex items-start gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={risco} onChange={(e) => setRisco(e.target.checked)} className="mt-1" />
            Entendi que o número pode ser bloqueado pelo WhatsApp e que a responsabilidade pelo uso é minha.
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={salvar} disabled={ocupado || !risco || !form.url || !form.api_key || !form.instancia} className="btn-primary inline-flex items-center gap-1.5 text-sm">
              {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Salvar
            </button>
            {estado && (
              <>
                <button type="button" onClick={gerarQr} disabled={ocupado} className="btn-outline text-sm">Gerar QR code</button>
                <button type="button" onClick={testar} disabled={ocupado} className="btn-outline text-sm">Testar conexão</button>
                <button type="button" onClick={desconectar} disabled={ocupado} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50">
                  <Unplug className="h-4 w-4" /> Desconectar
                </button>
              </>
            )}
          </div>
          {qr && (qr.imagem || qr.codigoPareamento) && (
            <div className="mt-4 flex flex-wrap items-center gap-4 rounded-lg border border-gray-100 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {qr.imagem && <img src={qr.imagem} alt="QR code para conectar o WhatsApp" className="h-56 w-56" />}
              <div className="text-sm text-gray-700">
                <p>No celular: WhatsApp › Aparelhos conectados › Conectar um aparelho › escaneie.</p>
                {qr.codigoPareamento && <p className="mt-2">Ou use o código: <strong className="font-mono">{qr.codigoPareamento}</strong></p>}
                <p className="mt-2 text-xs text-gray-500">Depois de escanear, toque em &quot;Testar conexão&quot;.</p>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
