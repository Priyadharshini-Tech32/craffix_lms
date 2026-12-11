import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Enrollment } from '../models/Enrollment.js';
import { CertificateRequest } from '../models/CertificateRequest.js';
import { getScopedStateForUser } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.post('/mentors', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const admin = await User.findOne({ email: req.auth.email }).lean();
    const name = (req.body?.name || '').trim();
    const email = (req.body?.email || '').trim().toLowerCase();
    const password = req.body?.password || '';
    const expertise = (req.body?.expertise || '').trim();
    const linkedin = (req.body?.linkedin || '').trim();

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (await User.findOne({ email }).lean()) {
      return res.status(400).json({ error: 'User with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await User.create({
      id: 'usr_' + Date.now(),
      name,
      email,
      passwordHash,
      role: 'mentor',
      expertise,
      linkedin,
      createdAt: new Date().toISOString().split('T')[0],
    });
    res.status(201).json({ state: await getScopedStateForUser(admin) });
  } catch (err) {
    next(err);
  }
});

router.put('/mentors/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const admin = await User.findOne({ email: req.auth.email }).lean();
    const mentor = await User.findOne({ id: req.params.id, role: 'mentor' });
    if (!mentor) return res.status(404).json({ error: 'Mentor not found.' });

    const { name, password, expertise, linkedin } = req.body || {};
    if (typeof name === 'string' && name.trim()) mentor.name = name.trim();
    if (typeof password === 'string' && password.trim()) {
      mentor.passwordHash = await bcrypt.hash(password, 10);
    }
    if (expertise !== undefined) mentor.expertise = String(expertise).trim();
    if (linkedin !== undefined) mentor.linkedin = String(linkedin).trim();

    await mentor.save();
    res.json({ state: await getScopedStateForUser(admin) });
  } catch (err) {
    next(err);
  }
});

router.delete('/mentors/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const admin = await User.findOne({ email: req.auth.email }).lean();
    await User.deleteOne({ id: req.params.id });
    res.json({ state: await getScopedStateForUser(admin) });
  } catch (err) {
    next(err);
  }
});

router.delete('/students/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const admin = await User.findOne({ email: req.auth.email }).lean();
    const student = await User.findOne({ id: req.params.id, role: 'student' }).lean();
    if (student) {
      await Promise.all([
        User.deleteOne({ id: req.params.id }),
        Enrollment.deleteMany({ studentEmail: student.email }),
        CertificateRequest.deleteMany({ studentEmail: student.email }),
      ]);
    }
    res.json({ state: await getScopedStateForUser(admin) });
  } catch (err) {
    next(err);
  }
});

export default router;
