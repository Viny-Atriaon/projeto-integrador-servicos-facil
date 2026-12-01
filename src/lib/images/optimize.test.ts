import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import sharp from 'sharp';
import { otimizarImagem } from './optimize';

describe('otimizarImagem', () => {
  it('converte foto comum para webp dentro da largura do preset', async () => {
    const jpg = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#ff8800' } })
      .jpeg()
      .toBuffer();
    const r = await otimizarImagem(jpg, 'image/jpeg', 'foto');
    const meta = await sharp(r.buffer).metadata();
    expect(r.contentType).toBe('image/webp');
    expect(meta.width).toBe(1280);
  });

  it('recusa imagem acima de 40 megapixels antes de decodificar', async () => {
    // PNG de uma cor só: poucos KB em disco, 64 MP descomprimido
    const bomba = await sharp({ create: { width: 8000, height: 8000, channels: 3, background: '#000000' } })
      .png({ compressionLevel: 9 })
      .toBuffer();
    expect(bomba.length).toBeLessThan(2_000_000);
    await expect(otimizarImagem(bomba, 'image/png', 'foto')).rejects.toThrow(/pixel/i);
  });
});
