import 'dotenv/config';
import express from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

import { initDb, getScopedStateForUser } from './db.js';
import { User } from './models/User.js';
import { Upload } from './models/Upload.js';
import { requireAuth } from './middleware/auth.js';
import { UPLOADS_DIR, EXT_TO_MIME } from './utils/uploads.js';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import courseRoutes from './routes/courses.js';
import webinarRoutes from './routes/webinars.js';
import internshipRoutes from './routes/internships.js';
import certificateRoutes from './routes/certificates.js';
import notificationRoutes from './routes/notifications.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.join(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const argPort = process.argv.find((a) => a.startsWith('--api-port='));
const PORT = parseInt(argPort ? argPort.split('=')[1] : process.env.PORT || '5000', 10);

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(compression());
app.use(cookieParser());
app.use(express.json({ limit: '35mb' }));

// Block direct probes to dotfiles or internal source/config paths
const BLOCKED_PREFIXES = ['/server', '/data', '/shared', '/src', '/node_modules'];
const BLOCKED_EXACT = new Set(['/package.json', '/package-lock.json', '/render.yaml', '/vite.config.js', '/README.md']);
app.use((req, res, next) => {
  const reqPath = req.path || '';
  if (
    reqPath.split('/').some((seg) => seg.startsWith('.') && seg.length > 1) ||
    BLOCKED_PREFIXES.some((prefix) => reqPath === prefix || reqPath.startsWith(prefix + '/')) ||
    BLOCKED_EXACT.has(reqPath)
  ) {
    return res.status(404).end();
  }
  next();
});

// Serve persisted user uploads to authenticated sessions only
app.get('/api/uploads/:filename', requireAuth, async (req, res, next) => {
  try {
    const safeFile = path.basename(req.params.filename || '');
    if (!safeFile) return res.status(404).json({ error: 'File not found.' });

    const isDownload = req.query?.download === '1';
    const rawName = String(req.query?.name || safeFile).replace(/["\r\n]/g, '_');
    const disposition = `${isDownload ? 'attachment' : 'inline'}; filename="${path.basename(rawName)}"`;

    const fileDoc = await Upload.findOne({ filename: safeFile }).lean();
    if (fileDoc?.data) {
      const buf = Buffer.isBuffer(fileDoc.data) ? fileDoc.data : Buffer.from(fileDoc.data.buffer || fileDoc.data);
      res.setHeader('Content-Type', fileDoc.contentType || 'application/octet-stream');
      res.setHeader('Content-Disposition', disposition);
      res.setHeader('Cache-Control', 'private, max-age=604800');
      return res.send(buf);
    }

    const diskPath = path.join(UPLOADS_DIR, safeFile);
    if (fs.existsSync(diskPath)) {
      const ext = path.extname(safeFile).toLowerCase();
      res.setHeader('Content-Type', EXT_TO_MIME[ext] || 'application/octet-stream');
      res.setHeader('Content-Disposition', disposition);
      res.setHeader('Cache-Control', 'private, max-age=604800');
      return res.sendFile(diskPath);
    }

    return res.status(404).json({ error: 'Uploaded file not found.' });
  } catch (err) {
    next(err);
  }
});

// Health check (minimal response without internal stack details)
app.get('/api/health', (_req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.json({ ok: false, database: 'disconnected' });
  }
  res.json({ ok: true, database: 'connected' });
});

// Synchronized LMS state endpoint
app.get('/api/state', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    if (!user) return res.status(401).json({ error: 'User not found' });
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api', userRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/webinars', webinarRoutes);
app.use('/api/internships', internshipRoutes);
app.use('/api/certificates', certificateRoutes);
app.use('/api/notifications', notificationRoutes);

// Production React static build serving
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { maxAge: '1d' }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

// Error handler
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) {
    console.error('[API Error]', err);
  }
  const message =
    status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal Server Error'
      : err.message || 'Internal Server Error';
  res.status(status).json({ error: message });
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});

// Initialize MongoDB after the HTTP listener starts. Retrying keeps transient
// Render/Atlas connection failures from terminating the entire process.
let databaseReady = false;
let databaseRetryTimer = null;

async function startDatabase() {
  if (databaseReady) return;

  try {
    await initDb();
    databaseReady = true;
    if (databaseRetryTimer) {
      clearInterval(databaseRetryTimer);
      databaseRetryTimer = null;
    }
    console.log('Database initialization complete.');
  } catch (err) {
    console.error('Database initialization failed:', err.message);
  }
}

startDatabase();
databaseRetryTimer = setInterval(startDatabase, 30000);
