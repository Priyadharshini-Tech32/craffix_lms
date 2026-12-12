import { Router } from 'express';
import { User } from '../models/User.js';
import { Course } from '../models/Course.js';
import { CertificateRequest } from '../models/CertificateRequest.js';
import { getScopedStateForUser } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.patch('/:id/mentor-approve', requireAuth, requireRole('mentor'), async (req, res, next) => {
  try {
    const mentor = await User.findOne({ email: req.auth.email }).lean();
    const cert = await CertificateRequest.findOne({ id: req.params.id });
    if (!cert) return res.status(404).json({ error: 'Certificate request not found.' });

    const course = await Course.findOne({ id: cert.courseId }).lean();
    if (course && course.mentorId !== mentor.email) {
      return res.status(403).json({ error: 'You can only approve certificates for your own courses.' });
    }
    if (cert.status !== 'pending_mentor') {
      return res.status(400).json({ error: 'Certificate is not awaiting mentor approval.' });
    }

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

    const today = new Date().toISOString().split('T')[0];
    cert.status = 'issued';
    cert.adminApprovedAt = today;
    cert.issuedAt = today;
    if (!cert.certId) {
      cert.certId = 'CRX-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    }
    await cert.save();
    res.json({ state: await getScopedStateForUser(admin) });
  } catch (err) {
    next(err);
  }
});

export default router;
