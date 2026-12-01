import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { uploadSchema } from '@/lib/validations/schemas';
import { otimizarImagem, type PresetImagem } from '@/lib/images/optimize';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs'; // sharp precisa do runtime Node

const MAX_INPUT = 15 * 1024 * 1024; // 15MB de entrada (antes de otimizar)
const MAGIC_NUMBERS: Record<string, number[][]> = {
  'image/jpeg': [[0xff, 0xd8, 0xff]],
  'image/png': [[0x89, 0x50, 0x4e, 0x47]],
  'image/webp': [[0x52, 0x49, 0x46, 0x46]], // RIFF (container WebP)
  'image/gif': [[0x47, 0x49, 0x46, 0x38]],
};

/** Verifica o magic number (não confia só no mime declarado) */
function validateMagicNumber(bytes: Uint8Array, mime: string): boolean {
  const signatures = MAGIC_NUMBERS[mime];
  if (!signatures) return false;
  return signatures.some((sig) => sig.every((byte, i) => bytes[i] === byte));
}

function presetDe(bucket: string, raw: string | null): PresetImagem {
  if (raw === 'logo' || raw === 'banner' || raw === 'foto') return raw;
  return bucket === 'avatars' ? 'logo' : 'foto';
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const formData = await req.formData();
  const file = formData.get('file') as File | null;
  const bucket = formData.get('bucket') as string | null;
  const presetRaw = formData.get('preset') as string | null;

  if (!file) return NextResponse.json({ error: 'Arquivo ausente' }, { status: 400 });

  const parsed = uploadSchema.safeParse({
    bucket,
    mimeType: file.type,
    size: file.size,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message },
      { status: 400 }
    );
  }

  const original = new Uint8Array(await file.arrayBuffer());
  if (original.length > MAX_INPUT) {
    return NextResponse.json({ error: 'Imagem maior que 15MB' }, { status: 413 });
  }
  if (!validateMagicNumber(original.slice(0, 16), file.type)) {
    return NextResponse.json({ error: 'Tipo de arquivo inválido' }, { status: 400 });
  }

  // Otimização: redimensiona + comprime + converte (resolve peso/velocidade)
  let otimizada;
  try {
    otimizada = await otimizarImagem(
      Buffer.from(original),
      file.type,
      presetDe(parsed.data.bucket, presetRaw)
    );
  } catch (e) {
    logger.error('[UPLOAD] otimização falhou', { message: e instanceof Error ? e.message : String(e) });
    return NextResponse.json(
      { error: 'Não foi possível processar a imagem' },
      { status: 422 }
    );
  }

  // Path: user_id/timestamp-random.ext (RLS bloqueia paths fora do user_id)
  const fileName = `${Date.now()}-${crypto.randomUUID()}.${otimizada.ext}`;
  const path = `${user.id}/${fileName}`;

  const { error } = await supabase.storage
    .from(parsed.data.bucket)
    .upload(path, otimizada.buffer, {
      contentType: otimizada.contentType,
      cacheControl: '31536000', // 1 ano (arquivo é imutável)
      upsert: false,
    });

  if (error) {
    logger.error('[UPLOAD] storage error', { message: error.message });
    return NextResponse.json({ error: 'Erro no upload' }, { status: 500 });
  }

  const { data: urlData } = supabase.storage
    .from(parsed.data.bucket)
    .getPublicUrl(path);

  return NextResponse.json({
    url: urlData.publicUrl,
    path,
    bytes: otimizada.buffer.length,
  });
}
