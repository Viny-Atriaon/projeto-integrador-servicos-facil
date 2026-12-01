import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;

function getKey(): Buffer {
  const hex = process.env.GATEWAY_ENCRYPTION_KEY;
  if (!hex || hex.length !== 64) {
    throw new Error('GATEWAY_ENCRYPTION_KEY deve ser uma string hex de 32 bytes (64 chars)');
  }
  return Buffer.from(hex, 'hex');
}

/** Serializa objeto → JSON → criptografa. Retorna string `iv:tag:ciphertext` (todos hex). */
export function encrypt(value: Record<string, string>): string {
  const key = getKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const json = JSON.stringify(value);
  const enc = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [iv.toString('hex'), tag.toString('hex'), enc.toString('hex')].join(':');
}

/** Inverte `encrypt`. Retorna null se o token for inválido/corrompido. */
export function decrypt(token: string): Record<string, string> | null {
  try {
    const key = getKey();
    const parts = token.split(':');
    if (parts.length !== 3) return null;
    const [ivHex, tagHex, ctHex] = parts as [string, string, string];

    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) return null;

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);

    const dec = Buffer.concat([decipher.update(Buffer.from(ctHex, 'hex')), decipher.final()]);
    return JSON.parse(dec.toString('utf8')) as Record<string, string>;
  } catch {
    return null;
  }
}
