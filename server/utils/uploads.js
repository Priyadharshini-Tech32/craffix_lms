import fs from 'fs/promises';
import path from 'path';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';
import { Upload } from '../models/Upload.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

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
  const ext = MIME_TO_EXT[mime] || '.bin';
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `${safePrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}${ext}`;
  const buffer = Buffer.from(base64Data, 'base64');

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
