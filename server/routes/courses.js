import { Router } from 'express';
import { User } from '../models/User.js';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { CertificateRequest } from '../models/CertificateRequest.js';
import { getScopedStateForUser, getCourseAssessmentQuestions } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { persistDataUrl } from '../utils/uploads.js';

const router = Router();

// Create course (Mentor)
router.post('/', requireAuth, requireRole('mentor', 'admin'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const title = (req.body?.title || '').trim();
    const category = (req.body?.category || '').trim();
    const description = (req.body?.description || '').trim();
    if (!title || !description) return res.status(400).json({ error: 'Title and description are required.' });

    await Course.create({
      id: 'crs_' + Date.now(),
      title,
      category,
      description,
      mentorId: user.email,
      mentorName: user.name,
      status: 'pending',
      createdAt: new Date().toISOString().split('T')[0],
      materials: [],
      assignments: [],
      discussions: [],
      assessment: {
        passMark: 50,
        questions: [],
      },
    });
    res.status(201).json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Delete course (Admin or owning Mentor)
router.delete('/:id', requireAuth, requireRole('admin', 'mentor'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id }).lean();
    if (!c) return res.status(404).json({ error: 'Course not found.' });
    if (user.role === 'mentor' && c.mentorId !== user.email) {
      return res.status(403).json({ error: 'You can only delete your own courses.' });
    }
    await Promise.all([
      Course.deleteOne({ id: req.params.id }),
      Enrollment.deleteMany({ courseId: req.params.id }),
    ]);
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Approve / reject course (Admin)
router.patch('/:id/status', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const admin = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    if (!c) return res.status(404).json({ error: 'Course not found.' });
    c.status = req.body?.status === 'approved' ? 'approved' : 'rejected';
    await c.save();
    res.json({ state: await getScopedStateForUser(admin) });
  } catch (err) {
    next(err);
  }
});

