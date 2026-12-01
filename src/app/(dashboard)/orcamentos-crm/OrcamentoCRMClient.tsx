'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FileText, Users, Package, Plus, Pencil, Trash2, Eye,
  Download, Send, CheckCircle, XCircle, MessageCircle,
  ChevronDown, Search, UploadCloud, X, CalendarPlus,
} from 'lucide-react';
import { STATUS_LABELS, STATUS_COLORS, UNIDADES, type StatusOrcamento } from '@/lib/validations/orcamentos';
import { NovoOrcamentoModal } from './NovoOrcamentoModal';
import { NovoClienteModal } from './NovoClienteModal';
import { NovoServicoModal } from './NovoServicoModal';
import { gerarPDFOrcamento } from '@/lib/pdf/gerarOrcamento';
import { linkWhatsApp, preencher, primeiroNome } from '@/lib/whatsapp/mensagens';
import { carregarMensagens, escolherMensagem } from '@/components/whatsapp/mensagens-cliente';

// ── Tipos locais ─────────────────────────────────────────────
export interface Prestador {
  id: string;
  nome: string;
  email?: string | null;
  telefone?: string | null;
  cidade?: string | null;
  estado?: string | null;
  logo_proposta_url?: string | null;
  empresa_nome?: string | null;
  empresa_cnpj?: string | null;
  empresa_endereco?: string | null;
}

export interface OrcamentoResumo {
  id: string;
  numero: string;
  status: string;
  cliente_nome: string;
  desconto_percent: number;
  total: number;
  created_at: string;
  /** segredo do link público da proposta — o link nunca usa o id */
  share_token?: string | null;
  cliente_telefone?: string | null;
}

export interface ClienteCRM {
  id: string;
  nome: string;
  email?: string | null;
  telefone?: string | null;
  cpf_cnpj?: string | null;
  cidade?: string | null;
  estado?: string | null;
  observacoes?: string | null;
  created_at: string;
}

export interface ServicoCatalogo {
  id: string;
  nome: string;
  descricao?: string | null;
  unidade: string;
  preco: number;
  ativo: boolean;
}

// ── Props ─────────────────────────────────────────────────────
interface Props {
  prestador: Prestador;
  orcamentosIniciais: OrcamentoResumo[];
  clientesIniciais: ClienteCRM[];
  servicosIniciais: ServicoCatalogo[];
}

const TABS = ['orcamentos', 'clientes', 'catalogo', 'configuracoes'] as const;
type Tab = typeof TABS[number];

const TAB_LABELS: Record<Tab, string> = {
  orcamentos:     'Orçamentos',
  clientes:       'Clientes',
  catalogo:       'Catálogo de Serviços',
  configuracoes:  'Configurações',
};

// ── Status helpers ────────────────────────────────────────────
const STATUS_ICONS: Record<StatusOrcamento, React.ReactNode> = {
  rascunho:      <FileText className="h-3.5 w-3.5" />,
  enviado:       <Send className="h-3.5 w-3.5" />,
  em_negociacao: <MessageCircle className="h-3.5 w-3.5" />,
  fechado:       <CheckCircle className="h-3.5 w-3.5" />,
  cancelado:     <XCircle className="h-3.5 w-3.5" />,
};

