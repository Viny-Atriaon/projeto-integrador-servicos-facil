'use client';

/**
 * Conectar o número pela API oficial da Meta (F16, ADR-007): passo a passo, URL do webhook e token de
 * verificação para colar na Meta, "testar conexão" que liga o número.
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Copy, Loader2, Lock, PlugZap, Unplug } from 'lucide-react';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

interface Estado {
  modo: string;
  ativo: boolean;
  numero: string | null;
  ultimoTesteOk: boolean | null;
  ultimoEventoEm: string | null;
  phoneNumberId: string | null;
  webhookUrl: string;
  verifyToken: string;
}

function Copiavel({ rotulo, valor }: { rotulo: string; valor: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div>
      <span className="text-xs font-bold uppercase text-gray-600">{rotulo}</span>
      <div className="mt-1 flex items-center gap-2">
        <code className="flex-1 overflow-x-auto whitespace-nowrap rounded bg-gray-100 px-2 py-1.5 text-xs">{valor}</code>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(valor);
              setOk(true);
              setTimeout(() => setOk(false), 1500);
            } catch {
              /* copia manual */
            }
          }}
          className="rounded p-1.5 text-gray-500 hover:bg-gray-100"
          aria-label={`Copiar ${rotulo}`}
        >
          {ok ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

export function ConexaoOficial({ liberado }: { liberado: boolean }) {
  const [estado, setEstado] = useState<Estado | null | undefined>(undefined);
  const [form, setForm] = useState({ phone_number_id: '', access_token: '', app_secret: '' });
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

  async function salvar() {
    setOcupado(true);
    setMsg(null);
    try {
      const r = await fetch('/api/whatsapp/conexao', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modo: 'oficial', ...form }) });
      if (!r.ok) throw new Error(mensagemDeErro(await r.json().catch(() => ({})), 'Não foi possível salvar.'));
      setForm({ phone_number_id: '', access_token: '', app_secret: '' });
      await carregar();
      setMsg({ tipo: 'ok', texto: 'Credenciais salvas (cifradas). Agora cadastre o webhook na Meta e toque em "Testar conexão".' });
    } catch (e) {
      setMsg({ tipo: 'erro', texto: e instanceof Error ? e.message : 'Não foi possível salvar.' });
    } finally {
      setOcupado(false);
    }
  }

  async function testar() {
    setOcupado(true);
    setMsg(null);
    try {
      const r = await fetch('/api/whatsapp/conexao/testar', { method: 'POST' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(mensagemDeErro(j, 'Não foi possível testar.'));
      setMsg(j.ok ? { tipo: 'ok', texto: `Conectado${j.numero ? `: ${j.numero}` : ''}. As mensagens novas aparecem em Conversas.` } : { tipo: 'erro', texto: j.detalhe ?? 'Não conectou.' });
      await carregar();
    } catch (e) {
      setMsg({ tipo: 'erro', texto: e instanceof Error ? e.message : 'Não foi possível testar.' });
    } finally {
      setOcupado(false);
    }
  }

  async function desconectar() {
    if (!window.confirm('Desconectar o número? Os tokens são apagados; as conversas ficam.')) return;
    setOcupado(true);
    await fetch('/api/whatsapp/conexao', { method: 'DELETE' });
    setOcupado(false);
    await carregar();
  }

  if (!liberado) {
    return (
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <Lock className="h-4 w-4 text-gray-400" /> API oficial do WhatsApp
        </h2>
        <p className="mt-1 text-sm text-gray-600">Responda os clientes aqui no painel, com o seu número, sem risco de bloqueio. Disponível em pacotes com WhatsApp.</p>
        <Link href="/planos" className="btn-primary mt-3 inline-flex text-sm">Ver pacotes</Link>
      </section>
    );
  }

  if (estado?.modo === 'nao_oficial') {
    return (
      <section className="rounded-xl bg-white p-6 text-sm text-gray-600 shadow-sm">
        Você está conectado pela conexão por QR code. Para usar a API oficial, desconecte lá primeiro (uma conexão por vez).
      </section>
    );
  }

  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <PlugZap className="h-4 w-4 text-green-600" /> API oficial do WhatsApp (Meta)
        </h2>
        {estado?.ativo && (
          <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-bold text-green-700">Conectado{estado.numero ? ` · ${estado.numero}` : ''}</span>
        )}
      </div>

      {msg && <p className={`mt-3 rounded-lg p-3 text-sm ${msg.tipo === 'ok' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>{msg.texto}</p>}

      {estado === undefined ? (
        <p className="mt-4 text-sm text-gray-500">Carregando…</p>
      ) : (
        <>
          <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-gray-700">
            <li>Em developers.facebook.com crie um app do tipo <strong>Empresa</strong> e adicione o produto <strong>WhatsApp</strong>.</li>
            <li>Em WhatsApp › Configuração da API, cadastre seu número e copie o <strong>Phone Number ID</strong>.</li>
            <li>Em Configurações da empresa › Usuários do sistema, gere um <strong>token permanente</strong> com a permissão whatsapp_business_messaging.</li>
            <li>Em Configurações do app › Básico, copie a <strong>Chave secreta do app</strong>.</li>
            <li>Cole os três abaixo e salve. Depois, em WhatsApp › Configuração › Webhook, use a URL e o token de verificação que aparecem aqui e assine o campo <strong>messages</strong>.</li>
          </ol>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-bold uppercase text-gray-600">Phone Number ID</span>
              <input className="input mt-1" inputMode="numeric" value={form.phone_number_id} onChange={(e) => setForm({ ...form, phone_number_id: e.target.value })} placeholder={estado?.phoneNumberId ?? '1234567890'} autoComplete="off" />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase text-gray-600">Token permanente</span>
              <input className="input mt-1" type="password" value={form.access_token} onChange={(e) => setForm({ ...form, access_token: e.target.value })} placeholder={estado ? '•••• (salvo)' : 'EAAG...'} autoComplete="new-password" />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase text-gray-600">Chave secreta do app</span>
              <input className="input mt-1" type="password" value={form.app_secret} onChange={(e) => setForm({ ...form, app_secret: e.target.value })} placeholder={estado ? '•••• (salva)' : '32 caracteres'} autoComplete="new-password" />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={salvar} disabled={ocupado || !form.phone_number_id || !form.access_token || !form.app_secret} className="btn-primary inline-flex items-center gap-1.5 text-sm">
              {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Salvar credenciais
            </button>
            {estado && (
              <>
                <button type="button" onClick={testar} disabled={ocupado} className="btn-outline text-sm">Testar conexão</button>
                <button type="button" onClick={desconectar} disabled={ocupado} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50">
                  <Unplug className="h-4 w-4" /> Desconectar
                </button>
              </>
            )}
          </div>

          {estado && (
            <div className="mt-5 grid grid-cols-1 gap-3 rounded-lg border border-gray-100 p-4 sm:grid-cols-2">
              <Copiavel rotulo="URL de retorno (webhook)" valor={estado.webhookUrl} />
              <Copiavel rotulo="Token de verificação" valor={estado.verifyToken} />
              <p className="text-xs text-gray-500 sm:col-span-2">
                Último aviso recebido: {estado.ultimoEventoEm ? new Date(estado.ultimoEventoEm).toLocaleString('pt-BR') : 'nenhum ainda'}.
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
