import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { LOGO_MAX_BYTES } from '../../shared/schema.ts';

export class UploadError extends Error {
  name = 'UploadError';
}

type Kind = { ext: string; mime: string };

/** Identify an image by its bytes, never by the client-supplied type or name. */
export function sniffImage(buf: Buffer): Kind | null {
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { ext: 'png', mime: 'image/png' };
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP')
    return { ext: 'webp', mime: 'image/webp' };
  const head = buf.subarray(0, 1024).toString('utf8').trimStart().toLowerCase();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return { ext: 'svg', mime: 'image/svg+xml' };
  return null;
}

const SVG_DANGER = /<script|<foreignobject|\son[a-z]+\s*=|javascript:|<!entity|xlink:href\s*=\s*["']?(?!#)|href\s*=\s*["']?(?!#)/i;

export async function saveLogo(dir: string, file: File): Promise<string> {
  if (file.size === 0) throw new UploadError('The logo file is empty');
  if (file.size > LOGO_MAX_BYTES) throw new UploadError('Logos must be 1 MB or smaller');
  const buf = Buffer.from(await file.arrayBuffer());
  const kind = sniffImage(buf);
  if (!kind) throw new UploadError('Logos must be PNG, JPG, SVG or WebP images');
  if (kind.ext === 'svg' && SVG_DANGER.test(buf.toString('utf8')))
    throw new UploadError('SVG logos cannot contain scripts, event handlers or external links');
  await fs.mkdir(dir, { recursive: true });
  const name = `${crypto.randomBytes(12).toString('hex')}.${kind.ext}`;
  await fs.writeFile(path.join(dir, name), buf, { mode: 0o644 });
  return `/uploads/${name}`;
}

export const UPLOAD_NAME_RE = /^[a-f0-9]{24}\.(png|jpg|webp|svg)$/;
export const UPLOAD_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
};
