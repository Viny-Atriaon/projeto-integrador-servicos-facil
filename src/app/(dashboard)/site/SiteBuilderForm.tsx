'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Save, Plus, Trash2, Loader2, Globe, Lock, ExternalLink, Copy, Check } from 'lucide-react';
import { UploadFoto } from '@/components/ui/UploadFoto';
import { UploadVideo } from '@/components/ui/UploadVideo';
import { IconePicker } from '@/components/ui/IconePicker';
import { mascararTelefone } from '@/lib/utils/mascara';
import type { Tables } from '@/types/database';
import type {
  Diferencial,
  ServicoRico,
  Depoimento,
  VideoMicrosite,
} from '@/lib/validations/microsite';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';
import { lerTema, type Tema } from '@/lib/microsite/tema';
import { PainelAparencia } from './PainelAparencia';
import { PainelSecoes } from './PainelSecoes';
import { PreviaAoVivo } from './PreviaAoVivo';
import type { PrestadorMicrosite } from '@/components/microsite/MicrositeView';

interface Props {
  prestadorId: string;
  slug: string;
  inicial: Tables<'microsites'> | null;
  /** nome, cidade e categoria do anúncio — para a pré-visualização ficar igual ao site */
  prestador?: PrestadorMicrosite;
}

export function SiteBuilderForm({ prestadorId, slug, inicial, prestador }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);
  const [urlPublicada, setUrlPublicada] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  // AbortController — cancela requests in-flight se o componente desmontar ou
  // se o usuário acionar um novo submit antes de o anterior terminar.
  const saveAbortRef = useRef<AbortController | null>(null);
  const dominioAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      saveAbortRef.current?.abort();
      dominioAbortRef.current?.abort();
    };
  }, []);

  async function copiarUrl() {
    if (!urlPublicada) return;
    try {
      await navigator.clipboard.writeText(urlPublicada);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      /* clipboard indisponível — usuário pode copiar manualmente */
    }
  }

  const [form, setForm] = useState({
    cor_primaria: inicial?.cor_primaria ?? '#1a3c5e',
    cor_destaque: inicial?.cor_destaque ?? '#2ecc71',
    logo_fundo_cor: inicial?.logo_fundo_cor ?? '#ffffff',
    banner_url: inicial?.banner_url ?? '',
    logo_url: inicial?.logo_url ?? '',
    headline: inicial?.headline ?? '',
    subtitulo: inicial?.subtitulo ?? '',
    sobre: inicial?.sobre ?? '',
    whatsapp: inicial?.whatsapp ? mascararTelefone(inicial.whatsapp) : '',
    telefone: inicial?.telefone ? mascararTelefone(inicial.telefone) : '',
    endereco_completo: inicial?.endereco_completo ?? '',
    google_maps_url: inicial?.google_maps_url ?? '',
    mensagem_whatsapp: inicial?.mensagem_whatsapp ?? '',
  });

  const [tema, setTema] = useState<Tema>(() => lerTema((inicial as { tema?: unknown } | null)?.tema));

  const [diferenciais, setDiferenciais] = useState<Diferencial[]>(
    (inicial?.diferenciais as Diferencial[] | null) ?? []
  );
  const [servicos, setServicos] = useState<ServicoRico[]>(
    (inicial?.servicos_ricos as ServicoRico[] | null) ?? []
  );
  const [videos, setVideos] = useState<VideoMicrosite[]>(
    (inicial?.videos as VideoMicrosite[] | null) ?? []
  );
  const [depoimentos, setDepoimentos] = useState<Depoimento[]>(
    (inicial?.depoimentos as Depoimento[] | null) ?? []
  );

  const isPremium = inicial?.plano === 'premium';
  const [dominio, setDominio] = useState(inicial?.dominio_personalizado ?? '');
  const [dominioVerificado] = useState(inicial?.dominio_verificado ?? false);
  const [dominioLoading, setDominioLoading] = useState(false);
  const [dominioMsg, setDominioMsg] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);

  async function salvarDominio() {
    dominioAbortRef.current?.abort();
    const ctrl = new AbortController();
    dominioAbortRef.current = ctrl;

    setDominioLoading(true);
    setDominioMsg(null);
    try {
      const res = await fetch('/api/microsite/dominio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prestador_id: prestadorId, dominio: dominio.trim() }),
        signal: ctrl.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        setDominioMsg({ tipo: 'err', texto: mensagemDeErro(data, 'Erro ao salvar domínio') });
      } else {
        setDominioMsg({
          tipo: 'ok',
          texto: '✅ Domínio salvo! Aguarde a verificação do DNS pela equipe.',
        });
        router.refresh();
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setDominioMsg({ tipo: 'err', texto: 'Erro de conexão. Tente novamente.' });
      }
    } finally {
      setDominioLoading(false);
    }
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();

    // Cancela qualquer save anterior ainda em voo
    saveAbortRef.current?.abort();
    const ctrl = new AbortController();
    saveAbortRef.current = ctrl;

    setLoading(true);
    setMsg(null);

    // Remove itens em branco (evita erro de validação por linha vazia)
    const difLimpos = diferenciais.filter((d) => d.titulo.trim().length >= 2);
    const servLimpos = servicos.filter((s) => s.titulo.trim().length >= 2);
    const vidLimpos = videos.filter(
      (v) => (v.youtube_id && v.youtube_id.trim().length > 0) || !!v.video_url
    );
    const depLimpos = depoimentos.filter(
      (d) => d.nome.trim().length >= 2 && d.texto.trim().length >= 5
    );

    try {
      const res = await fetch('/api/microsite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prestador_id: prestadorId,
          ...form,
          tema,
          diferenciais: difLimpos,
          servicos_ricos: servLimpos,
          videos: vidLimpos,
          depoimentos: depLimpos,
        }),
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({
          tipo: 'err',
          texto: data.error
            ? `Não foi possível salvar: ${mensagemDeErro(data)}`
            : 'Não foi possível salvar. Revise os campos e tente novamente.',
        });
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
      } else {
        // Sincroniza o estado com o que foi efetivamente salvo
        setDiferenciais(difLimpos);
        setServicos(servLimpos);
        setVideos(vidLimpos);
        setDepoimentos(depLimpos);
        setMsg({ tipo: 'ok', texto: '✅ Site salvo e publicado!' });
        setUrlPublicada(`${window.location.origin}/${slug}`);
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
        router.refresh();
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setMsg({ tipo: 'err', texto: 'Erro de conexão. Tente novamente.' });
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
      }
    } finally {
      setLoading(false);
    }
  }

  const inputCls = 'input mt-1';
  const labelCls = 'text-xs font-bold uppercase text-gray-600';

  return (
    <div className="mt-6 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:items-start xl:gap-6">
    <form onSubmit={salvar} className="space-y-6">
      {/* Aparência: paleta, cores com contraste conferido, layout, modo, fonte, cantos (F13) */}
      <PainelAparencia
        cores={{ cor_primaria: form.cor_primaria, cor_destaque: form.cor_destaque }}
        onCores={(c) => setForm((f) => ({ ...f, ...c }))}
        tema={tema}
        onTema={setTema}
      />

      {/* Ordem/visibilidade das seções e efeitos (F14) */}
      <PainelSecoes tema={tema} onTema={setTema} />

      {/* Identidade */}
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-sm font-bold text-gray-900">Logo e banner</h2>
        <div className="mt-4 flex flex-wrap gap-6">
          <div>
            <label className={labelCls}>Logo</label>
            <div className="mt-1">
              <UploadFoto
                bucket="avatars"
                preset="logo"
                currentUrl={form.logo_url || null}
                onUpload={(u) => setForm({ ...form, logo_url: u })}
                onRemove={() => setForm({ ...form, logo_url: '' })}
                label="Logo"
              />
            </div>
            <p className="mt-1 max-w-[220px] text-[11px] leading-snug text-gray-500">
              Quadrada (1:1), ideal <strong>512×512px</strong>. JPG, PNG ou
              WebP — até 15MB. PNG transparente: defina a cor de fundo abaixo.
            </p>
            <div className="mt-3">
              <label className={labelCls}>Cor de fundo da logo</label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="color"
                  value={form.logo_fundo_cor}
                  onChange={(e) => setForm({ ...form, logo_fundo_cor: e.target.value })}
                  className="h-8 w-12 rounded-lg border border-gray-200"
                />
                <span className="text-[11px] text-gray-500">
                  Preenchida atrás do PNG. Use branco (#ffffff) se sua logo for escura.
                </span>
              </div>
            </div>
          </div>
          <div>
            <label className={labelCls}>Banner principal</label>
            <div className="mt-1">
              <UploadFoto
                bucket="fotos"
                preset="banner"
                currentUrl={form.banner_url || null}
                onUpload={(u) => setForm({ ...form, banner_url: u })}
                onRemove={() => setForm({ ...form, banner_url: '' })}
                label="Banner"
                aspectRatio="video"
              />
            </div>
            <p className="mt-1 max-w-[260px] text-[11px] leading-snug text-gray-500">
              Paisagem (16:9), ideal <strong>1920×1080px</strong>. JPG, PNG ou
              WebP — até 15MB. O sistema otimiza e comprime automaticamente.
            </p>
          </div>
        </div>
      </section>

      {/* Textos */}
      <section className="space-y-4 rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-sm font-bold text-gray-900">Conteúdo</h2>
        <div>
          <label className={labelCls}>Título principal (headline)</label>
          <input
            type="text" maxLength={120} value={form.headline}
            onChange={(e) => setForm({ ...form, headline: e.target.value })}
            className={inputCls} placeholder="Ex: Marcenaria sob medida com qualidade"
          />
        </div>
        <div>
          <label className={labelCls}>Subtítulo</label>
          <input
            type="text" maxLength={250} value={form.subtitulo}
            onChange={(e) => setForm({ ...form, subtitulo: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Sobre</label>
          <textarea
            maxLength={3000} rows={4} value={form.sobre}
            onChange={(e) => setForm({ ...form, sobre: e.target.value })}
            className={inputCls}
          />
        </div>
      </section>

      {/* Diferenciais */}
      <ListaEditor<Diferencial>
        titulo="Diferenciais (até 4)"
        itens={diferenciais}
        max={4}
        novo={() => ({ icone: '✅', titulo: '', descricao: '' })}
        onChange={setDiferenciais}
        render={(d, set) => (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[88px_1fr]">
            <div>
              <IconePicker
                value={d.icone}
                onChange={(ic) => set({ ...d, icone: ic })}
              />
              <p className="mt-1 text-center text-[10px] text-gray-400">ícone</p>
            </div>
            <div className="space-y-2">
              <input
                value={d.titulo}
                onChange={(e) => set({ ...d, titulo: e.target.value })}
                maxLength={60}
                className="input"
                placeholder="Título do diferencial"
              />
              <input
                value={d.descricao}
                onChange={(e) => set({ ...d, descricao: e.target.value })}
                maxLength={200}
                className="input"
                placeholder="Descrição curta"
              />
            </div>
          </div>
        )}
      />

      {/* Serviços ricos */}
      <ListaEditor<ServicoRico>
        titulo="Serviços (até 8)"
        itens={servicos}
        max={8}
        novo={() => ({ imagem_url: undefined, video_url: undefined, titulo: '', descricao: '' })}
        onChange={setServicos}
        render={(s, set) => (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-4">
              <div>
                <UploadFoto
                  bucket="fotos"
                  preset="foto"
                  currentUrl={s.imagem_url ?? null}
                  onUpload={(u) => set({ ...s, imagem_url: u })}
                  onRemove={() => set({ ...s, imagem_url: undefined })}
                  label="Imagem"
                />
                <p className="mt-1 text-[10px] text-gray-400">Foto do serviço</p>
              </div>
              <div>
                <UploadVideo
                  currentUrl={s.video_url ?? null}
                  onUpload={(u) => set({ ...s, video_url: u })}
                  onRemove={() => set({ ...s, video_url: undefined })}
                />
                <p className="mt-1 text-[10px] text-gray-400">Vídeo (opcional)</p>
              </div>
            </div>
            <input
              value={s.titulo}
              onChange={(e) => set({ ...s, titulo: e.target.value })}
              maxLength={80}
              className="input"
              placeholder="Nome do serviço"
            />
            <input
              value={s.descricao}
              onChange={(e) => set({ ...s, descricao: e.target.value })}
              maxLength={300}
              className="input"
              placeholder="Descrição"
            />
          </div>
        )}
      />

      {/* Vídeos */}
      <ListaEditor<VideoMicrosite>
        titulo="Vídeos (até 6)"
        itens={videos}
        max={6}
        novo={() => ({ titulo: '', youtube_id: '' })}
        onChange={setVideos}
        render={(v, set) => (
          <div className="space-y-2">
            <input
              value={v.titulo}
              onChange={(e) => set({ ...v, titulo: e.target.value })}
              maxLength={100}
              className="input"
              placeholder="Título do vídeo"
            />
            <p className="text-[11px] font-semibold text-gray-500">
              Link do YouTube:
            </p>
            <input
              value={v.youtube_id ?? ''}
              onChange={(e) => {
                // aceita link completo ou só o ID
                const raw = e.target.value.trim();
                const m = raw.match(
                  /(?:youtu\.be\/|v=|embed\/|shorts\/)([a-zA-Z0-9_-]{5,20})/
                );
                set({ ...v, youtube_id: m ? m[1]! : raw });
              }}
              maxLength={120}
              className="input"
              placeholder="https://youtu.be/dQw4w9WgXcQ"
            />
          </div>
        )}
      />

      {/* Depoimentos */}
      <ListaEditor<Depoimento>
        titulo="Depoimentos (até 12)"
        itens={depoimentos}
        max={12}
        novo={() => ({ nome: '', texto: '', nota: 5, video_url: undefined })}
        onChange={setDepoimentos}
        render={(d, set) => (
          <div className="space-y-2">
            <input
              value={d.nome}
              onChange={(e) => set({ ...d, nome: e.target.value })}
              maxLength={80}
              className="input"
              placeholder="Nome do cliente"
            />
            <textarea
              value={d.texto}
              onChange={(e) => set({ ...d, texto: e.target.value })}
              maxLength={500}
              rows={2}
              className="input"
              placeholder="Depoimento"
            />
            <select
              value={d.nota}
              onChange={(e) => set({ ...d, nota: Number(e.target.value) })}
              className="input"
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n} estrelas</option>
              ))}
            </select>
            <div>
              <p className="mb-1 text-[11px] font-semibold text-gray-500">
                Depoimento em vídeo (opcional):
              </p>
              <UploadVideo
                currentUrl={d.video_url ?? null}
                onUpload={(u) => set({ ...d, video_url: u })}
                onRemove={() => set({ ...d, video_url: undefined })}
              />
            </div>
          </div>
        )}
      />

      {/* Contato + Localização */}
      <section className="space-y-4 rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-sm font-bold text-gray-900">Contato e localização</h2>
        <div>
          <label className={labelCls}>Mensagem que o cliente já leva pronta no WhatsApp</label>
          <input
            type="text"
            maxLength={300}
            value={form.mensagem_whatsapp}
            onChange={(e) => setForm({ ...form, mensagem_whatsapp: e.target.value })}
            className={inputCls}
            placeholder="Olá! Vim pelo site e gostaria de um orçamento."
          />
          <p className="mt-1 text-[11px] text-gray-500">Vale para todos os botões de WhatsApp do seu site. Em branco: &quot;Olá! Vim pelo site e gostaria de um orçamento.&quot;</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>WhatsApp</label>
            <input
              type="tel"
              inputMode="numeric"
              value={form.whatsapp}
              onChange={(e) =>
                setForm({ ...form, whatsapp: mascararTelefone(e.target.value) })
              }
              maxLength={15}
              className={inputCls}
              placeholder="(67) 99999-9999"
            />
          </div>
          <div>
            <label className={labelCls}>Telefone</label>
            <input
              type="tel"
              inputMode="numeric"
              value={form.telefone}
              onChange={(e) =>
                setForm({ ...form, telefone: mascararTelefone(e.target.value) })
              }
              maxLength={15}
              className={inputCls}
              placeholder="(67) 3333-4444"
            />
          </div>
        </div>
        <div>
          <label className={labelCls}>Endereço completo</label>
          <input
            value={form.endereco_completo}
            onChange={(e) => setForm({ ...form, endereco_completo: e.target.value })}
            maxLength={300}
            className={inputCls}
            placeholder="Rua, número, bairro, cidade"
          />
        </div>
        <div>
          <label className={labelCls}>Link do Google Meu Negócio (opcional)</label>
          <input
            value={form.google_maps_url}
            onChange={(e) => setForm({ ...form, google_maps_url: e.target.value })}
            maxLength={500}
            className={inputCls}
            placeholder="https://maps.app.goo.gl/..."
          />
          <p className="mt-1 text-[11px] text-gray-500">
            Se tiver Google Meu Negócio, cole o link — mostraremos sua localização no mapa.
          </p>
        </div>
      </section>

      {/* Domínio personalizado (Premium) */}
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <Globe className="h-4 w-4" /> Domínio personalizado
          <span className="rounded-full bg-fuchsia-100 px-2 py-0.5 text-[10px] font-bold uppercase text-fuchsia-700">
            Premium
          </span>
        </h2>

        {!isPremium ? (
          <div className="mt-4 flex items-start gap-3 rounded-lg border border-fuchsia-200 bg-fuchsia-50 p-4">
            <Lock className="mt-0.5 h-4 w-4 flex-shrink-0 text-fuchsia-600" />
            <p className="text-sm text-fuchsia-800">
              Use seu próprio domínio (ex.: <strong>seunegocio.com.br</strong>) com o
              plano Premium. Faça upgrade na aba{' '}
              <a href="/patrocinar" className="font-bold underline">
                Patrocinar
              </a>
              .
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div>
              <label className={labelCls}>Seu domínio</label>
              <input
                value={dominio}
                onChange={(e) => setDominio(e.target.value)}
                maxLength={253}
                className={inputCls}
                placeholder="seunegocio.com.br"
              />
              <p className="mt-1 text-[11px] text-gray-500">
                Aponte um registro <strong>CNAME</strong> do seu domínio para{' '}
                <code className="rounded bg-gray-100 px-1">servicosfacil.com.br</code>.
                Depois salve aqui — a equipe confere o DNS e ativa.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={salvarDominio}
                disabled={dominioLoading}
                className="btn-outline inline-flex items-center gap-1.5 text-sm"
              >
                {dominioLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Globe className="h-4 w-4" />
                )}
                Salvar domínio
              </button>
              {dominio && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    dominioVerificado
                      ? 'bg-green-100 text-green-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {dominioVerificado ? 'Verificado' : 'Aguardando verificação'}
                </span>
              )}
            </div>
            {dominioMsg && (
              <div
                className={`rounded-lg border p-3 text-sm ${
                  dominioMsg.tipo === 'ok'
                    ? 'border-green-200 bg-green-50 text-green-700'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {dominioMsg.texto}
              </div>
            )}
          </div>
        )}
      </section>

      {msg && msg.tipo === 'err' && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {msg.texto}
        </div>
      )}

      {urlPublicada && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-5">
          <p className="font-bold text-green-800">✅ Site publicado!</p>
          <p className="mt-1 text-sm text-green-700">
            Seu site está online. Clique para abrir ou copie o endereço e
            compartilhe com seus clientes:
          </p>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <a
              href={urlPublicada}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 truncate rounded-lg border border-green-300 bg-white px-3 py-2 text-sm font-semibold text-brand-600 underline-offset-2 hover:underline"
            >
              {urlPublicada}
            </a>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={copiarUrl}
                className="inline-flex items-center gap-1.5 rounded-lg border border-green-300 bg-white px-3 py-2 text-sm font-bold text-green-700 hover:bg-green-100"
              >
                {copiado ? (
                  <>
                    <Check className="h-4 w-4" /> Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" /> Copiar
                  </>
                )}
              </button>
              <a
                href={urlPublicada}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm font-bold text-white hover:bg-green-700"
              >
                <ExternalLink className="h-4 w-4" /> Abrir site
              </a>
            </div>
          </div>
        </div>
      )}

      <button type="submit" disabled={loading} className="btn-accent w-full py-3">
        {loading ? (
          <Loader2 className="mx-auto h-5 w-5 animate-spin" />
        ) : (
          <>
            <Save className="mr-2 inline h-4 w-4" /> Salvar e publicar site
          </>
        )}
      </button>
    </form>

    <PreviaAoVivo
      tema={tema}
      prestador={prestador ?? { nome_exibicao: form.headline || 'Seu negócio' }}
      m={{
        ...form,
        whatsapp: form.whatsapp.replace(/\D/g, '') || null,
        telefone: form.telefone.replace(/\D/g, '') || null,
        latitude: inicial?.latitude == null ? null : Number(inicial.latitude),
        longitude: inicial?.longitude == null ? null : Number(inicial.longitude),
        diferenciais: diferenciais.filter((d) => d.titulo.trim().length >= 2),
        servicos_ricos: servicos.filter((s) => s.titulo.trim().length >= 2),
        videos: videos.filter((v) => (v.youtube_id && v.youtube_id.trim().length > 0) || !!v.video_url),
        depoimentos: depoimentos.filter((d) => d.nome.trim().length >= 2 && d.texto.trim().length >= 5),
      }}
    />
    </div>
  );
}

/** Editor genérico de lista dinâmica (DRY: usado por todos os blocos) */
function ListaEditor<T>({
  titulo,
  itens,
  max,
  novo,
  onChange,
  render,
}: {
  titulo: string;
  itens: T[];
  max: number;
  novo: () => T;
  onChange: (v: T[]) => void;
  render: (item: T, set: (v: T) => void) => React.ReactNode;
}) {
  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-gray-900">{titulo}</h2>
        {itens.length < max && (
          <button
            type="button"
            onClick={() => onChange([...itens, novo()])}
            className="inline-flex items-center gap-1 rounded-lg border border-accent-300 px-2.5 py-1 text-xs font-bold text-accent-700 hover:bg-accent-50"
          >
            <Plus className="h-3.5 w-3.5" /> Adicionar
          </button>
        )}
      </div>
      <div className="mt-4 space-y-4">
        {itens.length === 0 && (
          <p className="text-xs text-gray-400">Nenhum item ainda. Clique em &quot;Adicionar&quot;.</p>
        )}
        {itens.map((item, i) => (
          <div key={i} className="rounded-lg border border-gray-200 p-4">
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => onChange(itens.filter((_, idx) => idx !== i))}
                className="text-red-500 hover:text-red-700"
                aria-label="Remover"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            {render(item, (v) => onChange(itens.map((it, idx) => (idx === i ? v : it))))}
          </div>
        ))}
      </div>
    </section>
  );
}