function StatusBadge({ status }: { status: string }) {
  const s = status as StatusOrcamento;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLORS[s] ?? 'bg-gray-100 text-gray-600'}`}>
      {STATUS_ICONS[s]}
      {STATUS_LABELS[s] ?? status}
    </span>
  );
}

// ── Componente principal ──────────────────────────────────────
export function OrcamentoCRMClient({ prestador, orcamentosIniciais, clientesIniciais, servicosIniciais }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('orcamentos');
  const [orcamentos, setOrcamentos] = useState(orcamentosIniciais);
  const [clientes, setClientes] = useState(clientesIniciais);
  const [servicos, setServicos] = useState(servicosIniciais);
  const [filtroStatus, setFiltroStatus] = useState<string>('');
  const [busca, setBusca] = useState('');

  // Modais
  const [modalOrc, setModalOrc] = useState(false);
  const [modalCliente, setModalCliente] = useState(false);
  const [modalServico, setModalServico] = useState(false);
  const [editCliente, setEditCliente] = useState<ClienteCRM | null>(null);
  const [editServico, setEditServico] = useState<ServicoCatalogo | null>(null);

  // Config logo
  const [config, setConfig] = useState({
    logo_proposta_url: prestador.logo_proposta_url ?? '',
    empresa_nome:      prestador.empresa_nome ?? '',
    empresa_cnpj:      prestador.empresa_cnpj ?? '',
    empresa_endereco:  prestador.empresa_endereco ?? '',
  });
  const [configMsg, setConfigMsg] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);
  const [configLoading, setConfigLoading] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => { abortRef.current?.abort(); }, []);

  // ── Filtros orçamentos ────────────────────────────────────────
  const orcFiltrados = orcamentos.filter((o) => {
    if (filtroStatus && o.status !== filtroStatus) return false;
    if (busca && !o.cliente_nome.toLowerCase().includes(busca.toLowerCase()) &&
                !o.numero.toLowerCase().includes(busca.toLowerCase())) return false;
    return true;
  });

  // ── Alterar status rápido ────────────────────────────────────
  async function mudarStatus(id: string, status: StatusOrcamento) {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      await fetch(`/api/orcamentos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
        signal: ctrl.signal,
      });
      setOrcamentos((prev) => prev.map((o) => o.id === id ? { ...o, status } : o));
    } catch (err) {
      if ((err as Error).name !== 'AbortError') console.warn('[CRM] mudarStatus falhou', err);
    }
  }

  // ── Excluir orçamento ─────────────────────────────────────────
  async function excluirOrc(id: string) {
    if (!confirm('Excluir este orçamento?')) return;
    await fetch(`/api/orcamentos/${id}`, { method: 'DELETE' });
    setOrcamentos((prev) => prev.filter((o) => o.id !== id));
  }

  // ── Excluir cliente ──────────────────────────────────────────
  async function excluirCliente(id: string) {
    if (!confirm('Excluir este cliente?')) return;
    await fetch(`/api/clientes/${id}`, { method: 'DELETE' });
    setClientes((prev) => prev.filter((c) => c.id !== id));
  }

  // ── Excluir serviço ───────────────────────────────────────────
  async function excluirServico(id: string) {
    if (!confirm('Excluir este serviço?')) return;
    await fetch(`/api/servicos-catalogo/${id}`, { method: 'DELETE' });
    setServicos((prev) => prev.filter((s) => s.id !== id));
  }

  // ── Upload logo ───────────────────────────────────────────────
  async function uploadLogo(file: File) {
    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('bucket', 'logos-propostas');
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      if (res.ok) {
        const { url } = await res.json();
        setConfig((prev) => ({ ...prev, logo_proposta_url: url }));
      }
    } catch { /* silencioso */ } finally {
      setUploadingLogo(false);
    }
  }

  // ── Salvar configurações ──────────────────────────────────────
  async function salvarConfig() {
    setConfigLoading(true);
    setConfigMsg(null);
    try {
      const res = await fetch('/api/perfil/logo-proposta', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      if (res.ok) {
        setConfigMsg({ tipo: 'ok', texto: '✅ Configurações salvas!' });
        router.refresh();
      } else {
        setConfigMsg({ tipo: 'err', texto: 'Erro ao salvar. Tente novamente.' });
      }
    } catch {
      setConfigMsg({ tipo: 'err', texto: 'Erro de conexão.' });
    } finally {
      setConfigLoading(false);
    }
  }

  // ── PDF e WhatsApp ────────────────────────────────────────────
  async function baixarPDF(orcId: string) {
    const res = await fetch(`/api/orcamentos/${orcId}`);
    if (!res.ok) return;
    const { orcamento } = await res.json();
    await gerarPDFOrcamento({ ...orcamento, prestador: { ...prestador, email: prestador.email ?? null } });
  }

  /** Orçamento fechado vira serviço na agenda (F18); se já virou, abre a agenda do mesmo jeito. */
  async function gerarServico(orcId: string) {
    const res = await fetch(`/api/orcamentos/${orcId}/os`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    if (res.ok) {
      router.push('/agenda');
      return;
    }
    const j = await res.json().catch(() => ({}));
    window.alert(j?.error?.message ?? 'Não foi possível gerar o serviço.');
  }

  async function compartilharWhatsApp(orc: OrcamentoResumo) {
    if (!orc.share_token) return;
    // abre a aba já no clique (navegador bloqueia janela aberta depois de um await)
    const aba = window.open('about:blank', '_blank');
    if (aba) aba.opener = null;
    const url = `${window.location.origin}/proposta/${orc.share_token}`;
    const m = escolherMensagem(await carregarMensagens(), 'orcamento', 'link_proposta');
    let texto = preencher(m?.texto ?? 'Olá! Segue a proposta {link_proposta}', {
      cliente: orc.cliente_nome,
      primeiro_nome: primeiroNome(orc.cliente_nome),
      prestador: prestador.empresa_nome || prestador.nome || undefined,
      valor: orc.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
      link_proposta: url,
    });
    // a mensagem escolhida pode não ter o link: ele vai junto de qualquer jeito
    if (!texto.includes(url)) texto = `${texto}\n${url}`;
    const destino = linkWhatsApp(orc.cliente_telefone, texto);
    if (aba) aba.location.href = destino;
    else window.location.href = destino;
  }

  // ── Totais por status (KPIs) ──────────────────────────────────
  const kpis = {
    total:      orcamentos.length,
    rascunho:   orcamentos.filter((o) => o.status === 'rascunho').length,
    enviado:    orcamentos.filter((o) => o.status === 'enviado').length,
    negociacao: orcamentos.filter((o) => o.status === 'em_negociacao').length,
    fechado:    orcamentos.filter((o) => o.status === 'fechado').length,
    faturado:   orcamentos.filter((o) => o.status === 'fechado').reduce((s, o) => s + o.total, 0),
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Orçamentos & CRM</h1>
          <p className="text-sm text-gray-500">Gerencie propostas, clientes e catálogo de serviços</p>
        </div>
        {tab === 'orcamentos' && (
          <button onClick={() => setModalOrc(true)} className="btn-accent flex items-center gap-2">
            <Plus className="h-4 w-4" /> Novo Orçamento
          </button>
        )}
        {tab === 'clientes' && (
          <button onClick={() => setModalCliente(true)} className="btn-accent flex items-center gap-2">
            <Plus className="h-4 w-4" /> Novo Cliente
          </button>
        )}
        {tab === 'catalogo' && (
          <button onClick={() => setModalServico(true)} className="btn-accent flex items-center gap-2">
            <Plus className="h-4 w-4" /> Novo Serviço
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-xl bg-gray-100 p-1">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${
              tab === t ? 'bg-white shadow-sm text-navy-700 text-[#1a3c5e]' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {/* ── ABA ORÇAMENTOS ─────────────────────────────────────── */}
      {tab === 'orcamentos' && (
        <div className="space-y-4">
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { label: 'Total', value: kpis.total, color: 'text-gray-700' },
              { label: 'Rascunho', value: kpis.rascunho, color: 'text-gray-500' },
              { label: 'Enviados', value: kpis.enviado, color: 'text-blue-600' },
              { label: 'Negociação', value: kpis.negociacao, color: 'text-yellow-600' },
              { label: 'Fechados', value: kpis.fechado, color: 'text-green-600' },
            ].map((k) => (
              <div key={k.label} className="rounded-xl bg-white p-4 shadow-sm text-center">
                <p className={`text-2xl font-bold ${k.color}`}>{k.value}</p>
                <p className="text-xs text-gray-500">{k.label}</p>
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-white p-4 shadow-sm flex items-center justify-between">
            <span className="text-sm text-gray-500">Total faturado (fechados)</span>
            <span className="text-lg font-bold text-green-600">
              {kpis.faturado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </span>
          </div>

          {/* Filtros */}
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar cliente ou número..."
                className="input pl-9 w-full"
              />
            </div>
            <select
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
              className="input w-auto"
            >
              <option value="">Todos os status</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>

          {/* Tabela */}
          {orcFiltrados.length === 0 ? (
            <div className="rounded-xl bg-white p-12 text-center shadow-sm">
              <FileText className="mx-auto h-12 w-12 text-gray-200" />
              <p className="mt-3 font-semibold text-gray-500">Nenhum orçamento encontrado</p>
              <button onClick={() => setModalOrc(true)} className="btn-accent mt-4">
                Criar primeiro orçamento
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
              <table className="w-full text-sm">
                <thead className="border-b bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3 text-left">Número</th>
                    <th className="px-4 py-3 text-left">Cliente</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-left">Data</th>
                    <th className="px-4 py-3 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {orcFiltrados.map((o) => (
                    <tr key={o.id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3 font-mono font-semibold text-[#1a3c5e]">{o.numero}</td>
                      <td className="px-4 py-3">{o.cliente_nome}</td>
                      <td className="px-4 py-3">
                        <StatusDropdown status={o.status as StatusOrcamento} onChange={(s) => mudarStatus(o.id, s)} />
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {o.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {new Date(o.created_at).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => baixarPDF(o.id)}
                            title="Baixar PDF"
                            className="rounded p-1.5 text-gray-500 hover:bg-gray-100 hover:text-[#1a3c5e]"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => compartilharWhatsApp(o)}
                            title="Compartilhar WhatsApp"
                            className="rounded p-1.5 text-gray-500 hover:bg-green-50 hover:text-green-600"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </button>
                          <a
                            href={`/proposta/${o.share_token ?? ''}`}
                            target="_blank"
                            rel="noopener"
                            title="Visualizar proposta"
                            className="rounded p-1.5 text-gray-500 hover:bg-blue-50 hover:text-blue-600"
                          >
                            <Eye className="h-4 w-4" />
                          </a>
                          {o.status === 'fechado' && (
                            <button
                              onClick={() => gerarServico(o.id)}
                              title="Gerar serviço na agenda"
                              className="rounded p-1.5 text-gray-500 hover:bg-indigo-50 hover:text-indigo-600"
                            >
                              <CalendarPlus className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            onClick={() => excluirOrc(o.id)}
                            title="Excluir"
                            className="rounded p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── ABA CLIENTES ───────────────────────────────────────── */}
      {tab === 'clientes' && (
        <div className="space-y-3">
          {clientes.length === 0 ? (
            <div className="rounded-xl bg-white p-12 text-center shadow-sm">
              <Users className="mx-auto h-12 w-12 text-gray-200" />
              <p className="mt-3 font-semibold text-gray-500">Nenhum cliente cadastrado</p>
              <button onClick={() => setModalCliente(true)} className="btn-accent mt-4">
                Cadastrar primeiro cliente
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
              <table className="w-full text-sm">
                <thead className="border-b bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3 text-left">Nome</th>
                    <th className="px-4 py-3 text-left">Telefone</th>
                    <th className="px-4 py-3 text-left">E-mail</th>
                    <th className="px-4 py-3 text-left">Cidade</th>
                    <th className="px-4 py-3 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {clientes.map((c) => (
                    <tr key={c.id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3 font-medium">
                        <Link href={`/clientes/${c.id}`} className="text-brand-500 hover:underline" title="Abrir a ficha do cliente">{c.nome}</Link>
                      </td>
                      <td className="px-4 py-3 text-gray-500">{c.telefone ?? '—'}</td>
                      <td className="px-4 py-3 text-gray-500">{c.email ?? '—'}</td>
                      <td className="px-4 py-3 text-gray-500">
                        {c.cidade ? `${c.cidade}${c.estado ? `/${c.estado}` : ''}` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => { setEditCliente(c); setModalCliente(true); }}
                            className="rounded p-1.5 text-gray-500 hover:bg-gray-100"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => excluirCliente(c.id)}
                            className="rounded p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── ABA CATÁLOGO ───────────────────────────────────────── */}
      {tab === 'catalogo' && (
        <div className="space-y-3">
          {servicos.length === 0 ? (
            <div className="rounded-xl bg-white p-12 text-center shadow-sm">
              <Package className="mx-auto h-12 w-12 text-gray-200" />
              <p className="mt-3 font-semibold text-gray-500">Nenhum serviço cadastrado</p>
              <p className="text-sm text-gray-400">Cadastre seus serviços para agilizar a criação de orçamentos</p>
              <button onClick={() => setModalServico(true)} className="btn-accent mt-4">
                Cadastrar primeiro serviço
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
              <table className="w-full text-sm">
                <thead className="border-b bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3 text-left">Serviço</th>
                    <th className="px-4 py-3 text-left">Descrição</th>
                    <th className="px-4 py-3 text-center">Unidade</th>
                    <th className="px-4 py-3 text-right">Preço</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {servicos.map((s) => (
                    <tr key={s.id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3 font-medium">{s.nome}</td>
                      <td className="px-4 py-3 text-gray-500">{s.descricao ?? '—'}</td>
                      <td className="px-4 py-3 text-center">
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs">{s.unidade}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {Number(s.preco).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          s.ativo ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                        }`}>
                          {s.ativo ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => { setEditServico(s); setModalServico(true); }}
                            className="rounded p-1.5 text-gray-500 hover:bg-gray-100"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => excluirServico(s.id)}
                            className="rounded p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── ABA CONFIGURAÇÕES ──────────────────────────────────── */}
      {tab === 'configuracoes' && (
        <div className="max-w-xl space-y-5 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="font-bold text-gray-900">Dados da proposta</h2>
          <p className="text-sm text-gray-500">Estas informações aparecem no cabeçalho dos seus PDFs.</p>

          {/* Logo */}
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Logo da empresa</label>
            <div className="mt-2 flex items-center gap-4">
              {config.logo_proposta_url ? (
                <div className="relative">
                  <Image
                    src={config.logo_proposta_url}
                    alt="Logo"
                    width={80}
                    height={80}
                    className="h-20 w-20 rounded-lg border-2 border-gray-200 object-contain bg-white p-1"
                  />
                  <button
                    type="button"
                    onClick={() => setConfig((p) => ({ ...p, logo_proposta_url: '' }))}
                    className="absolute -right-2 -top-2 rounded-full bg-red-500 p-1 text-white shadow"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 text-gray-400">
                  <UploadCloud className="h-8 w-8" />
                </div>
              )}
              <div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadLogo(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploadingLogo}
                  className="btn-outline text-sm"
                >
                  {uploadingLogo ? 'Enviando...' : 'Escolher imagem'}
                </button>
                <p className="mt-1 text-xs text-gray-400">JPG, PNG ou WebP · máx 2MB</p>
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Nome da empresa / profissional</label>
            <input
              type="text"
              value={config.empresa_nome}
              onChange={(e) => setConfig((p) => ({ ...p, empresa_nome: e.target.value }))}
              placeholder={prestador.nome}
              maxLength={120}
              className="input mt-1 w-full"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">CNPJ / CPF</label>
            <input
              type="text"
              value={config.empresa_cnpj}
              onChange={(e) => setConfig((p) => ({ ...p, empresa_cnpj: e.target.value }))}
              placeholder="00.000.000/0001-00"
              maxLength={20}
              className="input mt-1 w-full"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-gray-600">Endereço</label>
            <input
              type="text"
              value={config.empresa_endereco}
              onChange={(e) => setConfig((p) => ({ ...p, empresa_endereco: e.target.value }))}
              placeholder="Rua, número, bairro, cidade - UF"
              maxLength={200}
              className="input mt-1 w-full"
            />
          </div>

          {configMsg && (
            <div className={`rounded-lg border p-3 text-sm ${
              configMsg.tipo === 'ok'
                ? 'border-green-200 bg-green-50 text-green-700'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}>
              {configMsg.texto}
            </div>
          )}

          <button
            onClick={salvarConfig}
            disabled={configLoading}
            className="btn-accent w-full"
          >
            {configLoading ? 'Salvando...' : 'Salvar configurações'}
          </button>
        </div>
      )}

      {/* ── MODAIS ─────────────────────────────────────────────── */}
      {modalOrc && (
        <NovoOrcamentoModal
          clientes={clientes}
          servicos={servicos}
          onClose={() => setModalOrc(false)}
          onSalvo={(orc) => {
            setOrcamentos((prev) => [orc, ...prev]);
            setModalOrc(false);
          }}
        />
      )}

      {modalCliente && (
        <NovoClienteModal
          cliente={editCliente}
          onClose={() => { setModalCliente(false); setEditCliente(null); }}
          onSalvo={(c) => {
            if (editCliente) {
              setClientes((prev) => prev.map((x) => x.id === c.id ? c : x));
            } else {
              setClientes((prev) => [...prev, c]);
            }
            setModalCliente(false);
            setEditCliente(null);
          }}
        />
      )}

      {modalServico && (
        <NovoServicoModal
          servico={editServico}
          onClose={() => { setModalServico(false); setEditServico(null); }}
          onSalvo={(s) => {
            if (editServico) {
              setServicos((prev) => prev.map((x) => x.id === s.id ? s : x));
            } else {
              setServicos((prev) => [...prev, s]);
            }
            setModalServico(false);
            setEditServico(null);
          }}
        />
      )}
    </div>
  );
}

// ── Dropdown de status inline ─────────────────────────────────
function StatusDropdown({ status, onChange }: { status: StatusOrcamento; onChange: (s: StatusOrcamento) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={ref} className="relative inline-block">
      <button
        onClick={() => setOpen((p) => !p)}
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLORS[status]}`}
      >
        {STATUS_ICONS[status]}
        {STATUS_LABELS[status]}
        <ChevronDown className="h-3 w-3 opacity-60" />
      </button>
      {open && (
        <div className="absolute left-0 top-7 z-20 min-w-[160px] rounded-xl bg-white p-1 shadow-lg ring-1 ring-gray-200">
          {(Object.keys(STATUS_LABELS) as StatusOrcamento[]).map((s) => (
            <button
              key={s}
              onClick={() => { onChange(s); setOpen(false); }}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium ${
                s === status ? STATUS_COLORS[s] : 'text-gray-700 hover:bg-gray-50'
              }`}
            >
              {STATUS_ICONS[s]}
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
