import fs from 'fs/promises';
import path from 'path';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';
import { Upload } from '../models/Upload.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

const MIME_TO_EXT = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};

export const EXT_TO_MIME = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

/**
 * Persists a base64 data URL into MongoDB (and local disk fallback if disconnected)
 * so uploads survive ephemeral cloud hosts like Render Free Tier.
 */
export async function persistDataUrl(dataOrUrl, prefix = 'file') {
  if (!dataOrUrl || typeof dataOrUrl !== 'string') return '';
  if (!dataOrUrl.startsWith('data:')) return dataOrUrl;

  const match = /^data:([^;]+);base64,(.+)$/.exec(dataOrUrl);
  if (!match) return '';

  const mime = match[1].toLowerCase();
  const base64Data = match[2];
  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length > MAX_UPLOAD_BYTES) {
    const err = new Error('Uploaded file exceeds the 15MB storage limit.');
    err.status = 400;
    throw err;
  }

  const ext = MIME_TO_EXT[mime] || '.bin';
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `${safePrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}${ext}`;

  if (mongoose.connection.readyState === 1) {
    await Upload.create({
      filename: fileName,
      contentType: mime,
      data: buffer,
    });
  } else {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOADS_DIR, fileName), buffer);
  }

  return `/api/uploads/${fileName}`;
}
