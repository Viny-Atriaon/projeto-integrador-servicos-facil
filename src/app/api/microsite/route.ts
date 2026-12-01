import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { bloqueioDePacote } from '@/lib/entitlements/direitos';
import { micrositeSchema } from '@/lib/validations/microsite';
import { sanitizeText } from '@/lib/security/sanitize';
import { logger } from '@/lib/logger';
import type { TablesInsert } from '@/types/database';
import { z } from 'zod';

const bodySchema = micrositeSchema.extend({
  prestador_id: z.string().uuid(),
});

/** POST /api/microsite — cria/atualiza o microsite do prestador (upsert) */
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const bloqueio = await bloqueioDePacote(user.id, 'microsite.ativo');
  if (bloqueio) return bloqueio;

  const raw = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    const LABELS: Record<string, string> = {
      whatsapp: 'WhatsApp',
      mensagem_whatsapp: 'Mensagem do botão de WhatsApp',
      telefone: 'Telefone',
      headline: 'Título principal',
      subtitulo: 'Subtítulo',
      sobre: 'Sobre',
      cor_primaria: 'Cor primária',
      cor_destaque: 'Cor de destaque',
      logo_fundo_cor: 'Cor de fundo da logo',
      tema: 'Aparência',
      banner_url: 'Banner',
      logo_url: 'Logo',
      google_maps_url: 'Link do Google Maps',
      endereco_completo: 'Endereço',
      diferenciais: 'Diferenciais',
      servicos_ricos: 'Serviços',
      depoimentos: 'Depoimentos',
      videos: 'Vídeos',
    };
    const err = parsed.error.errors[0];
    const campo = err?.path?.[0];
    const nome = typeof campo === 'string' ? (LABELS[campo] ?? campo) : null;
    return NextResponse.json(
      {
        error: nome
          ? `Confira o campo "${nome}": ${err?.message ?? 'valor inválido'}`
          : (err?.message ?? 'Validação falhou'),
      },
      { status: 400 }
    );
  }
  const { prestador_id, ...data } = parsed.data;

  // Verifica ownership (defesa extra além do RLS)
  const { data: prest } = await supabase
    .from('prestadores')
    .select('id')
    .eq('id', prestador_id)
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .single();
  if (!prest) {
    return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });
  }

  // Sanitiza textos livres (anti-XSS no site público)
  const payload: TablesInsert<'microsites'> = {
    prestador_id,
    cor_primaria: data.cor_primaria,
    cor_destaque: data.cor_destaque,
    logo_fundo_cor: data.logo_fundo_cor,
    tema: data.tema,
    banner_url: data.banner_url ?? null,
    logo_url: data.logo_url ?? null,
    headline: data.headline ? sanitizeText(data.headline) : null,
    subtitulo: data.subtitulo ? sanitizeText(data.subtitulo) : null,
    sobre: data.sobre ? sanitizeText(data.sobre) : null,
    diferenciais: data.diferenciais.map((d) => ({
      icone: d.icone,
      titulo: sanitizeText(d.titulo),
      descricao: sanitizeText(d.descricao),
    })),
    servicos_ricos: data.servicos_ricos.map((s) => ({
      imagem_url: s.imagem_url ?? null,
      video_url: s.video_url ?? null,
      titulo: sanitizeText(s.titulo),
      descricao: sanitizeText(s.descricao),
    })),
    depoimentos: data.depoimentos.map((d) => ({
      nome: sanitizeText(d.nome),
      texto: sanitizeText(d.texto),
      nota: d.nota,
      video_url: d.video_url ?? null,
    })),
    videos: data.videos.map((v) => ({
      titulo: sanitizeText(v.titulo),
      youtube_id: v.youtube_id || null,
      video_url: v.video_url ?? null,
    })),
    whatsapp: data.whatsapp || null,
    mensagem_whatsapp: data.mensagem_whatsapp ? sanitizeText(data.mensagem_whatsapp) : null,
    telefone: data.telefone || null,
    endereco_completo: data.endereco_completo ? sanitizeText(data.endereco_completo) : null,
    google_maps_url: data.google_maps_url ?? null,
    ativo: true,
    plano: 'basico',
  };

  const { error } = await supabase
    .from('microsites')
    .upsert(payload, { onConflict: 'prestador_id' });

  if (error) {
    logger.error('[API] /microsite error', { code: error.code, message: error.message });
    return NextResponse.json({ error: 'Erro ao salvar' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
