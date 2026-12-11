import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import {
  sanitizeUser,
  getScopedStateForUser,
  mergeLegacyDb,
  exportFullBackup,
} from '../db.js';
import { signToken, setAuthCookie, clearAuthCookie, requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.post('/login', async (req, res, next) => {
  try {
    const email = (req.body?.email || '').trim().toLowerCase();
    const password = req.body?.password || '';
    const user = await User.findOne({ email }).lean();

    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password. Note: Faculty Mentor accounts are provisioned by Institution Admin.',
      });
    }

    const valid = user.passwordHash
      ? await bcrypt.compare(password, user.passwordHash)
      : user.password === password;

    if (!valid) {
      return res.status(401).json({
        error: 'Invalid email or password. Note: Faculty Mentor accounts are provisioned by Institution Admin.',
      });
    }

    const token = signToken(user);
    setAuthCookie(res, token, req);
    res.json({
      user: sanitizeUser(user),
      state: await getScopedStateForUser(user),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const name = (req.body?.name || '').trim();
    const email = (req.body?.email || '').trim().toLowerCase();
    const password = req.body?.password || '';

    if (!name) return res.status(400).json({ error: 'Please enter your full name.' });
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

    if (await User.findOne({ email }).lean()) {
      return res.status(400).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await User.create({
      id: 'usr_' + Date.now(),
      name,
      email,
      passwordHash,
      role: 'student',
      createdAt: new Date().toISOString().split('T')[0],
    });
    const newUser = created.toObject();

    const token = signToken(newUser);
    setAuthCookie(res, token, req);
    res.status(201).json({
      user: sanitizeUser(newUser),
      state: await getScopedStateForUser(newUser),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res, req);
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    if (!user) {
      clearAuthCookie(res, req);
      return res.status(401).json({ error: 'Session no longer valid' });
    }
    res.json({
      user: sanitizeUser(user),
      state: await getScopedStateForUser(user),
    });
  } catch (err) {
    next(err);
  }
});

router.put('/profile', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { name, expertise, linkedin, bio, hackerrank, leetcode, currentPassword, newPassword } = req.body || {};

    if (newPassword || currentPassword) {
      const matches = user.passwordHash
        ? await bcrypt.compare(currentPassword || '', user.passwordHash)
        : false;
      if (!matches) {
        return res.status(400).json({ error: 'Current password does not match.' });
      }
      if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
      }
      user.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    if (typeof name === 'string' && name.trim()) user.name = name.trim();
    if (user.role === 'mentor') {
      if (expertise !== undefined) user.expertise = String(expertise).trim();
      if (linkedin !== undefined) user.linkedin = String(linkedin).trim();
    }
    if (user.role === 'student') {
      if (bio !== undefined) user.bio = String(bio).trim();
      if (linkedin !== undefined) user.linkedin = String(linkedin).trim();
      if (hackerrank !== undefined) user.hackerrank = String(hackerrank).trim();
      if (leetcode !== undefined) user.leetcode = String(leetcode).trim();
    }

    await user.save();
    const plainUser = user.toObject();
    res.json({
      user: sanitizeUser(plainUser),
      state: await getScopedStateForUser(plainUser),
    });
  } catch (err) {
    next(err);
  }
});

// Admin-only non-destructive import from prior snapshot
router.post('/restore-legacy', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const legacyDb = req.body?.legacyDb;
    const readNotifications = req.body?.readNotifications || {};
    if (!legacyDb || typeof legacyDb !== 'object') {
      return res.json({ ok: true, restoredCount: 0, added: {} });
    }
    const result = await mergeLegacyDb(legacyDb, readNotifications);
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

// Admin: download full MongoDB backup JSON
router.get('/backup', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const backupData = await exportFullBackup();
    res.setHeader('Content-Disposition', `attachment; filename="craffix_lms_backup_${new Date().toISOString().slice(0, 10)}.json"`);
    res.setHeader('Content-Type', 'application/json');
    res.send(JSON.stringify(backupData, null, 2));
  } catch (err) {
    next(err);
  }
});

// Admin: non-destructive restore from a JSON backup file
router.post('/restore-backup', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const backup = req.body?.backup;
    if (!backup || typeof backup !== 'object') {
      return res.status(400).json({ error: 'Invalid backup JSON payload.' });
    }
    const result = await mergeLegacyDb(backup, backup.readNotifications || {});
    const adminUser = await User.findOne({ email: req.auth.email }).lean();
    res.json({
      ok: true,
      ...result,
      state: adminUser ? await getScopedStateForUser(adminUser) : undefined,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
