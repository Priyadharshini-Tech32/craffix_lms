import { Router } from 'express';
import { User } from '../models/User.js';
import { Internship } from '../models/Internship.js';
import { getScopedStateForUser } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { persistDataUrl } from '../utils/uploads.js';
import { isDeadlineExpired } from '../../shared/lms.js';

const router = Router();

router.post('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const admin = await User.findOne({ email: req.auth.email }).lean();
    const { title, company, vacancies, mode, location, stipendType, stipendAmount, deadline, requirements, description } =
      req.body || {};

    const finalStipendType = stipendType || 'Stipend';
    const finalStipendAmount =
      finalStipendType === 'Stipend'
        ? (stipendAmount || '').trim() || '₹15,000 / month'
        : 'Unpaid / Experience & Certificate';

    await Internship.create({
      id: 'int_' + Date.now(),
      title: (title || '').trim(),
      company: (company || '').trim(),
      vacancies: parseInt(vacancies, 10) || 1,
      mode: mode || 'Remote',
      location: (location || 'Remote').trim(),
      stipendType: finalStipendType,
      stipendAmount: finalStipendAmount,
      type: finalStipendType === 'Stipend' ? `Stipend: ${finalStipendAmount}` : 'Non-Stipend (Unpaid)',
      deadline: deadline || '',
      requirements: (requirements || '').trim(),
      description: (description || '').trim(),
      applicants: [],
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ state: await getScopedStateForUser(admin) });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const admin = await User.findOne({ email: req.auth.email }).lean();
    const i = await Internship.findOne({ id: req.params.id });
    if (!i) return res.status(404).json({ error: 'Internship not found.' });

    const { title, company, vacancies, mode, location, stipendType, stipendAmount, deadline, requirements, description } =
      req.body || {};
    const finalStipendType = stipendType || 'Stipend';
    const finalStipendAmount =
      finalStipendType === 'Stipend'
        ? (stipendAmount || '').trim() || '₹15,000 / month'
        : 'Unpaid / Experience & Certificate';

    i.title = (title || '').trim();
    i.company = (company || '').trim();
    i.vacancies = parseInt(vacancies, 10) || 1;
    i.mode = mode || 'Remote';
    i.location = (location || 'Remote').trim();
    i.stipendType = finalStipendType;
    i.stipendAmount = finalStipendAmount;
    i.type = finalStipendType === 'Stipend' ? `Stipend: ${finalStipendAmount}` : 'Non-Stipend (Unpaid)';
    i.deadline = deadline || '';
    i.requirements = (requirements || '').trim();
    i.description = (description || '').trim();

    await i.save();
    res.json({ state: await getScopedStateForUser(admin) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const admin = await User.findOne({ email: req.auth.email }).lean();
    await Internship.deleteOne({ id: req.params.id });
    res.json({ state: await getScopedStateForUser(admin) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/apply', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email });
    const i = await Internship.findOne({ id: req.params.id });
    if (!i) return res.status(404).json({ error: 'Internship not found.' });
    if (isDeadlineExpired(i.deadline)) {
      return res.status(400).json({ error: 'This internship opening has expired and applications are closed.' });
    }
    if (!i.applicants) i.applicants = [];
    if (i.applicants.some((a) => a.email === user.email)) {
      return res.status(400).json({ error: 'You have already submitted an application for this position.' });
    }

    const { name, phone, college, degree, linkedin, hackerrank, leetcode, coverNote, resumeName, resumeSize, resumeData } =
      req.body || {};

    let userUpdated = false;
    if (linkedin && !user.linkedin) {
      user.linkedin = linkedin.trim();
      userUpdated = true;
    }
    if (hackerrank && !user.hackerrank) {
      user.hackerrank = hackerrank.trim();
      userUpdated = true;
    }
    if (leetcode && !user.leetcode) {
      user.leetcode = leetcode.trim();
      userUpdated = true;
    }
    if (coverNote && !user.bio) {
      user.bio = coverNote.trim();
      userUpdated = true;
    }
    if (userUpdated) {
      await user.save();
    }

    const storedResumeUrl = resumeData ? await persistDataUrl(resumeData, 'resume') : '';
    const fullName = (name || user.name).trim();

    i.applicants.push({
      name: fullName,
      email: user.email,
      phone: (phone || '').trim(),
      college: (college || '').trim(),
      degree: (degree || '').trim(),
      linkedin: (linkedin || '').trim(),
      hackerrank: (hackerrank || '').trim(),
      leetcode: (leetcode || '').trim(),
      portfolio: (linkedin || '').trim(),
      coverNote: (coverNote || '').trim(),
      resumeName: resumeName || `${fullName.replace(/\s+/g, '_')}_Resume.pdf`,
      resumeSize: resumeSize || '150 KB',
      resumeData: storedResumeUrl,
      status: 'Under Review',
      appliedAt: new Date().toISOString().split('T')[0],
    });

    await i.save();
    res.status(201).json({ state: await getScopedStateForUser(user.toObject()) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/applicants/status', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const admin = await User.findOne({ email: req.auth.email }).lean();
    const i = await Internship.findOne({ id: req.params.id });
    const { studentEmail, status, rejectionReason, interviewDate, interviewTime, interviewLink, interviewNotes } =
      req.body || {};
    const normalizedEmail = (studentEmail || '').trim().toLowerCase();
    const a = i?.applicants?.find((x) => x.email === normalizedEmail);
    if (!a) return res.status(404).json({ error: 'Applicant not found.' });

    a.status = status;
    if (status === 'Rejected') {
      a.rejectionReason =
        (rejectionReason || '').trim() || 'Skillset mismatch for current project vacancy requirements.';
      a.rejectedAt = new Date().toISOString().split('T')[0];
    } else if (status === 'Interview Scheduled') {
      a.interviewDate = interviewDate || '';
      a.interviewTime = interviewTime || '';
      a.interviewLink = (interviewLink || '').trim();
      a.interviewNotes =
        (interviewNotes || '').trim() || 'Technical discussion round scheduled with the engineering panel.';
      a.interviewScheduledAt = new Date().toISOString().split('T')[0];
    }

    await i.save();
    res.json({ state: await getScopedStateForUser(admin) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/applicants', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const admin = await User.findOne({ email: req.auth.email }).lean();
    const i = await Internship.findOne({ id: req.params.id });
    const studentEmail = (req.body?.studentEmail || req.query?.studentEmail || '').trim().toLowerCase();
    if (i && studentEmail) {
      i.applicants = (i.applicants || []).filter((a) => a.email !== studentEmail);
      await i.save();
    }
    res.json({ state: await getScopedStateForUser(admin) });
  } catch (err) {
    next(err);
  }
});

export default router;
