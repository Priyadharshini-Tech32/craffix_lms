import fs from 'fs/promises';
import path from 'path';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import { connectMongo } from './config/db.js';
import { User } from './models/User.js';
import { Course } from './models/Course.js';
import { Enrollment } from './models/Enrollment.js';
import { CertificateRequest } from './models/CertificateRequest.js';
import { Webinar } from './models/Webinar.js';
import { Internship } from './models/Internship.js';
import { NotificationRead } from './models/NotificationRead.js';
import { Upload } from './models/Upload.js';
import { persistDataUrl, UPLOADS_DIR, EXT_TO_MIME } from './utils/uploads.js';
import { getCourseAssessmentQuestions } from '../shared/lms.js';

export { getCourseAssessmentQuestions };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function cleanDoc(doc) {
  if (!doc) return doc;
  const { _id, __v, ...rest } = doc;
  if (!rest.id && _id) rest.id = String(_id);
  return rest;
}

function cleanList(docs) {
  return (docs || []).map(cleanDoc);
}

export function sanitizeUser(user) {
  if (!user) return null;
  const plain = typeof user.toObject === 'function' ? user.toObject() : user;
  const { _id, __v, passwordHash, password, ...safe } = plain;
  if (!safe.id && _id) safe.id = String(_id);
  return safe;
}

/**
 * Seeds MongoDB from data/db.json on first run (if the users collection is empty),
 * or creates the default administrator account if no legacy JSON exists.
 */
export async function ensureSeeded() {
  const userCount = await User.countDocuments();
  if (userCount > 0) return { seeded: false, reason: 'already_populated' };

  try {
    const raw = await fs.readFile(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.users) && parsed.users.length > 0) {
      const result = await mergeLegacyDb(parsed, parsed.readNotifications || {});
      console.log(`Seeded MongoDB from data/db.json (${result.restoredCount} records imported).`);
      return { seeded: true, source: 'db.json', ...result };
    }
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.warn('Could not read data/db.json for initial seed, creating default admin:', err.message);
    }
  }

  const adminPasswordHash = await bcrypt.hash('craffixlms01', 10);
  await User.create({
    id: 'usr_admin',
    name: 'Administrator',
    email: 'craffixlms@gmail.com',
    passwordHash: adminPasswordHash,
    role: 'admin',
    expertise: 'Platform Administration',
    createdAt: new Date().toISOString().split('T')[0],
  });
  console.log('Seeded MongoDB with default admin account (craffixlms@gmail.com).');
  return { seeded: true, source: 'default_admin', restoredCount: 1 };
}

/**
 * Ensures any seed/static upload files in server/uploads are synced into MongoDB's
 * uploads collection so they are available across restarts and ephemeral deployments.
 */
export async function syncLocalUploadsToMongo() {
  try {
    const files = await fs.readdir(UPLOADS_DIR);
    for (const fileName of files) {
      if (fileName.startsWith('.')) continue;
      const fullPath = path.join(UPLOADS_DIR, fileName);
      const stat = await fs.stat(fullPath);
      if (!stat.isFile()) continue;

      const exists = await Upload.exists({ filename: fileName });
      if (!exists) {
        const ext = path.extname(fileName).toLowerCase();
        const contentType = EXT_TO_MIME[ext] || 'application/octet-stream';
        const data = await fs.readFile(fullPath);
        await Upload.create({ filename: fileName, contentType, data });
      }
    }
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.warn('Could not sync local uploads to MongoDB:', err.message);
    }
  }
}

/**
 * Initializes the MongoDB connection and ensures initial seed data exists.
 */
export async function initDb() {
  await connectMongo();
  await ensureSeeded();
  await syncLocalUploadsToMongo();
}

/**
 * Non-destructively restores records from an older localStorage/JSON snapshot
 * into MongoDB without deleting or overwriting existing records.
 */
