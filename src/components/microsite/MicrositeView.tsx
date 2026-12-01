/**
 * Microsite v2 — apresentação (F13/F14, ADR-010). Componente sem acesso a dados: recebe tudo por props,
 * para servir ao site público (`/[slug]`) e à pré-visualização ao vivo do editor com o MESMO visual.
 * Toda cor vem das variáveis do tema (`resolverTema`), nunca de branco/cinza fixo. As seções seguem a
 * ordem e a visibilidade escolhidas no tema; o fundo alterna pela posição em que cada uma aparece.
 */
import Image from 'next/image';
import { CheckCircle2, MapPin, MessageCircle, Navigation, Phone, Star } from 'lucide-react';
import type { Depoimento, Diferencial, ServicoRico, VideoMicrosite } from '@/lib/validations/microsite';
import { normalizarSecoes, resolverTema, type Secao, type Tema } from '@/lib/microsite/tema';
import { linkWhatsApp, telefoneWhatsApp } from '@/lib/whatsapp/mensagens';
import { Revelar } from '@/components/ui/Revelar';
import { CLASSES_FONTES, PILHA_FONTES } from './fontes';
import './microsite.css';

export interface DadosMicrosite {
  cor_primaria: string;
  cor_destaque: string;
  logo_fundo_cor?: string | null;
  banner_url?: string | null;
  logo_url?: string | null;
  headline?: string | null;
  subtitulo?: string | null;
  sobre?: string | null;
  diferenciais?: Diferencial[];
  servicos_ricos?: ServicoRico[];
  depoimentos?: Depoimento[];
  videos?: VideoMicrosite[];
  whatsapp?: string | null;
  telefone?: string | null;
  mensagem_whatsapp?: string | null;
  endereco_completo?: string | null;
  google_maps_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface PrestadorMicrosite {
  nome_exibicao: string;
  cidade?: string | null;
  estado?: string | null;
  categoria?: { nome: string; emoji: string | null } | null;
}

/** url() de CSS a partir de URL já validada: neutraliza aspas/barra/quebra que fechariam a declaração */
function urlCss(url: string) {
  return `url("${url.replace(/["\\\n\r]/g, (c) => encodeURIComponent(c))}")`;
}

function Titulo({ children }: { children: React.ReactNode }) {
  return (
    <Revelar variante="fade">
      <h2 className="mx-h2 text-center text-2xl font-bold sm:text-3xl">{children}</h2>
      <div className="mx-traco mx-auto mt-2 h-1 w-12 rounded-full" />
    </Revelar>
  );
}

export function MicrositeView({
  prestador,
  m,
  tema,
  homeServicosFacil,
  preview = false,
}: {
  prestador: PrestadorMicrosite;
  m: DadosMicrosite;
  tema: Tema;
  homeServicosFacil: string;
  /** na pré-visualização do editor: sem barra flutuante fixa (cobriria o editor) e sem mapa */
  preview?: boolean;
}) {
  const { vars } = resolverTema({ primaria: m.cor_primaria, destaque: m.cor_destaque }, tema);
  const fonte = PILHA_FONTES[tema.fonte];
  const estilo = {
    ...vars,
    '--mx-fonte-titulo': fonte.titulo,
    '--mx-fonte-texto': fonte.texto,
    ...(m.banner_url ? { '--mx-banner': urlCss(m.banner_url) } : {}),
  } as React.CSSProperties;

  const cat = prestador.categoria;
  const diferenciais = m.diferenciais ?? [];
  const servicos = m.servicos_ricos ?? [];
  const depoimentos = m.depoimentos ?? [];
  const videos = (m.videos ?? []).filter((v) => v.youtube_id);
  const nServ = servicos.length;
  const gridServicos = nServ <= 1 ? 'sm:grid-cols-1 max-w-md' : nServ === 2 || nServ === 4 ? 'sm:grid-cols-2 max-w-3xl' : 'sm:grid-cols-2 lg:grid-cols-3';

  const wpp = m.whatsapp || m.telefone;
  const wppLink = wpp && telefoneWhatsApp(wpp) ? linkWhatsApp(wpp, m.mensagem_whatsapp?.trim() || 'Olá! Vim pelo site e gostaria de um orçamento.') : null;
  const temCoord = m.latitude != null && m.longitude != null;
  const mapaSrc = temCoord
    ? `https://www.google.com/maps?q=${m.latitude},${m.longitude}&z=15&output=embed`
    : m.endereco_completo
      ? `https://www.google.com/maps?q=${encodeURIComponent(m.endereco_completo)}&z=15&output=embed`
      : null;
  const comoChegar = temCoord
    ? `https://www.google.com/maps/dir/?api=1&destination=${m.latitude},${m.longitude}`
    : m.endereco_completo
      ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(m.endereco_completo)}`
      : null;

  const layout = tema.layout;
  const comBanner = !!m.banner_url && (layout === 'classico' || layout === 'impacto');
  const alinhado = layout === 'moderno' || layout === 'minimalista';
  const titulo = m.headline || prestador.nome_exibicao;
  const linhaCategoria = [cat ? `${cat.emoji ?? ''} ${cat.nome}`.trim() : null, prestador.cidade && prestador.estado ? `${prestador.cidade}/${prestador.estado}` : null]
    .filter(Boolean)
    .join(' · ');

  // ── Seções (cada uma devolve null quando não tem conteúdo) ──────────────────────────────
  const secoes: Record<Secao, (alt: boolean) => React.ReactNode> = {
    diferenciais: (alt) =>
      diferenciais.length > 0 && (
        <section key="diferenciais" className={`${alt ? 'mx-alt ' : ''}py-14`}>
          <div className="container grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {diferenciais.map((d, i) => (
              <Revelar key={i} variante="zoom" delay={i * 90}>
                <div className="mx-card mx-card-acento mx-elevar group h-full p-6 text-center">
                  <div className="mx-icone mx-auto flex h-14 w-14 items-center justify-center text-3xl transition-transform duration-300 group-hover:scale-110">
                    {d.icone}
                  </div>
                  <h3 className="mx-titulo mt-3 font-bold">{d.titulo}</h3>
                  <p className="mx-suave mt-1 text-sm">{d.descricao}</p>
                </div>
              </Revelar>
            ))}
          </div>
        </section>
      ),

    sobre: (alt) =>
      m.sobre && (
        <section key="sobre" className={`${alt ? 'mx-alt ' : ''}py-14`}>
          <div className="container max-w-3xl text-center">
            <Titulo>Sobre</Titulo>
            <Revelar>
              <p className="mt-4 whitespace-pre-line text-base leading-relaxed">{m.sobre}</p>
            </Revelar>
          </div>
        </section>
      ),

    servicos: (alt) =>
      servicos.length > 0 && (
        <section key="servicos" className={`${alt ? 'mx-alt ' : ''}py-14`}>
          <div className="container">
            <Titulo>Nossos serviços</Titulo>
            <div className={`mx-auto mt-8 grid grid-cols-1 gap-6 ${gridServicos}`}>
              {servicos.map((s, i) => (
                <Revelar key={i} delay={i * 90}>
                  <div className="mx-card mx-elevar group h-full overflow-hidden shadow-sm" style={{ borderTop: '3px solid var(--mx-primaria)' }}>
                    {(s.video_url || s.imagem_url) && (
                      <div className="h-44 w-full overflow-hidden bg-black">
                        {s.video_url ? (
                          <video src={s.video_url} controls preload="metadata" poster={s.imagem_url ?? undefined} className="h-44 w-full object-cover" />
                        ) : (
                          <Image src={s.imagem_url!} alt={s.titulo} width={400} height={176} className="mx-zoom h-44 w-full object-cover" />
                        )}
                      </div>
                    )}
                    <div className="p-5">
                      <h3 className="mx-titulo font-bold">{s.titulo}</h3>
                      <p className="mx-suave mt-1 text-sm">{s.descricao}</p>
                      {wppLink && (
                        <a href={wppLink} target="_blank" rel="noopener noreferrer" className="mx-link mt-3 inline-flex items-center gap-1 text-sm font-bold transition-all hover:gap-2">
                          <MessageCircle className="h-4 w-4" /> Solicitar
                        </a>
                      )}
                    </div>
                  </div>
                </Revelar>
              ))}
            </div>
          </div>
        </section>
      ),

    videos: (alt) =>
      videos.length > 0 && (
        <section key="videos" className={`${alt ? 'mx-alt ' : ''}py-14`}>
          <div className="container">
            <Titulo>Vídeos</Titulo>
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
              {videos.map((v, i) => (
                <Revelar key={i} delay={i * 90} className="mx-card overflow-hidden shadow-sm">
                  <div className="aspect-video bg-black">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${v.youtube_id}`}
                      title={v.titulo}
                      className="h-full w-full"
                      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                  <p className="p-3 text-sm font-semibold">{v.titulo}</p>
                </Revelar>
              ))}
            </div>
          </div>
        </section>
      ),

    depoimentos: (alt) =>
      depoimentos.length > 0 && (
        <section key="depoimentos" className={`${alt ? 'mx-alt ' : ''}py-14`}>
          <div className="container">
            <Titulo>O que dizem nossos clientes</Titulo>
            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {depoimentos.map((d, i) => (
                <Revelar key={i} variante="zoom" delay={i * 80}>
                  <div className="mx-card mx-card-lateral mx-elevar h-full p-6">
                    <div className="flex gap-0.5" aria-label={`${d.nota} de 5 estrelas`}>
                      {Array.from({ length: 5 }).map((_, n) => (
                        <Star key={n} className={`h-4 w-4 ${n < d.nota ? 'fill-yellow-400 text-yellow-400' : 'mx-suave'}`} />
                      ))}
                    </div>
                    {d.video_url && <video src={d.video_url} controls preload="metadata" className="mt-3 w-full rounded-lg bg-black" />}
                    <p className="mt-3 text-sm italic">&ldquo;{d.texto}&rdquo;</p>
                    <p className="mx-titulo mt-3 text-sm font-bold">{d.nome}</p>
                  </div>
                </Revelar>
              ))}
            </div>
          </div>
        </section>
      ),

    // só com o link do Google Meu Negócio
    localizacao: (alt) =>
      m.google_maps_url && (
        <section key="localizacao" className={`${alt ? 'mx-alt ' : ''}py-14`}>
          <div className="container max-w-4xl">
            <Titulo>Onde estamos</Titulo>
            {m.endereco_completo && (
              <p className="mx-suave mt-4 flex items-center justify-center gap-1 text-sm">
                <MapPin className="h-4 w-4" /> {m.endereco_completo}
              </p>
            )}
            {mapaSrc && !preview && (
              <div className="mt-6 overflow-hidden shadow-sm mx-raio">
                <iframe src={mapaSrc} title="Localização" className="h-80 w-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
              </div>
            )}
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              {comoChegar && (
                <a href={comoChegar} target="_blank" rel="noopener noreferrer" className="mx-btn-destaque inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold transition-transform duration-200 hover:scale-105">
                  <Navigation className="h-4 w-4" /> Como chegar
                </a>
              )}
              <a href={m.google_maps_url} target="_blank" rel="noopener noreferrer" className="mx-btn-contorno inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold transition-transform duration-200 hover:scale-105">
                <MapPin className="h-4 w-4" /> Ver perfil no Google
              </a>
            </div>
          </div>
        </section>
      ),

    contato: () => (
      <section key="contato" className="mx-cta px-4 py-16 text-center">
        <Revelar variante="zoom">
          <h2 className="text-2xl font-extrabold sm:text-3xl">Vamos conversar?</h2>
          <p className="mt-2 opacity-90">Entre em contato e solicite seu orçamento sem compromisso.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {wppLink && (
              <a href={wppLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-[#25d366] px-6 py-3 font-bold text-white shadow-lg transition-transform duration-200 hover:scale-105 hover:bg-[#1ebe5d]">
                <MessageCircle className="h-5 w-5" /> WhatsApp
              </a>
            )}
            {m.telefone && (
              <a href={`tel:+55${m.telefone}`} className="inline-flex items-center gap-2 rounded-full border-2 border-current px-6 py-3 font-bold transition-transform duration-200 hover:scale-105">
                <Phone className="h-5 w-5" /> Ligar
              </a>
            )}
          </div>
        </Revelar>
      </section>
    ),
  };

  // ordem e visibilidade do tema; o fundo alterna entre as seções que de fato aparecem
  let posicao = 0;
  const corpo = normalizarSecoes(tema.secoes)
    .filter((s) => s.visivel)
    .map((s) => {
      const no = secoes[s.id](posicao % 2 === 1);
      if (no) posicao++;
      return no || null;
    });

  return (
    <div data-mx-layout={layout} data-mx-efeitos={tema.efeitos} style={estilo} className={`mx ${CLASSES_FONTES} min-h-screen`}>
      <div className="mx-faixa h-1.5 w-full" />

      {/* CAPA */}
      <header className="mx-hero px-4" data-banner={comBanner ? '1' : '0'}>
        {layout === 'moderno' && <div className="mx-hero-blob" aria-hidden />}
        <div className={`container relative py-20 sm:py-28 ${layout === 'moderno' ? 'grid items-center gap-10 lg:grid-cols-2' : alinhado ? 'max-w-4xl' : 'text-center'}`}>
          <div className={comBanner || layout === 'classico' ? 'mx-hero-sombra' : ''}>
            {m.logo_url && (
              <div
                className={`anim-float mb-5 flex h-20 w-20 items-center justify-center overflow-hidden border-4 border-white/30 sm:h-28 sm:w-28 ${alinhado ? '' : 'mx-auto'}`}
                style={{ backgroundColor: m.logo_fundo_cor ?? '#ffffff', borderRadius: 'var(--mx-raio)' }}
              >
                <Image src={m.logo_url} alt={prestador.nome_exibicao} width={128} height={128} className="h-full w-full object-contain" />
              </div>
            )}
            {linhaCategoria && <p className="anim-hero-title text-xs font-bold uppercase tracking-widest opacity-90">{linhaCategoria}</p>}
            <h1
              className={`anim-hero-title mt-3 font-extrabold leading-tight ${
                layout === 'impacto' ? 'text-4xl sm:text-6xl lg:text-7xl' : layout === 'minimalista' ? 'text-4xl sm:text-6xl' : 'text-3xl sm:text-5xl'
              }`}
            >
              {titulo}
            </h1>
            {layout === 'minimalista' && <div className="mx-traco mt-5 h-1 w-20 rounded-full" />}
            {m.subtitulo && <p className={`anim-hero-sub mt-4 max-w-2xl text-base opacity-90 sm:text-lg ${alinhado ? '' : 'mx-auto'}`}>{m.subtitulo}</p>}
            {wppLink && (
              <a
                href={wppLink}
                target="_blank"
                rel="noopener noreferrer"
                className="anim-hero-cta mt-7 inline-flex items-center gap-2 rounded-full bg-[#25d366] px-7 py-3.5 text-base font-bold text-white shadow-lg transition-transform duration-200 hover:scale-105 hover:bg-[#1ebe5d]"
              >
                <MessageCircle className="h-5 w-5" /> Falar no WhatsApp
              </a>
            )}
          </div>
          {layout === 'moderno' && m.banner_url && (
            <div className="anim-hero-sub relative aspect-[4/3] w-full overflow-hidden shadow-2xl mx-raio">
              {/* <img>: o banner pode estar em domínio fora da lista do next/image (quebraria a página) */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.banner_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
            </div>
          )}
        </div>
      </header>

      {layout === 'minimalista' && m.banner_url && (
        <div className="container pt-10">
          <div className="relative aspect-[21/9] w-full overflow-hidden mx-raio">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.banner_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
          </div>
        </div>
      )}

      {corpo}

      {/* Contato flutuante (fora da pré-visualização) */}
      {!preview && (wppLink || m.telefone) && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 sm:bottom-6 sm:right-6">
          {wppLink && (
            <a href={wppLink} target="_blank" rel="noopener noreferrer" aria-label="Falar no WhatsApp" className="flex items-center gap-2 rounded-full bg-[#25d366] px-5 py-3 font-bold text-white shadow-xl ring-1 ring-black/5 transition-transform duration-200 hover:scale-105 hover:bg-[#1ebe5d]">
              <MessageCircle className="h-5 w-5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </a>
          )}
          {m.telefone && (
            <a href={`tel:+55${m.telefone}`} aria-label="Ligar agora" className="mx-btn-primario flex items-center gap-2 px-5 py-3 font-bold shadow-xl ring-1 ring-black/5 transition-transform duration-200 hover:scale-105">
              <Phone className="h-5 w-5" />
              <span className="hidden sm:inline">Ligar</span>
            </a>
          )}
        </div>
      )}

      <footer className="bg-gray-900 py-6 pb-24 text-center text-xs text-gray-400 sm:pb-6">
        <a href={homeServicosFacil} target="_blank" rel="noopener noreferrer" aria-label="Ir para o ServiçosFácil" className="inline-flex flex-col items-center transition-colors hover:text-white">
          <CheckCircle2 className="mb-1 h-4 w-4 text-accent-400" />
          <span>
            Site criado com <strong className="text-white">ServiçosFácil</strong>
          </span>
        </a>
      </footer>
    </div>
  );
}
