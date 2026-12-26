import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { HttpError } from './http.js';

/** Folder for uploaded files. Set UPLOAD_DIR to a disk that survives restarts on the real host. */
export const uploadRoot = () =>
  process.env.UPLOAD_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/**
 * Read the files of a multipart form into memory (nothing touches the disk until they are checked).
 * JSON requests pass straight through.
 */
export function imageUpload(field, maxFiles) {
  const run = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_IMAGE_BYTES, files: maxFiles, fields: 20, fieldSize: 20 * 1024 },
  }).array(field, maxFiles);
  return (req, res, next) =>
    run(req, res, (err) => {
      if (!err) return next();
      const message =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Each picture must be 5 MB or smaller.'
          : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE'
            ? `You can attach at most ${maxFiles} picture${maxFiles > 1 ? 's' : ''}.`
            : 'The upload could not be read.';
      next(new HttpError(400, message, { [field]: message }));
    });
}

// The first bytes of a file say what it really is. The name and type sent by the browser can be faked.
export function imageType(buffer) {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  if (buffer.toString('latin1', 0, 4) === 'RIFF' && buffer.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

/** Save checked pictures under uploads/<folder> with random names. One bad file refuses the lot. */
export async function saveImages(files, folder) {
  const checked = files.map((f) => ({ buffer: f.buffer, type: imageType(f.buffer) }));
  if (checked.some((f) => !f.type)) throw new HttpError(400, 'Only JPG, PNG or WebP pictures can be uploaded.');
  const dir = path.join(uploadRoot(), folder);
  await fs.mkdir(dir, { recursive: true });
  return Promise.all(
    checked.map(async ({ buffer, type }) => {
      const name = `${crypto.randomBytes(16).toString('hex')}.${type}`;
      await fs.writeFile(path.join(dir, name), buffer);
      return name;
    })
  );
}