export async function mergeLegacyDb(legacy, extraReadNotifications = {}) {
  if (!legacy || typeof legacy !== 'object') {
    return { restoredCount: 0, added: {} };
  }

  const added = {
    users: 0,
    courses: 0,
    enrollments: 0,
    certificateRequests: 0,
    webinars: 0,
    internships: 0,
  };

  for (const u of legacy.users || []) {
    const email = (u?.email || '').trim().toLowerCase();
    if (!email) continue;
    const existing = await User.findOne({ email }).lean();
    if (!existing) {
      const passwordHash = u.passwordHash
        ? u.passwordHash
        : await bcrypt.hash(String(u.password || 'craffixlms01'), 10);
      const { password, _id, __v, ...rest } = u;
      await User.create({
        ...rest,
        id: rest.id || 'usr_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        email,
        passwordHash,
      });
      added.users += 1;
    }
  }

  for (const c of legacy.courses || []) {
    if (!c?.id && !c?.title) continue;
    const clonedMaterials = [];
    for (const m of c.materials || []) {
      const pdfData = m.pdfData ? await persistDataUrl(m.pdfData, 'material_pdf') : '';
      clonedMaterials.push({ ...m, pdfData });
    }
    const existingCourse = await Course.findOne({
      $or: [
        ...(c.id ? [{ id: c.id }] : []),
        ...(c.title && c.mentorId ? [{ title: c.title, mentorId: c.mentorId }] : []),
      ],
    });
    if (!existingCourse) {
      const { _id, __v, ...rest } = c;
      await Course.create({
        ...rest,
        id: rest.id || 'crs_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        materials: clonedMaterials,
        assignments: c.assignments || [],
        discussions: c.discussions || [],
      });
      added.courses += 1;
    } else {
      let modified = false;
      for (const m of clonedMaterials) {
        if (!(existingCourse.materials || []).some((em) => em.id === m.id)) {
          existingCourse.materials.push(m);
          added.courses += 1;
          modified = true;
        }
      }
      for (const a of c.assignments || []) {
        if (!(existingCourse.assignments || []).some((ea) => ea.id === a.id)) {
          existingCourse.assignments.push(a);
          modified = true;
        }
      }
      for (const d of c.discussions || []) {
        if (!(existingCourse.discussions || []).some((ed) => ed.id === d.id)) {
          existingCourse.discussions.push(d);
          modified = true;
        }
      }
      if (modified) {
        await existingCourse.save();
      }
    }
  }

  for (const e of legacy.enrollments || []) {
    if (!e?.studentEmail || !e?.courseId) continue;
    const email = e.studentEmail.trim().toLowerCase();
    const existing = await Enrollment.findOne({
      $or: [...(e.id ? [{ id: e.id }] : []), { studentEmail: email, courseId: e.courseId }],
    }).lean();
    if (!existing) {
      const { _id, __v, ...rest } = e;
      await Enrollment.create({
        ...rest,
        id: rest.id || 'en_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        studentEmail: email,
      });
      added.enrollments += 1;
    }
  }

  for (const r of legacy.certificateRequests || []) {
    if (!r?.studentEmail || !r?.courseId) continue;
    const email = r.studentEmail.trim().toLowerCase();
    const existing = await CertificateRequest.findOne({
      $or: [...(r.id ? [{ id: r.id }] : []), { studentEmail: email, courseId: r.courseId }],
    }).lean();
    if (!existing) {
      const { _id, __v, ...rest } = r;
      await CertificateRequest.create({
        ...rest,
        id: rest.id || 'cert_req_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        studentEmail: email,
      });
      added.certificateRequests += 1;
    }
  }

  for (const w of legacy.webinars || []) {
    if (!w?.id && !w?.title) continue;
    const existing = w.id ? await Webinar.findOne({ id: w.id }).lean() : null;
    if (!existing) {
      const upiQr = w.upiQr ? await persistDataUrl(w.upiQr, 'webinar_qr') : '';
      const regs = [];
      for (const reg of w.registrations || []) {
        const paymentScreenshot = reg.paymentScreenshot
          ? await persistDataUrl(reg.paymentScreenshot, 'webinar_receipt')
          : '';
        regs.push({ ...reg, paymentScreenshot });
      }
      const { _id, __v, ...rest } = w;
      await Webinar.create({
        ...rest,
        id: rest.id || 'web_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        upiQr,
        registrations: regs,
      });
      added.webinars += 1;
    }
  }

  for (const i of legacy.internships || []) {
    if (!i?.id && !i?.title) continue;
    const existing = i.id ? await Internship.findOne({ id: i.id }).lean() : null;
    if (!existing) {
      const apps = [];
      for (const app of i.applicants || []) {
        const resumeData = app.resumeData ? await persistDataUrl(app.resumeData, 'resume') : '';
        apps.push({ ...app, resumeData });
      }
      const { _id, __v, ...rest } = i;
      await Internship.create({
        ...rest,
        id: rest.id || 'int_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        applicants: apps,
      });
      added.internships += 1;
    }
  }

  const allReadSources = [legacy.readNotifications || {}, extraReadNotifications || {}];
  for (const src of allReadSources) {
    for (const [rawEmail, ids] of Object.entries(src)) {
      if (!Array.isArray(ids) || !ids.length) continue;
      const email = rawEmail.trim().toLowerCase();
      await NotificationRead.findOneAndUpdate(
        { email },
        { $addToSet: { readIds: { $each: ids } } },
        { upsert: true }
      );
    }
  }

  const restoredCount = Object.values(added).reduce((sum, n) => sum + n, 0);
  return { restoredCount, added };
}

