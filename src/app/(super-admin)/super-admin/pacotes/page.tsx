'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, Copy, Eye, EyeOff, Package, Pencil, Plus, Star, Trash2, Users, X } from 'lucide-react';
import { CATALOGO, type Direitos } from '@/lib/entitlements/catalogo';
import { codigoDeErro, mensagemDeErro } from '@/lib/api/mensagem-erro';

/**
 * Super admin › Pacotes (ADR-004). Cria, edita, publica, oculta, arquiva, duplica e exclui pacotes;
 * cada pacote liga funcionalidades do catálogo (o servidor confere) e lista serviços de vitrine
 * (entregues pela equipe, sem trava no sistema).
 */

type Status = 'rascunho' | 'publicado' | 'oculto' | 'arquivado';
type Gateway = 'asaas' | 'stripe' | 'mercadopago' | 'paypal' | 'pagarme';

interface Pacote {
  id: string;
  nome: string;
  slug: string;
  descricao: string | null;
  valor_mensal: number;
  valor_anual: number | null;
  features: string[];
  direitos: Direitos;
  gateways_ativos: string[];
  status: Status;
  padrao_gratis: boolean;
  dias_teste: number;
  destaque: boolean;
  ordem: number;
  assinantes: number;
  assinaturasTotais: number;
}

const GATEWAYS: { valor: Gateway; nome: string }[] = [
  { valor: 'asaas', nome: 'Asaas' },
  { valor: 'stripe', nome: 'Stripe' },
  { valor: 'mercadopago', nome: 'Mercado Pago' },
  { valor: 'paypal', nome: 'PayPal' },
  { valor: 'pagarme', nome: 'Pagar.me' },
];

const ABAS: { status: Status; nome: string }[] = [
  { status: 'publicado', nome: 'Publicados' },
  { status: 'oculto', nome: 'Ocultos' },
  { status: 'rascunho', nome: 'Rascunhos' },
  { status: 'arquivado', nome: 'Arquivados' },
];

const DESCRICAO_STATUS: Record<Status, string> = {
  publicado: 'Aparece em /planos e pode ser assinado.',
  oculto: 'Some da vitrine; quem já assina continua com ele.',
  rascunho: 'Só o super admin vê. Bom para montar com calma.',
  arquivado: 'Fora de uso. Fica guardado por causa do histórico de cobrança.',
};

const GRUPOS = Array.from(new Set(CATALOGO.map((f) => f.grupo)));

const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const paraSlug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

interface Formulario {
  nome: string;
  slug: string;
  slugEditado: boolean;
  descricao: string;
  valor_mensal: string;
  valor_anual: string;
  dias_teste: string;
  ordem: string;
  destaque: boolean;
  padrao_gratis: boolean;
  status: Status;
  features: string[];
  direitos: Direitos;
  gateways_ativos: Gateway[];
}

const vazio = (): Formulario => ({
  nome: '',
  slug: '',
  slugEditado: false,
  descricao: '',
  valor_mensal: '',
  valor_anual: '',
  dias_teste: '0',
  ordem: '0',
  destaque: false,
  padrao_gratis: false,
  status: 'rascunho',
  features: [''],
  direitos: {},
  gateways_ativos: GATEWAYS.map((g) => g.valor),
});

function deFormulario(f: Formulario) {
  const numero = (s: string) => Number(String(s).replace(',', '.'));
  return {
    nome: f.nome.trim(),
    slug: f.slug.trim(),
    descricao: f.descricao.trim() || null,
    valor_mensal: f.padrao_gratis ? 0 : numero(f.valor_mensal || '0'),
    valor_anual: f.padrao_gratis || !f.valor_anual ? null : numero(f.valor_anual),
    dias_teste: Math.max(0, Math.floor(numero(f.dias_teste || '0'))),
    ordem: Math.max(0, Math.floor(numero(f.ordem || '0'))),
    destaque: f.destaque,
    padrao_gratis: f.padrao_gratis,
    status: f.status,
    features: f.features.map((x) => x.trim()).filter(Boolean),
    direitos: f.direitos,
    gateways_ativos: f.gateways_ativos,
  };
}

function paraFormulario(p: Pacote, copia = false): Formulario {
  return {
    nome: copia ? `${p.nome} (cópia)` : p.nome,
    slug: copia ? `${p.slug}-copia` : p.slug,
    slugEditado: !copia,
    descricao: p.descricao ?? '',
    valor_mensal: String(p.valor_mensal),
    valor_anual: p.valor_anual === null ? '' : String(p.valor_anual),
    dias_teste: String(p.dias_teste),
    ordem: String(p.ordem),
    destaque: copia ? false : p.destaque,
    padrao_gratis: copia ? false : p.padrao_gratis,
    status: copia ? 'rascunho' : p.status,
    features: p.features.length ? [...p.features] : [''],
    direitos: { ...p.direitos },
    gateways_ativos: p.gateways_ativos.filter((g): g is Gateway => GATEWAYS.some((x) => x.valor === g)),
  };
}