// Add material (Mentor)
router.post('/:id/materials', requireAuth, requireRole('mentor', 'admin'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    if (!c) return res.status(404).json({ error: 'Course not found.' });
    if (user.role === 'mentor' && c.mentorId !== user.email) {
      return res.status(403).json({ error: 'You can only modify your own courses.' });
    }

    const { moduleNumber, title, type, content, link, pdfLink, pdfData, pdfName, pdfSize } = req.body || {};
    let cleanLink = (link || '').trim();
    if (cleanLink.includes('watch?v=')) cleanLink = cleanLink.replace('watch?v=', 'embed/');
    const storedPdfUrl = await persistDataUrl(pdfData, 'material');

    if (!c.materials) c.materials = [];
    const modNum = parseInt(moduleNumber, 10) || c.materials.length + 1;

    c.materials.push({
      id: 'mat_' + Date.now(),
      moduleNumber: modNum,
      title: (title || '').trim(),
      type: type || 'type_content',
      content: (content || '').trim(),
      typedContent: (content || '').trim(),
      link: cleanLink,
      pdfLink: (pdfLink || '').trim(),
      pdfData: storedPdfUrl,
      pdfName: pdfName || '',
      pdfSize: pdfSize || '',
      assessment: { passMark: 50, questions: [] },
      status: 'pending',
      createdAt: new Date().toISOString().split('T')[0],
    });
    c.materials.sort((a, b) => (a.moduleNumber || 0) - (b.moduleNumber || 0));
    await c.save();
    res.status(201).json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Update material (Mentor)
router.put('/:id/materials/:mId', requireAuth, requireRole('mentor', 'admin'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    const m = c?.materials?.find((x) => x.id === req.params.mId);
    if (!m) return res.status(404).json({ error: 'Material not found.' });

    const { moduleNumber, title, type, content, link, pdfLink, pdfData, pdfName, pdfSize } = req.body || {};
    let cleanLink = (link || '').trim();
    if (cleanLink.includes('watch?v=')) cleanLink = cleanLink.replace('watch?v=', 'embed/');
    const storedPdfUrl = pdfData ? await persistDataUrl(pdfData, 'material') : '';

    m.moduleNumber = parseInt(moduleNumber, 10) || m.moduleNumber || 1;
    m.title = (title || '').trim();
    m.type = type || m.type;
    m.content = (content || '').trim();
    m.typedContent = m.content;
    m.link = cleanLink;
    m.pdfLink = (pdfLink || '').trim();
    m.pdfData = storedPdfUrl;
    m.pdfName = pdfName || '';
    m.pdfSize = pdfSize || '';
    c.materials.sort((a, b) => (a.moduleNumber || 0) - (b.moduleNumber || 0));

    await c.save();
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Delete material (Mentor)
router.delete('/:id/materials/:mId', requireAuth, requireRole('mentor', 'admin'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    if (c) {
      c.materials = (c.materials || []).filter((x) => x.id !== req.params.mId);
      await c.save();
    }
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Approve / reject material (Admin)
router.patch('/:id/materials/:mId/status', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const admin = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    if (!c) return res.status(404).json({ error: 'Course not found.' });

    if (req.body?.status === 'approved') {
      const m = (c.materials || []).find((x) => x.id === req.params.mId);
      if (m) m.status = 'approved';
    } else {
      c.materials = (c.materials || []).filter((x) => x.id !== req.params.mId);
    }
    await c.save();
    res.json({ state: await getScopedStateForUser(admin) });
  } catch (err) {
    next(err);
  }
});

// Module assessment questions CRUD
router.post('/:id/materials/:mId/assessment', requireAuth, requireRole('mentor', 'admin'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    const m = c?.materials?.find((x) => x.id === req.params.mId);
    if (!m) return res.status(404).json({ error: 'Material not found.' });

    if (!m.assessment) m.assessment = { passMark: 50, questions: [] };
    if (!Array.isArray(m.assessment.questions)) m.assessment.questions = [];
    m.assessment.passMark = parseInt(req.body?.passMark, 10) || 50;
    m.assessment.questions.push({
      q: (req.body?.q || '').trim(),
      options: req.body?.options || [],
      answer: parseInt(req.body?.answer, 10) || 0,
    });
    await c.save();
    res.status(201).json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/materials/:mId/assessment/:qIdx', requireAuth, requireRole('mentor', 'admin'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    const m = c?.materials?.find((x) => x.id === req.params.mId);
    const qIdx = parseInt(req.params.qIdx, 10);
    if (m?.assessment?.questions && !Number.isNaN(qIdx)) {
      m.assessment.questions.splice(qIdx, 1);
      await c.save();
    }
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Assignments CRUD
router.post('/:id/assignments', requireAuth, requireRole('mentor', 'admin'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    if (!c) return res.status(404).json({ error: 'Course not found.' });
    if (user.role === 'mentor' && c.mentorId !== user.email) {
      return res.status(403).json({ error: 'You can only modify your own courses.' });
    }
    if (!c.assignments) c.assignments = [];
    c.assignments.push({
      id: 'asg_' + Date.now(),
      title: (req.body?.title || '').trim(),
      instructions: (req.body?.instructions || '').trim(),
      dueDate: req.body?.dueDate || '',
      maxPoints: parseInt(req.body?.maxPoints, 10) || 100,
    });
    await c.save();
    res.status(201).json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/assignments/:aId', requireAuth, requireRole('mentor', 'admin'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    if (c) {
      c.assignments = (c.assignments || []).filter((a) => a.id !== req.params.aId);
      await c.save();
    }
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Final MCQ Questions CRUD
router.post('/:id/questions', requireAuth, requireRole('mentor', 'admin'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    if (!c) return res.status(404).json({ error: 'Course not found.' });
    if (user.role === 'mentor' && c.mentorId !== user.email) {
      return res.status(403).json({ error: 'You can only modify your own courses.' });
    }
    if (!c.assessment) c.assessment = { passMark: 50, questions: [] };
    if (!c.assessment.questions) c.assessment.questions = [];
    c.assessment.questions.push({
      q: (req.body?.q || '').trim(),
      options: req.body?.options || [],
      answer: parseInt(req.body?.answer, 10) || 0,
    });
    await c.save();
    res.status(201).json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/questions/:qIdx', requireAuth, requireRole('mentor', 'admin'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    const qIdx = parseInt(req.params.qIdx, 10);
    if (c?.assessment?.questions && !Number.isNaN(qIdx)) {
      c.assessment.questions.splice(qIdx, 1);
      await c.save();
    }
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

function formatDiscussionTimestamp() {
  return new Date().toISOString().replace('T', ' ').substring(0, 16);
}

function canModifyDiscussionEntry(entry, user) {
  return entry.authorEmail === user.email || user.role === 'mentor' || user.role === 'admin';
}

// Discussions CRUD
router.post('/:id/discussions', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    if (!c) return res.status(404).json({ error: 'Course not found.' });
    const content = (req.body?.content || '').trim();
    if (!content) return res.status(400).json({ error: 'Message content is required.' });
    if (!c.discussions) c.discussions = [];
    c.discussions.push({
      id: 'disc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      authorEmail: user.email,
      authorName: user.name,
      authorRole: user.role,
      content,
      createdAt: formatDiscussionTimestamp(),
      updatedAt: null,
      replies: [],
    });
    await c.save();
    res.status(201).json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

router.put('/:id/discussions/:dId', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    const post = c?.discussions?.find((d) => d.id === req.params.dId);
    if (!post) return res.status(404).json({ error: 'Discussion post not found.' });
    if (!canModifyDiscussionEntry(post, user)) {
      return res.status(403).json({ error: 'Permission denied.' });
    }
    const content = (req.body?.content || '').trim();
    if (!content) return res.status(400).json({ error: 'Message content is required.' });
    post.content = content;
    post.updatedAt = formatDiscussionTimestamp();
    c.markModified('discussions');
    await c.save();
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/discussions/:dId', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    const post = c?.discussions?.find((d) => d.id === req.params.dId);
    if (post && !canModifyDiscussionEntry(post, user)) {
      return res.status(403).json({ error: 'Permission denied.' });
    }
    if (c) {
      c.discussions = (c.discussions || []).filter((d) => d.id !== req.params.dId);
      await c.save();
    }
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Discussion Replies CRUD
router.post('/:id/discussions/:dId/replies', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    const post = c?.discussions?.find((d) => d.id === req.params.dId);
    if (!post) return res.status(404).json({ error: 'Discussion post not found.' });
    const content = (req.body?.content || '').trim();
    if (!content) return res.status(400).json({ error: 'Reply content is required.' });
    if (!Array.isArray(post.replies)) post.replies = [];
    post.replies.push({
      id: 'rep_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      authorEmail: user.email,
      authorName: user.name,
      authorRole: user.role,
      content,
      createdAt: formatDiscussionTimestamp(),
      updatedAt: null,
    });
    c.markModified('discussions');
    await c.save();
    res.status(201).json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

router.put('/:id/discussions/:dId/replies/:rId', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    const post = c?.discussions?.find((d) => d.id === req.params.dId);
    const reply = post?.replies?.find((r) => r.id === req.params.rId);
    if (!reply) return res.status(404).json({ error: 'Discussion reply not found.' });
    if (!canModifyDiscussionEntry(reply, user)) {
      return res.status(403).json({ error: 'Permission denied.' });
    }
    const content = (req.body?.content || '').trim();
    if (!content) return res.status(400).json({ error: 'Reply content is required.' });
    reply.content = content;
    reply.updatedAt = formatDiscussionTimestamp();
    c.markModified('discussions');
    await c.save();
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/discussions/:dId/replies/:rId', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const c = await Course.findOne({ id: req.params.id });
    const post = c?.discussions?.find((d) => d.id === req.params.dId);
    const reply = post?.replies?.find((r) => r.id === req.params.rId);
    if (!reply) return res.status(404).json({ error: 'Discussion reply not found.' });
    if (!canModifyDiscussionEntry(reply, user)) {
      return res.status(403).json({ error: 'Permission denied.' });
    }
    post.replies = (post.replies || []).filter((r) => r.id !== req.params.rId);
    c.markModified('discussions');
    await c.save();
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Enroll student
router.post('/:id/enroll', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const existing = await Enrollment.findOne({ studentEmail: user.email, courseId: req.params.id }).lean();
    if (!existing) {
      await Enrollment.create({
        id: 'en_' + Date.now(),
        studentEmail: user.email,
        courseId: req.params.id,
        enrolledAt: new Date().toISOString().split('T')[0],
        completedMaterialIds: [],
        moduleScores: {},
        assignmentSubmissions: [],
        finalScore: null,
        finalPassed: false,
      });
    }
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Mark module completed (when module has no assessment)
router.post('/:id/materials/:mId/complete', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    await Enrollment.findOneAndUpdate(
      { studentEmail: user.email, courseId: req.params.id },
      { $addToSet: { completedMaterialIds: req.params.mId } }
    );
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Submit module assessment quiz
router.post('/:id/materials/:mId/submit-quiz', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const [c, en] = await Promise.all([
      Course.findOne({ id: req.params.id }).lean(),
      Enrollment.findOne({ studentEmail: user.email, courseId: req.params.id }),
    ]);
    const m = c?.materials?.find((x) => x.id === req.params.mId);
    if (!m || !en || !m.assessment?.questions?.length) {
      return res.status(400).json({ error: 'Module assessment not found.' });
    }

    const answers = req.body?.answers || {};
    let correct = 0;
    m.assessment.questions.forEach((q, idx) => {
      if (parseInt(answers[idx], 10) === q.answer) correct++;
    });

    const scorePct = Math.round((correct / m.assessment.questions.length) * 100);
    const passMark = m.assessment.passMark || 50;
    const passed = scorePct >= passMark;

    if (!en.moduleScores || typeof en.moduleScores !== 'object') en.moduleScores = {};
    en.moduleScores[m.id] = scorePct;
    en.markModified('moduleScores');

    if (passed) {
      if (!en.completedMaterialIds) en.completedMaterialIds = [];
      if (!en.completedMaterialIds.includes(m.id)) en.completedMaterialIds.push(m.id);
    }

    await en.save();
    res.json({ scorePct, passMark, passed, state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Retake module assessment
router.post('/:id/materials/:mId/retake-quiz', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const en = await Enrollment.findOne({ studentEmail: user.email, courseId: req.params.id });
    if (en) {
      if (en.completedMaterialIds) {
        en.completedMaterialIds = en.completedMaterialIds.filter((id) => id !== req.params.mId);
      }
      if (en.moduleScores && typeof en.moduleScores === 'object') {
        delete en.moduleScores[req.params.mId];
        en.markModified('moduleScores');
      }
      await en.save();
    }
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Student submit assignment
router.post('/:id/assignments/:aId/submit', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const en = await Enrollment.findOne({ studentEmail: user.email, courseId: req.params.id });
    if (!en) return res.status(404).json({ error: 'Enrollment not found.' });

    if (!en.assignmentSubmissions) en.assignmentSubmissions = [];
    let sub = en.assignmentSubmissions.find((s) => s.assignmentId === req.params.aId);
    if (!sub) {
      en.assignmentSubmissions.push({
        assignmentId: req.params.aId,
        submissionLink: (req.body?.submissionLink || '').trim(),
        notes: (req.body?.notes || '').trim(),
        status: 'submitted',
        submittedAt: new Date().toISOString().split('T')[0],
      });
    } else {
      sub.submissionLink = (req.body?.submissionLink || '').trim();
      sub.notes = (req.body?.notes || '').trim();
      sub.status = 'submitted';
      sub.submittedAt = new Date().toISOString().split('T')[0];
    }

    await en.save();
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Mentor grade assignment
router.post('/:id/assignments/:aId/grade', requireAuth, requireRole('mentor', 'admin'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const { studentEmail, grade, feedback } = req.body || {};
    const en = await Enrollment.findOne({
      studentEmail: (studentEmail || '').trim().toLowerCase(),
      courseId: req.params.id,
    });
    const sub = en?.assignmentSubmissions?.find((s) => s.assignmentId === req.params.aId);
    if (!sub) return res.status(404).json({ error: 'Submission not found.' });

    sub.grade = parseInt(grade, 10);
    sub.feedback = (feedback || '').trim();
    sub.status = 'graded';
    sub.gradedAt = new Date().toISOString().split('T')[0];
    sub.gradedBy = user.name;

    await en.save();
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

// Student submit final assessment
router.post('/:id/final-assessment', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    const [c, en] = await Promise.all([
      Course.findOne({ id: req.params.id }).lean(),
      Enrollment.findOne({ studentEmail: user.email, courseId: req.params.id }),
    ]);
    if (!c || !en) return res.status(404).json({ error: 'Course or enrollment not found.' });

    const approvedMats = (c.materials || []).filter((m) => m.status === 'approved');
    const completed = en.completedMaterialIds || [];
    const allDone = approvedMats.length > 0 && approvedMats.every((m) => completed.includes(m.id));
    if (!allDone) {
      return res.status(400).json({ error: 'Complete all course modules before taking the final assessment.' });
    }

    const questions = getCourseAssessmentQuestions(c);
    if (!questions.length) {
      return res.status(400).json({ error: 'No final assessment questions have been added for this course yet.' });
    }
    const answers = req.body?.answers || {};
    let correct = 0;
    questions.forEach((q, idx) => {
      if (parseInt(answers[idx], 10) === q.answer) correct++;
    });

    const scorePct = Math.round((correct / questions.length) * 100);
    const passed = scorePct >= 50;
    en.finalScore = scorePct;
    en.finalPassed = passed;
    await en.save();

    if (passed) {
      const today = new Date().toISOString().split('T')[0];
      const cert = await CertificateRequest.findOne({ studentEmail: user.email, courseId: c.id });
      if (!cert) {
        await CertificateRequest.create({
          id: 'cert_req_' + Date.now(),
          studentEmail: user.email,
          studentName: user.name,
          courseId: c.id,
          courseTitle: c.title,
          score: scorePct,
          passMark: 50,
          status: 'pending_mentor',
          requestedAt: today,
          issuedAt: '',
          mentorApprovedAt: '',
          adminApprovedAt: '',
          certId: 'CRX-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000),
        });
      } else if (cert.status === 'issued') {
        cert.score = Math.max(cert.score || 0, scorePct);
        await cert.save();
      } else {
        cert.score = scorePct;
        cert.requestedAt = today;
        await cert.save();
      }
    }

    res.json({ scorePct, passed, state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

export default router;