export function buildNotificationsForUser(data, user, readIds = []) {
  if (!user) return [];
  const notifs = [];

  if (user.role === 'admin') {
    (data.courses || []).forEach((c) => {
      if (c.status === 'pending') {
        notifs.push({
          id: `notif_c_${c.id}`,
          type: 'course',
          badge: 'Course Review',
          badgeClass: 'badge-amber',
          title: `Course Approval Needed: ${c.title}`,
          desc: `Submitted by ${c.mentorName || 'Faculty Mentor'}. Review curriculum, modules, and assessment structure to approve publication.`,
          date: c.createdAt || 'Recent',
          actionText: 'Review in Approvals',
          actionTab: 'Approvals',
        });
      }
      (c.materials || []).forEach((m) => {
        if (m.status === 'pending') {
          notifs.push({
            id: `notif_m_${c.id}_${m.id}`,
            type: 'module',
            badge: 'Module Review',
            badgeClass: 'badge-amber',
            title: `Module Verification: ${m.title}`,
            desc: `New lecture material submitted for course "${c.title}". Verification required prior to student access.`,
            date: m.createdAt || 'Recent',
            actionText: 'Review in Approvals',
            actionTab: 'Approvals',
          });
        }
      });
    });

    (data.certificateRequests || []).forEach((r) => {
      if (r.status === 'pending_admin') {
        const student = (data.users || []).find((u) => u.email === r.studentEmail) || { name: r.studentEmail };
        const course = (data.courses || []).find((c) => c.id === r.courseId) || { title: 'Course' };
        notifs.push({
          id: `notif_cert_${r.id}`,
          type: 'certificate',
          badge: 'Certificate Sign-Off',
          badgeClass: 'badge-blue',
          title: `Certificate Authorization: ${student.name}`,
          desc: `Completed "${course.title}" with final assessment score ${r.score ?? r.quizScore ?? 0}%. Mentor has endorsed; institutional sign-off required.`,
          date: r.requestedAt || 'Recent',
          actionText: 'Sign Off in Approvals',
          actionTab: 'Approvals',
        });
      }
    });

    (data.webinars || []).forEach((w) => {
      (w.registrations || []).forEach((reg) => {
        if (reg.type === 'paid' && reg.status === 'pending_approval') {
          notifs.push({
            id: `notif_web_${w.id}_${reg.email || reg.studentEmail}`,
            type: 'webinar_payment',
            badge: 'Payment Verification',
            badgeClass: 'badge-purple',
            title: `Webinar Booking: ₹${w.fee || 0} via UPI`,
            desc: `${reg.name || reg.studentName} (${reg.email || reg.studentEmail}) submitted payment with Ref/UTR: ${reg.utr || 'N/A'} for "${w.title}".`,
            date: reg.bookedAt || reg.registeredAt || 'Recent',
            actionText: 'Verify in Approvals',
            actionTab: 'Approvals',
          });
        }
      });
    });

    (data.internships || []).forEach((i) => {
      (i.applicants || []).forEach((app) => {
        notifs.push({
          id: `notif_app_${i.id}_${app.email}`,
          type: 'internship',
          badge: 'Internship Applicant',
          badgeClass: 'badge-green',
          title: `New Candidate: ${app.name}`,
          desc: `Applied for ${i.title} at ${i.company}. College: ${app.college || 'N/A'}, Degree: ${app.degree || 'N/A'}.`,
          date: app.appliedAt || 'Recent',
          actionText: 'View Internships',
          actionTab: 'Internships',
        });
      });
    });
  } else if (user.role === 'mentor') {
    const myCourses = (data.courses || []).filter((c) => c.mentorId === user.email);
    const myCourseIds = myCourses.map((c) => c.id);

    (data.certificateRequests || []).forEach((r) => {
      if (myCourseIds.includes(r.courseId) && r.status === 'pending_mentor') {
        const student = (data.users || []).find((u) => u.email === r.studentEmail) || { name: r.studentEmail };
        const course = myCourses.find((c) => c.id === r.courseId) || { title: 'Course' };
        notifs.push({
          id: `notif_m_cert_${r.id}`,
          type: 'certificate',
          badge: 'Certificate Evaluation',
          badgeClass: 'badge-amber',
          title: `Sign-off Required: ${student.name}`,
          desc: `Student scored ${r.score ?? r.quizScore ?? 0}% on final assessment for "${course.title}". Review criteria and approve for administrator issuance.`,
          date: r.requestedAt || 'Recent',
          actionText: 'Review Certificate',
          actionTab: 'Approve Certificates',
        });
      }
    });

    (data.enrollments || []).forEach((en) => {
      if (!myCourseIds.includes(en.courseId)) return;
      const course = myCourses.find((c) => c.id === en.courseId);
      const student = (data.users || []).find((u) => u.email === en.studentEmail) || { name: en.studentEmail };
      (en.assignmentSubmissions || []).forEach((sub) => {
        if (sub.status === 'submitted') {
          const asg = (course?.assignments || []).find((a) => a.id === sub.assignmentId) || { title: 'Assignment' };
          notifs.push({
            id: `notif_sub_${en.courseId}_${sub.assignmentId}_${en.studentEmail}`,
            type: 'assignment',
            badge: 'Assignment Grading',
            badgeClass: 'badge-blue',
            title: `Assignment Submission: ${asg.title}`,
            desc: `Submitted by ${student.name} for course "${course?.title || 'Course'}". Awaiting evaluation, score, and constructive feedback.`,
            date: sub.submittedAt || 'Recent',
            actionText: 'Grade Submissions',
            actionTab: 'Grade Submissions',
          });
        }
      });
    });

    myCourses.forEach((c) => {
      if (c.status === 'approved') {
        notifs.push({
          id: `notif_c_appr_${c.id}`,
          type: 'course',
          badge: 'Course Active',
          badgeClass: 'badge-green',
          title: `Course Approved: ${c.title}`,
          desc: 'Your course has been approved by the institution administration and is available for student enrollment.',
          date: c.createdAt || 'Recent',
          actionText: 'View My Courses',
          actionTab: 'My Courses',
        });
      }
    });

    (data.webinars || []).forEach((w) => {
      if (w.mentorEmail === user.email) {
        const count = (w.registrations || []).length;
        if (count > 0) {
          notifs.push({
            id: `notif_web_reg_${w.id}`,
            type: 'webinar',
            badge: 'Webinar Registrations',
            badgeClass: 'badge-purple',
            title: `${w.title} (${count} Registered)`,
            desc: `${count} student(s) have registered for your session on ${w.date || 'Upcoming'}.`,
            date: w.date || 'Upcoming',
            actionText: 'View Webinars',
            actionTab: 'Webinars',
          });
        }
      }
    });
  } else if (user.role === 'student') {
    (data.certificateRequests || []).forEach((r) => {
      if (r.studentEmail === user.email) {
        const course = (data.courses || []).find((c) => c.id === r.courseId) || { title: 'Course' };
        if (r.status === 'issued') {
          notifs.push({
            id: `notif_s_cert_${r.id}`,
            type: 'certificate',
            badge: 'Certificate Issued',
            badgeClass: 'badge-green',
            title: `Certificate Ready: ${course.title}`,
            desc: 'Congratulations! Your certificate of completion has been signed by faculty and administration and is ready to download.',
            date: r.issuedAt || r.requestedAt || 'Recent',
            actionText: 'Download Certificate',
            actionTab: 'Certificates',
          });
        } else {
          notifs.push({
            id: `notif_s_cert_p_${r.id}`,
            type: 'certificate',
            badge: 'Certificate Under Review',
            badgeClass: 'badge-amber',
            title: `Certificate Under Review: ${course.title}`,
            desc: `Your score (${r.score ?? r.quizScore ?? 0}%) is undergoing verification by ${r.status === 'pending_admin' ? 'Institution Administration' : 'Faculty Mentor'}.`,
            date: r.requestedAt || 'Recent',
            actionText: 'View Certificates',
            actionTab: 'Certificates',
          });
        }
      }
    });

    (data.webinars || []).forEach((w) => {
      const reg = (w.registrations || []).find((r) => (r.email || r.studentEmail) === user.email);
      if (reg) {
        if (reg.status === 'confirmed') {
          notifs.push({
            id: `notif_s_web_${w.id}`,
            type: 'webinar',
            badge: 'Webinar Confirmed',
            badgeClass: 'badge-green',
            title: `Webinar Access Active: ${w.title}`,
            desc: `Your seat is confirmed for ${w.date || 'Upcoming'}. Live Google Meet/Zoom room link is unlocked.`,
            date: w.date || 'Upcoming',
            actionText: 'Open Webinars',
            actionTab: 'Webinars',
          });
        } else if (reg.status === 'pending_approval') {
          notifs.push({
            id: `notif_s_web_p_${w.id}`,
            type: 'webinar',
            badge: 'Payment Verification',
            badgeClass: 'badge-amber',
            title: `Payment Review: ${w.title}`,
            desc: `Your UPI payment receipt (UTR: ${reg.utr || 'Pending'}) is being verified by admin. Joining link will unlock upon confirmation.`,
            date: reg.bookedAt || 'Recent',
            actionText: 'Check Webinars',
            actionTab: 'Webinars',
          });
        }
      }
    });

    (data.internships || []).forEach((i) => {
      const app = (i.applicants || []).find((a) => a.email === user.email);
      if (app) {
        let badgeClass = 'badge-blue';
        let statusMsg = 'Your application has been received and is being screened by the talent acquisition team.';
        if (app.status === 'Shortlisted') {
          badgeClass = 'badge-green';
          statusMsg = 'Congratulations! Your profile has been shortlisted for technical screening rounds.';
        } else if (app.status === 'Interview Scheduled') {
          badgeClass = 'badge-purple';
          statusMsg = `Interview round scheduled! ${app.interviewDate ? 'Date: ' + app.interviewDate + (app.interviewTime ? ' at ' + app.interviewTime : '') + '. ' : ''}${app.interviewNotes || 'Please check your application tracker for details.'}`;
        } else if (app.status === 'Selected') {
          badgeClass = 'badge-green';
          statusMsg = 'Congratulations! You have been selected for this internship position.';
        } else if (app.status === 'Rejected') {
          badgeClass = 'badge-red';
          statusMsg = `Feedback: ${app.rejectionReason || 'The employer has decided to pursue other applicants.'}`;
        }
        notifs.push({
          id: `notif_s_int_${i.id}`,
          type: 'internship',
          badge: (app.status || 'applied').toUpperCase(),
          badgeClass,
          title: `Internship Status: ${i.title} at ${i.company}`,
          desc: statusMsg,
          date: app.appliedAt || 'Recent',
          actionText: 'View Internships',
          actionTab: 'Internships',
        });
      }
    });
  }

  return notifs.map((n) => ({ ...n, isRead: readIds.includes(n.id) }));
}

