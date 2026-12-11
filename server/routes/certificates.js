import { Router } from 'express';
import { User } from '../models/User.js';
import { CertificateRequest } from '../models/CertificateRequest.js';
import { getScopedStateForUser } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.patch('/:id/mentor-approve', requireAuth, requireRole('mentor'), async (req, res, next) => {
  try {
    const mentor = await User.findOne({ email: req.auth.email }).lean();
    const cert = await CertificateRequest.findOne({ id: req.params.id });
    if (!cert) return res.status(404).json({ error: 'Certificate request not found.' });
    cert.status = 'pending_admin';
    cert.mentorApprovedAt = new Date().toISOString().split('T')[0];
    await cert.save();
    res.json({ state: await getScopedStateForUser(mentor) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/admin-issue', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const admin = await User.findOne({ email: req.auth.email }).lean();
    const cert = await CertificateRequest.findOne({ id: req.params.id });
    if (!cert) return res.status(404).json({ error: 'Certificate request not found.' });
    cert.status = 'issued';
    cert.adminApprovedAt = new Date().toISOString().split('T')[0];
    await cert.save();
    res.json({ state: await getScopedStateForUser(admin) });
  } catch (err) {
    next(err);
  }
});

export default router;