export default function PacotesPage() {
  const [pacotes, setPacotes] = useState<Pacote[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [aba, setAba] = useState<Status>('publicado');
  const [editando, setEditando] = useState<{ id: string | null; form: Formulario } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroLista(null);
    try {
      const res = await fetch('/api/super-admin/pacotes', { cache: 'no-store' });
      const corpo = await res.json().catch(() => null);
      if (!res.ok) throw new Error(mensagemDeErro(corpo, 'Não foi possível carregar os pacotes.'));
      setPacotes(corpo.pacotes as Pacote[]);
    } catch (e) {
      setErroLista(e instanceof Error ? e.message : 'Não foi possível carregar os pacotes.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const contagem = useMemo(() => {
    const c: Record<Status, number> = { publicado: 0, oculto: 0, rascunho: 0, arquivado: 0 };
    for (const p of pacotes) c[p.status]++;
    return c;
  }, [pacotes]);
  const visiveis = pacotes.filter((p) => p.status === aba);

  async function mudarStatus(p: Pacote, status: Status) {
    setAviso(null);
    const res = await fetch(`/api/super-admin/pacotes/${p.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    const corpo = await res.json().catch(() => null);
    if (!res.ok) {
      setAviso(mensagemDeErro(corpo, 'Não foi possível mudar o status.'));
      return;
    }
    setAviso(`"${p.nome}" agora está ${status}.`);
    void carregar();
  }

  async function excluir(p: Pacote) {
    const texto =
      p.assinaturasTotais > 0
        ? `"${p.nome}" já teve assinaturas: ele será ARQUIVADO (o histórico de cobrança fica). Continuar?`
        : `Excluir "${p.nome}" de vez? Não dá para desfazer.`;
    if (!window.confirm(texto)) return;
    const res = await fetch(`/api/super-admin/pacotes/${p.id}`, { method: 'DELETE' });
    const corpo = await res.json().catch(() => null);
    if (!res.ok) {
      setAviso(mensagemDeErro(corpo, 'Não foi possível excluir.'));
      return;
    }
    setAviso(corpo.resultado === 'arquivado' ? `"${p.nome}" foi arquivado.` : `"${p.nome}" foi excluído.`);
    void carregar();
  }

  async function salvar(confirmarReducao = false) {
    if (!editando) return;
    setSalvando(true);
    setErroForm(null);
    const corpoEnvio = { ...deFormulario(editando.form), ...(editando.id && confirmarReducao ? { confirmarReducao: true } : {}) };
    const res = await fetch(editando.id ? `/api/super-admin/pacotes/${editando.id}` : '/api/super-admin/pacotes', {
      method: editando.id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpoEnvio),
    });
    const corpo = await res.json().catch(() => null);
    setSalvando(false);
    if (res.status === 409 && codigoDeErro(corpo) === 'CONFLITO' && corpo?.error?.detalhes?.reducoes) {
      const nomes = (corpo.error.detalhes.reducoes as string[])
        .map((k) => CATALOGO.find((f) => f.chave === k)?.nome ?? k)
        .join(', ');
      if (window.confirm(`${mensagemDeErro(corpo)}\n\nPerdem ou diminuem: ${nomes}.\n\nSalvar mesmo assim?`)) {
        void salvar(true);
      }
      return;
    }
    if (!res.ok) {
      setErroForm(mensagemDeErro(corpo, 'Não foi possível salvar.'));
      return;
    }
    setEditando(null);
    setAviso('Pacote salvo.');
    void carregar();
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
            <Package className="h-6 w-6 text-indigo-400" aria-hidden /> Pacotes
          </h1>
          <p className="mt-1 text-sm text-gray-400">O que cada prestador pode usar no sistema e quanto paga por isso.</p>
        </div>
        <button
          onClick={() => {
            setErroForm(null);
            setEditando({ id: null, form: vazio() });
          }}
          className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" aria-hidden /> Novo pacote
        </button>
      </header>

      {aviso && (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-indigo-800 bg-indigo-950/50 px-4 py-2 text-sm text-indigo-200" role="status">
          <span>{aviso}</span>
          <button onClick={() => setAviso(null)} aria-label="Fechar aviso">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav className="flex flex-wrap gap-2" aria-label="Status dos pacotes">
        {ABAS.map((a) => (
          <button
            key={a.status}
            onClick={() => setAba(a.status)}
            className={`rounded-full px-3 py-1 text-sm ${
              aba === a.status ? 'bg-white text-gray-900' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
            }`}
            aria-pressed={aba === a.status}
          >
            {a.nome} <span className="ml-1 opacity-60">{contagem[a.status]}</span>
          </button>
        ))}
      </nav>
      <p className="-mt-3 text-xs text-gray-500">{DESCRICAO_STATUS[aba]}</p>

      {carregando && <p className="text-sm text-gray-400">Carregando pacotes…</p>}
      {erroLista && (
        <div className="rounded-lg border border-red-900 bg-red-950/40 p-4 text-sm text-red-300">
          {erroLista}{' '}
          <button onClick={() => void carregar()} className="underline">
            Tentar de novo
          </button>
        </div>
      )}
      {!carregando && !erroLista && visiveis.length === 0 && (
        <p className="rounded-lg border border-dashed border-gray-700 p-8 text-center text-sm text-gray-400">
          Nenhum pacote {ABAS.find((a) => a.status === aba)?.nome.toLowerCase()}.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visiveis.map((p) => (
          <article key={p.id} className="flex flex-col rounded-2xl border border-gray-800 bg-gray-900 p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold text-white">{p.nome}</h2>
                <p className="text-xs text-gray-500">/{p.slug}</p>
              </div>
              <div className="flex flex-wrap justify-end gap-1">
                {p.padrao_gratis && <span className="rounded-full bg-emerald-900/50 px-2 py-0.5 text-xs text-emerald-300">Grátis padrão</span>}
                {p.destaque && (
                  <span className="flex items-center gap-1 rounded-full bg-amber-900/50 px-2 py-0.5 text-xs text-amber-300">
                    <Star className="h-3 w-3" aria-hidden /> Destaque
                  </span>
                )}
                {p.dias_teste > 0 && <span className="rounded-full bg-sky-900/50 px-2 py-0.5 text-xs text-sky-300">{p.dias_teste} dias grátis</span>}
              </div>
            </div>

            <p className="mt-3 text-2xl font-bold text-white">
              {p.valor_mensal === 0 ? 'Grátis' : moeda(p.valor_mensal)}
              {p.valor_mensal > 0 && <span className="text-sm font-normal text-gray-400">/mês</span>}
            </p>
            {p.valor_anual !== null && p.valor_anual > 0 && <p className="text-xs text-gray-400">ou {moeda(p.valor_anual)}/ano</p>}

            <p className="mt-2 flex items-center gap-1 text-xs text-gray-400">
              <Users className="h-3.5 w-3.5" aria-hidden /> {p.assinantes} assinante(s)
            </p>

            <ul className="mt-3 space-y-1 text-xs text-gray-300">
              {CATALOGO.filter((f) => (f.tipo === 'liga' ? p.direitos[f.chave] === true : typeof p.direitos[f.chave] === 'number')).map((f) => (
                <li key={f.chave}>
                  • {f.nome}
                  {f.tipo === 'limite' && <span className="text-gray-500">: {String(p.direitos[f.chave])}</span>}
                </li>
              ))}
              {p.features.map((t) => (
                <li key={t} className="text-indigo-300">
                  • {t}
                </li>
              ))}
            </ul>

            <div className="mt-auto flex flex-wrap gap-2 pt-4">
              <BotaoAcao icone={<Pencil className="h-3 w-3" />} texto="Editar" onClick={() => setEditando({ id: p.id, form: paraFormulario(p) })} />
              <BotaoAcao icone={<Copy className="h-3 w-3" />} texto="Duplicar" onClick={() => setEditando({ id: null, form: paraFormulario(p, true) })} />
              {p.status !== 'publicado' && p.status !== 'arquivado' && (
                <BotaoAcao icone={<Eye className="h-3 w-3" />} texto="Publicar" onClick={() => void mudarStatus(p, 'publicado')} />
              )}
              {p.status === 'publicado' && !p.padrao_gratis && (
                <BotaoAcao icone={<EyeOff className="h-3 w-3" />} texto="Ocultar" onClick={() => void mudarStatus(p, 'oculto')} />
              )}
              {p.status === 'arquivado' && (
                <BotaoAcao icone={<Eye className="h-3 w-3" />} texto="Voltar a rascunho" onClick={() => void mudarStatus(p, 'rascunho')} />
              )}
              {p.status !== 'arquivado' && !p.padrao_gratis && (
                <BotaoAcao icone={<Archive className="h-3 w-3" />} texto="Arquivar" onClick={() => void mudarStatus(p, 'arquivado')} />
              )}
              {!p.padrao_gratis && (
                <BotaoAcao perigo icone={<Trash2 className="h-3 w-3" />} texto="Excluir" onClick={() => void excluir(p)} />
              )}
            </div>
          </article>
        ))}
      </div>

      {editando && (
        <Editor
          titulo={editando.id ? 'Editar pacote' : 'Novo pacote'}
          form={editando.form}
          onChange={(form) => setEditando({ ...editando, form })}
          onFechar={() => setEditando(null)}
          onSalvar={() => void salvar()}
          salvando={salvando}
          erro={erroForm}
        />
      )}
    </div>
  );
}

function BotaoAcao({ icone, texto, onClick, perigo }: { icone: React.ReactNode; texto: string; onClick: () => void; perigo?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
        perigo ? 'border-red-900 text-red-400 hover:bg-red-950' : 'border-gray-700 text-gray-300 hover:bg-gray-800'
      }`}
    >
      {icone} {texto}
    </button>
  );
}

const rotulo = 'mb-1 block text-xs font-semibold text-gray-400';
const campo = 'w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white placeholder:text-gray-500';

function Editor({
  titulo,
  form,
  onChange,
  onFechar,
  onSalvar,
  salvando,
  erro,
}: {
  titulo: string;
  form: Formulario;
  onChange: (f: Formulario) => void;
  onFechar: () => void;
  onSalvar: () => void;
  salvando: boolean;
  erro: string | null;
}) {
  const set = <K extends keyof Formulario>(k: K, v: Formulario[K]) => onChange({ ...form, [k]: v });
  const setDireito = (chave: string, valor: boolean | number | undefined) => {
    const d = { ...form.direitos } as Record<string, boolean | number>;
    if (valor === undefined || valor === false) delete d[chave];
    else d[chave] = valor;
    onChange({ ...form, direitos: d as Direitos });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="my-8 w-full max-w-3xl rounded-2xl border border-gray-700 bg-gray-900 p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">{titulo}</h2>
          <button onClick={onFechar} aria-label="Fechar" className="text-gray-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6">
          <section className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={rotulo} htmlFor="pac-nome">Nome</label>
              <input
                id="pac-nome"
                className={campo}
                value={form.nome}
                maxLength={80}
                onChange={(e) => onChange({ ...form, nome: e.target.value, slug: form.slugEditado ? form.slug : paraSlug(e.target.value) })}
                placeholder="Profissional"
              />
            </div>
            <div>
              <label className={rotulo} htmlFor="pac-slug">Endereço (slug)</label>
              <input id="pac-slug" className={campo} value={form.slug} maxLength={60} onChange={(e) => onChange({ ...form, slug: paraSlug(e.target.value), slugEditado: true })} />
            </div>
            <div className="sm:col-span-2">
              <label className={rotulo} htmlFor="pac-desc">Descrição curta (vitrine)</label>
              <textarea id="pac-desc" className={campo} rows={2} maxLength={500} value={form.descricao} onChange={(e) => set('descricao', e.target.value)} />
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold text-white">Preço</h3>
            <label className="mb-3 flex items-center gap-2 text-sm text-gray-300">
              <input type="checkbox" checked={form.padrao_gratis} onChange={(e) => set('padrao_gratis', e.target.checked)} />
              Pacote grátis padrão (vale para quem não assina nenhum; só pode haver um)
            </label>
            {!form.padrao_gratis && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className={rotulo} htmlFor="pac-mensal">Mensal (R$)</label>
                  <input id="pac-mensal" className={campo} inputMode="decimal" value={form.valor_mensal} onChange={(e) => set('valor_mensal', e.target.value)} placeholder="49,90" />
                </div>
                <div>
                  <label className={rotulo} htmlFor="pac-anual">Anual (R$, opcional)</label>
                  <input id="pac-anual" className={campo} inputMode="decimal" value={form.valor_anual} onChange={(e) => set('valor_anual', e.target.value)} placeholder="499,00" />
                </div>
                <div>
                  <label className={rotulo} htmlFor="pac-teste">Dias de teste grátis</label>
                  <input id="pac-teste" className={campo} inputMode="numeric" value={form.dias_teste} onChange={(e) => set('dias_teste', e.target.value)} />
                </div>
              </div>
            )}
          </section>

          <section>
            <h3 className="mb-1 text-sm font-semibold text-white">Funcionalidades do sistema</h3>
            <p className="mb-3 text-xs text-gray-500">Conferidas pelo servidor: o que estiver desligado fica bloqueado para quem tem este pacote.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {GRUPOS.map((g) => (
                <fieldset key={g} className="rounded-xl border border-gray-800 p-3">
                  <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-gray-400">{g}</legend>
                  <div className="space-y-2">
                    {CATALOGO.filter((f) => f.grupo === g).map((f) =>
                      f.tipo === 'liga' ? (
                        <label key={f.chave} className="flex items-start gap-2 text-sm text-gray-200">
                          <input type="checkbox" className="mt-0.5" checked={form.direitos[f.chave] === true} onChange={(e) => setDireito(f.chave, e.target.checked)} />
                          <span>
                            {f.nome}
                            <span className="block text-xs text-gray-500">{f.descricao}</span>
                          </span>
                        </label>
                      ) : (
                        <label key={f.chave} className="block text-sm text-gray-200">
                          {f.nome}
                          <span className="block text-xs text-gray-500">{f.descricao}</span>
                          <input
                            type="number"
                            min={0}
                            max={'maximo' in f ? f.maximo : undefined}
                            className={`${campo} mt-1 w-28`}
                            value={typeof form.direitos[f.chave] === 'number' ? String(form.direitos[f.chave]) : ''}
                            placeholder="0"
                            onChange={(e) => setDireito(f.chave, e.target.value === '' ? undefined : Number(e.target.value))}
                          />
                        </label>
                      ),
                    )}
                  </div>
                </fieldset>
              ))}
            </div>
          </section>

          <section>
            <h3 className="mb-1 text-sm font-semibold text-white">Serviços e benefícios na vitrine</h3>
            <p className="mb-2 text-xs text-gray-500">Texto livre para o que a equipe entrega à mão (ex.: &quot;Gestão do Google Meu Negócio&quot;). Não trava nada no sistema.</p>
            <div className="space-y-2">
              {form.features.map((t, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    className={campo}
                    value={t}
                    maxLength={120}
                    onChange={(e) => set('features', form.features.map((x, j) => (j === i ? e.target.value : x)))}
                    placeholder="Ex.: Suporte por WhatsApp"
                  />
                  <button onClick={() => set('features', form.features.filter((_, j) => j !== i))} aria-label="Remover item" className="text-gray-500 hover:text-red-400">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {form.features.length < 20 && (
                <button onClick={() => set('features', [...form.features, ''])} className="text-xs text-indigo-300 hover:underline">
                  + adicionar item
                </button>
              )}
            </div>
          </section>

          {!form.padrao_gratis && (
            <section>
              <h3 className="mb-2 text-sm font-semibold text-white">Gateways aceitos</h3>
              <div className="flex flex-wrap gap-3">
                {GATEWAYS.map((g) => (
                  <label key={g.valor} className="flex items-center gap-2 text-sm text-gray-200">
                    <input
                      type="checkbox"
                      checked={form.gateways_ativos.includes(g.valor)}
                      onChange={(e) =>
                        set('gateways_ativos', e.target.checked ? [...form.gateways_ativos, g.valor] : form.gateways_ativos.filter((x) => x !== g.valor))
                      }
                    />
                    {g.nome}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-gray-500">Só aparecem no checkout os que estiverem conectados em Pagamentos.</p>
            </section>
          )}

          <section className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className={rotulo} htmlFor="pac-status">Status</label>
              <select id="pac-status" className={campo} value={form.status} onChange={(e) => set('status', e.target.value as Status)}>
                {ABAS.map((a) => (
                  <option key={a.status} value={a.status} disabled={form.padrao_gratis && a.status === 'arquivado'}>
                    {a.nome.slice(0, -1)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={rotulo} htmlFor="pac-ordem">Ordem na vitrine</label>
              <input id="pac-ordem" className={campo} inputMode="numeric" value={form.ordem} onChange={(e) => set('ordem', e.target.value)} />
            </div>
            <label className="flex items-end gap-2 pb-2 text-sm text-gray-200">
              <input type="checkbox" checked={form.destaque} onChange={(e) => set('destaque', e.target.checked)} />
              Marcar como &quot;mais escolhido&quot;
            </label>
          </section>
        </div>

        {erro && <p className="mt-4 text-sm text-red-400" role="alert">{erro}</p>}

        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onFechar} className="rounded-lg border border-gray-700 px-4 py-2 text-sm text-gray-300 hover:bg-gray-800">
            Cancelar
          </button>
          <button
            onClick={onSalvar}
            disabled={salvando || form.nome.trim().length < 2 || !form.slug}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  );
}