export async function getScopedStateForUser(user) {
  const notifDoc = await NotificationRead.findOne({ email: user.email }).lean();
  const readIds = notifDoc?.readIds || [];

  if (user.role === 'admin') {
    const [users, courses, enrollments, certificateRequests, webinars, internships] = await Promise.all([
      User.find().lean(),
      Course.find().lean(),
      Enrollment.find().lean(),
      CertificateRequest.find().lean(),
      Webinar.find().lean(),
      Internship.find().lean(),
    ]);

    const data = {
      users: users.map(sanitizeUser),
      courses: cleanList(courses),
      enrollments: cleanList(enrollments),
      certificateRequests: cleanList(certificateRequests),
      webinars: cleanList(webinars),
      internships: cleanList(internships),
    };

    return {
      ...data,
      notifications: buildNotificationsForUser(data, user, readIds),
    };
  }

  if (user.role === 'mentor') {
    const [users, courses, webinars] = await Promise.all([
      User.find().lean(),
      Course.find().lean(),
      Webinar.find().lean(),
    ]);
    const cleanCourses = cleanList(courses);
    const myCourseIds = cleanCourses.filter((c) => c.mentorId === user.email).map((c) => c.id);

    const [enrollments, certificateRequests] = myCourseIds.length
      ? await Promise.all([
          Enrollment.find({ courseId: { $in: myCourseIds } }).lean(),
          CertificateRequest.find({ courseId: { $in: myCourseIds } }).lean(),
        ])
      : [[], []];

    const data = {
      users: users.map(sanitizeUser),
      courses: cleanCourses,
      enrollments: cleanList(enrollments),
      certificateRequests: cleanList(certificateRequests),
      webinars: cleanList(webinars),
      internships: [],
    };

    return {
      ...data,
      notifications: buildNotificationsForUser(data, user, readIds),
    };
  }

  // Student scoped view (keeps private links, receipts, and other applicants hidden)
  const [users, courses, enrollments, certificateRequests, webinars, internships] = await Promise.all([
    User.find({ $or: [{ role: { $in: ['admin', 'mentor'] } }, { email: user.email }] }).lean(),
    Course.find({ status: 'approved' }).lean(),
    Enrollment.find({ studentEmail: user.email }).lean(),
    CertificateRequest.find({ studentEmail: user.email }).lean(),
    Webinar.find().lean(),
    Internship.find().lean(),
  ]);

  const data = {
    users: users.map(sanitizeUser),
    courses: cleanList(courses),
    enrollments: cleanList(enrollments),
    certificateRequests: cleanList(certificateRequests),
    webinars: cleanList(webinars).map((w) => {
      const isApproved =
        (w.registeredUsers || []).includes(user.email) ||
        (w.registrations || []).some((r) => r.email === user.email && r.status === 'confirmed');
      return {
        ...w,
        link: isApproved ? w.link : '',
        registrations: (w.registrations || []).filter((r) => r.email === user.email),
      };
    }),
    internships: cleanList(internships).map((i) => ({
      ...i,
      applicants: (i.applicants || []).filter((a) => a.email === user.email),
    })),
  };

  return {
    ...data,
    notifications: buildNotificationsForUser(data, user, readIds),
  };
}

export async function getNotificationsListForUser(user) {
  const state = await getScopedStateForUser(user);
  return state.notifications;
}

export async function exportFullBackup() {
  const [users, courses, enrollments, certificateRequests, webinars, internships, notifReads] = await Promise.all([
    User.find().lean(),
    Course.find().lean(),
    Enrollment.find().lean(),
    CertificateRequest.find().lean(),
    Webinar.find().lean(),
    Internship.find().lean(),
    NotificationRead.find().lean(),
  ]);

  const readNotifications = {};
  for (const doc of notifReads) {
    readNotifications[doc.email] = doc.readIds || [];
  }

  return {
    users: cleanList(users),
    courses: cleanList(courses),
    enrollments: cleanList(enrollments),
    certificateRequests: cleanList(certificateRequests),
    webinars: cleanList(webinars),
    internships: cleanList(internships),
    readNotifications,
  };
}
