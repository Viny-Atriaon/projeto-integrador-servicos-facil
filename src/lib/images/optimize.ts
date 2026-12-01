import 'server-only';
import sharp from 'sharp';

/**
 * Otimizador de imagens — roda no servidor em todos os uploads.
 *
 * Objetivo: o prestador pode subir uma foto pesada (celular tira 3-10MB)
 * sem se preocupar. O servidor redimensiona, comprime e converte para
 * WebP, deixando o arquivo leve → menos armazenamento + carregamento
 * rápido no site público.
 */

export type PresetImagem = 'logo' | 'banner' | 'foto';

/**
 * Teto de 40 megapixels na entrada. Celular salva JPEG entre 12 e 50 MP (os de 200 MP gravam 12 MP por
 * padrão); acima disso é raro em foto real e comum em arquivo montado para derrubar o servidor.
 */
export const LIMITE_PIXELS_ENTRADA = 40_000_000;

/** Largura máxima por tipo de uso (altura proporcional, nunca amplia) */
const PRESETS: Record<PresetImagem, { maxW: number; quality: number }> = {
  logo: { maxW: 512, quality: 82 },
  banner: { maxW: 1920, quality: 80 },
  foto: { maxW: 1280, quality: 80 },
};

export interface ImagemOtimizada {
  buffer: Buffer;
  contentType: string;
  ext: string;
}

/**
 * Recebe o buffer original e devolve uma versão otimizada.
 * - GIF é preservado (pode ser animado) apenas com leve recompressão.
 * - Demais formatos viram WebP redimensionado.
 */
export async function otimizarImagem(
  input: Buffer,
  mime: string,
  preset: PresetImagem
): Promise<ImagemOtimizada> {
  const { maxW, quality } = PRESETS[preset];
  //o sharp lê o cabeçalho e recusa antes de decodificar se passar do teto. Sem isso, um
  // PNG de poucos KB com 30.000 x 30.000 pixels ocupa gigabytes de RAM no servidor de produção.
  const limiteEntrada = { limitInputPixels: LIMITE_PIXELS_ENTRADA };

  // GIF só é preservado no logo/avatar (bucket aceita gif e pode ser
  // animado). Em banner/foto vira WebP (1º frame) — bucket não aceita gif.
  if (mime === 'image/gif' && preset === 'logo') {
    const buffer = await sharp(input, { animated: true, ...limiteEntrada })
      .resize({ width: maxW, withoutEnlargement: true })
      .gif()
      .toBuffer();
    return { buffer, contentType: 'image/gif', ext: 'gif' };
  }

  const buffer = await sharp(input, limiteEntrada)
    .rotate() // respeita orientação EXIF (fotos de celular)
    .resize({ width: maxW, withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();

  return { buffer, contentType: 'image/webp', ext: 'webp' };
}
