import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { uploadVideoSchema } from '@/lib/validations/schemas';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';

const MAX_VIDEO = 50 * 1024 * 1024; // 50MB

/** Assinatura de container de vídeo (defesa além do mime declarado) */
function assinaturaVideoOk(bytes: Uint8Array, mime: string): boolean {
  // WebM / Matroska → EBML: 1A 45 DF A3
  if (mime === 'video/webm') {
    return (
      bytes[0] === 0x1a &&
      bytes[1] === 0x45 &&
      bytes[2] === 0xdf &&
      bytes[3] === 0xa3
    );
  }
  // MP4 / MOV → "ftyp" no offset 4
  return (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  );
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const formData = await req.formData();
  const file = formData.get('file') as File | null;
  if (!file) return NextResponse.json({ error: 'Arquivo ausente' }, { status: 400 });

  const parsed = uploadVideoSchema.safeParse({
    mimeType: file.type,
    size: file.size,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length > MAX_VIDEO) {
    return NextResponse.json({ error: 'Vídeo maior que 50MB' }, { status: 413 });
  }
  if (!assinaturaVideoOk(bytes.slice(0, 16), file.type)) {
    return NextResponse.json({ error: 'Arquivo de vídeo inválido' }, { status: 400 });
  }

  const ext =
    file.type === 'video/webm' ? 'webm' : file.type === 'video/quicktime' ? 'mov' : 'mp4';
  const path = `${user.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage.from('videos').upload(path, bytes, {
    contentType: file.type,
    cacheControl: '31536000',
    upsert: false,
  });

  if (error) {
    logger.error('[UPLOAD VIDEO] storage error', { message: error.message });
    return NextResponse.json({ error: 'Erro no upload do vídeo' }, { status: 500 });
  }

  const { data: urlData } = supabase.storage.from('videos').getPublicUrl(path);
  return NextResponse.json({ url: urlData.publicUrl, path });
}
