import { Router } from 'express';
import { User } from '../models/User.js';
import { Webinar } from '../models/Webinar.js';
import { getScopedStateForUser } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { persistDataUrl } from '../utils/uploads.js';

const router = Router();

router.post('/', requireAuth, requireRole('mentor', 'admin'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const { title, speaker, date, duration, link, type, fee, upiId, upiQr, seatLimit } = req.body || {};
    const storedQr = upiQr ? await persistDataUrl(upiQr, 'qr') : '';

    await Webinar.create({
      id: 'web_' + Date.now(),
      title: (title || '').trim(),
      speaker: (speaker || '').trim(),
      mentorEmail: user.email,
      date,
      duration: (duration || '60 mins').trim(),
      link: (link || '').trim(),
      type: type || 'free',
      fee: type === 'paid' ? parseInt(fee, 10) || 499 : 0,
      upiId: type === 'paid' ? (upiId || '').trim() || 'craffix@okaxis' : '',
      upiQr: storedQr,
      seatLimit: parseInt(seatLimit, 10) || 30,
      registeredUsers: [],
      registrations: [],
    });

    res.status(201).json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('mentor', 'admin'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const w = await Webinar.findOne({ id: req.params.id }).lean();
    if (w && user.role === 'mentor' && w.mentorEmail !== user.email) {
      return res.status(403).json({ error: 'You can only delete your own webinars.' });
    }
    await Webinar.deleteOne({ id: req.params.id });
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/register-free', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const w = await Webinar.findOne({ id: req.params.id });
    if (!w) return res.status(404).json({ error: 'Webinar not found.' });

    if (!w.registeredUsers) w.registeredUsers = [];
    if (!w.registrations) w.registrations = [];

    if (!w.registeredUsers.includes(user.email)) {
      if (w.registeredUsers.length >= w.seatLimit) {
        return res.status(400).json({ error: 'Seat capacity full.' });
      }
      w.registeredUsers.push(user.email);
      w.registrations.push({
        email: user.email,
        name: user.name,
        type: w.type || 'free',
        bookedAt: new Date().toISOString().split('T')[0],
        status: 'confirmed',
      });
      await w.save();
    }
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/prebook', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const w = await Webinar.findOne({ id: req.params.id });
    if (!w) return res.status(404).json({ error: 'Webinar not found.' });

    const { receiptName, receiptSize, receiptData, utr } = req.body || {};
    if (!receiptName) return res.status(400).json({ error: 'Payment screenshot is required.' });

    if (!w.registrations) w.registrations = [];
    const existing = w.registrations.find((r) => r.email === user.email);
    if (existing?.status === 'confirmed') {
      return res.status(400).json({ error: 'Already registered and approved for this webinar.' });
    }

    const storedReceiptUrl = await persistDataUrl(receiptData, 'receipt');
    const today = new Date().toISOString().split('T')[0];

    if (existing) {
      existing.status = 'pending_approval';
      existing.receiptName = receiptName;
      existing.receiptSize = receiptSize || '';
      existing.receiptData = storedReceiptUrl;
      existing.utr = (utr || '').trim() || 'UPI-VERIFIED';
      existing.bookedAt = today;
    } else {
      w.registrations.push({
        email: user.email,
        name: user.name,
        type: 'paid',
        fee: w.fee,
        bookedAt: today,
        status: 'pending_approval',
        receiptName,
        receiptSize: receiptSize || '',
        receiptData: storedReceiptUrl,
        utr: (utr || '').trim() || 'UPI-VERIFIED',
      });
    }

    await w.save();
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/registrations/approve', requireAuth, requireRole('admin', 'mentor'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const w = await Webinar.findOne({ id: req.params.id });
    const studentEmail = (req.body?.studentEmail || '').trim().toLowerCase();
    const reg = w?.registrations?.find((r) => (r.email || r.studentEmail) === studentEmail);
    if (!reg) return res.status(404).json({ error: 'Registration not found.' });

    reg.status = 'confirmed';
    reg.approvedBy = `${user.name} (${user.role})`;
    reg.approvedAt = new Date().toISOString().split('T')[0];
    if (!w.registeredUsers) w.registeredUsers = [];
    if (!w.registeredUsers.includes(studentEmail)) w.registeredUsers.push(studentEmail);

    await w.save();
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/registrations/reject', requireAuth, requireRole('admin', 'mentor'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const w = await Webinar.findOne({ id: req.params.id });
    const { studentEmail, reason } = req.body || {};
    const normalizedEmail = (studentEmail || '').trim().toLowerCase();
    const reg = w?.registrations?.find((r) => (r.email || r.studentEmail) === normalizedEmail);
    if (!reg) return res.status(404).json({ error: 'Registration not found.' });

    reg.status = 'rejected';
    reg.rejectionReason = reason || 'Unverified screenshot';
    reg.rejectedBy = `${user.name} (${user.role})`;
    reg.rejectedAt = new Date().toISOString().split('T')[0];
    w.registeredUsers = (w.registeredUsers || []).filter((e) => e !== normalizedEmail);

    await w.save();
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

export default router;
