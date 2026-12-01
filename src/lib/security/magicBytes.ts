/**
 * Validação de tipo de arquivo por assinatura binária (magic bytes).
 * Impede que um atacante renomeie um .exe/.php para .jpg e bypasse
 * a validação por extensão ou Content-Type header.
 */

export type AllowedMimeType =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'image/gif'
  | 'video/mp4'
  | 'video/webm'
  | 'video/quicktime';

interface MagicSignature {
  offset: number;
  bytes: number[];
  mimeType: AllowedMimeType;
}

const SIGNATURES: MagicSignature[] = [
  // JPEG: FF D8 FF
  { offset: 0, bytes: [0xFF, 0xD8, 0xFF], mimeType: 'image/jpeg' },
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  { offset: 0, bytes: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], mimeType: 'image/png' },
  // WebP: começa com RIFF
  { offset: 0, bytes: [0x52, 0x49, 0x46, 0x46], mimeType: 'image/webp' },
  // GIF87a / GIF89a
  { offset: 0, bytes: [0x47, 0x49, 0x46, 0x38], mimeType: 'image/gif' },
  // MP4: atom ftyp no offset 4
  { offset: 4, bytes: [0x66, 0x74, 0x79, 0x70], mimeType: 'video/mp4' },
  // WebM: EBML header
  { offset: 0, bytes: [0x1A, 0x45, 0xDF, 0xA3], mimeType: 'video/webm' },
  // MOV/QuickTime: ftyp qt
  { offset: 4, bytes: [0x66, 0x74, 0x79, 0x70, 0x71, 0x74], mimeType: 'video/quicktime' },
];

export interface MagicBytesResult {
  valid: boolean;
  detectedType: AllowedMimeType | null;
  error?: string;
}

export function validateMagicBytes(
  buffer: Uint8Array,
  allowedTypes: AllowedMimeType[]
): MagicBytesResult {
  if (buffer.length < 4) {
    return { valid: false, detectedType: null, error: 'Arquivo muito pequeno ou corrompido.' };
  }

  for (const sig of SIGNATURES) {
    if (!allowedTypes.includes(sig.mimeType)) continue;
    const slice = buffer.slice(sig.offset, sig.offset + sig.bytes.length);
    if (slice.length < sig.bytes.length) continue;
    if (sig.bytes.every((b, i) => slice[i] === b)) {
      return { valid: true, detectedType: sig.mimeType };
    }
  }

  return {
    valid: false,
    detectedType: null,
    error:
      'Tipo de arquivo não permitido. Envie apenas imagens (JPEG, PNG, WebP, GIF) ou vídeos (MP4, WebM, MOV).',
  };
}

/** Lê os primeiros 16 bytes de um File/Blob */
export async function readMagicBytes(file: File | Blob): Promise<Uint8Array> {
  return new Uint8Array(await file.slice(0, 16).arrayBuffer());
}

export const ALLOWED_IMAGE_TYPES: AllowedMimeType[] = [
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
];
export const ALLOWED_VIDEO_TYPES: AllowedMimeType[] = [
  'video/mp4', 'video/webm', 'video/quicktime',
];
export const ALLOWED_ALL_TYPES: AllowedMimeType[] = [
  ...ALLOWED_IMAGE_TYPES,
  ...ALLOWED_VIDEO_TYPES,
];
