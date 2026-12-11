import React from 'react';
import { useLms } from '../context/LmsContext';
import { Modal } from './Modal';

export function ProfileModals() {
  const { db, currentUser, profileModal, setProfileModal } = useLms();

  if (!profileModal || !currentUser) return null;

  if (profileModal.type === 'mentor') {
    const m = db.users.find((u) => u.id === profileModal.idOrEmail || u.email === profileModal.idOrEmail);
    if (!m) return null;
    const courses = (db.courses || []).filter((c) => c.mentorId === m.email);
    const webinars = (db.webinars || []).filter((w) => w.mentorEmail === m.email);

    return (
      <Modal
        isOpen
        isWide
        title={`Mentor Profile: ${m.name}`}
        onClose={() => setProfileModal(null)}
        footer={
          <button type="button" className="btn btn-sm" onClick={() => setProfileModal(null)}>
            Close
          </button>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h3 style={{ margin: '0 0 2px', fontSize: 17, color: '#0F172A' }}>{m.name}</h3>
              <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 500 }}>{m.email}</div>
            </div>
            <span className="badge badge-purple" style={{ fontSize: 12, padding: '4px 10px' }}>
              Certified Mentor
            </span>
          </div>

          <div className="table-container" style={{ border: '1px solid var(--line)', borderRadius: 8, overflow: 'hidden', background: '#FFFFFF' }}>
            <table className="detail-table">
              <tbody>
                <tr>
                  <th>Specialization Domain</th>
                  <td>
                    <strong>{m.expertise || 'Full Stack Web Engineering'}</strong>
                  </td>
                </tr>
                <tr>
                  <th>LinkedIn Profile</th>
                  <td>
                    {m.linkedin ? (
                      <a href={m.linkedin} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                        {m.linkedin} ↗
                      </a>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>Not provided</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <th>Active Courses ({courses.length})</th>
                  <td>
                    {courses.length > 0 ? (
                      courses.map((c) => (
                        <div key={c.id} style={{ marginBottom: 4 }}>
                          <strong>{c.title}</strong>{' '}
                          <span className={`badge ${c.status === 'approved' ? 'badge-green' : 'badge-amber'}`} style={{ fontSize: 10.5, padding: '1px 6px' }}>
                            {c.status}
                          </span>
                        </div>
                      ))
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>No courses created yet.</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <th>Webinars Hosted ({webinars.length})</th>
                  <td>
                    {webinars.length > 0 ? (
                      webinars.map((w) => (
                        <div key={w.id} style={{ marginBottom: 4 }}>
                          <strong>{w.title}</strong> &nbsp;&middot;&nbsp;{' '}
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {w.date} ({(w.registeredUsers || []).length} registered)
                          </span>
                        </div>
                      ))
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>No live webinars hosted yet.</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <th>Account Created</th>
                  <td>{m.createdAt || '2026-11-14'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </Modal>
    );
  }

  if (profileModal.type === 'student') {
    const s = db.users.find((u) => u.id === profileModal.idOrEmail || u.email === profileModal.idOrEmail);
    if (!s) return null;
    const enrollments = (db.enrollments || []).filter((e) => e.studentEmail === s.email);
    const myApplications = [];
    (db.internships || []).forEach((i) => {
      const a = (i.applicants || []).find((app) => app.email === s.email);
      if (a) myApplications.push({ internship: i, applicant: a });
    });
    const certs = (db.certificateRequests || []).filter((r) => r.studentEmail === s.email && r.status === 'issued');

    const getHandleUrl = (val, base) => (val.startsWith('http') ? val : base + val);

    return (
      <Modal
        isOpen
        isWide
        title={`Student Profile: ${s.name}`}
        onClose={() => setProfileModal(null)}
        footer={
          <button type="button" className="btn btn-sm" onClick={() => setProfileModal(null)}>
            Close
          </button>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h3 style={{ margin: '0 0 2px', fontSize: 17, color: '#0F172A' }}>{s.name}</h3>
              <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 500 }}>{s.email}</div>
            </div>
            <span className="badge badge-blue" style={{ fontSize: 12, padding: '4px 10px' }}>
              Enrolled Student
            </span>
          </div>

          <div className="table-container" style={{ border: '1px solid var(--line)', borderRadius: 8, overflow: 'hidden', background: '#FFFFFF' }}>
            <table className="detail-table">
              <tbody>
                <tr>
                  <th>Bio / About</th>
                  <td style={{ color: '#334155', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                    {s.bio || 'No personal bio added.'}
                  </td>
                </tr>
                <tr>
                  <th>LinkedIn Profile</th>
                  <td>
                    {s.linkedin ? (
                      <a href={s.linkedin} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                        {s.linkedin} ↗
                      </a>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>Not provided</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <th>HackerRank Handle</th>
                  <td>
                    {s.hackerrank ? (
                      <a href={getHandleUrl(s.hackerrank, 'https://hackerrank.com/')} target="_blank" rel="noreferrer" style={{ color: '#059669', fontWeight: 600 }}>
                        {s.hackerrank} ↗
                      </a>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>Not provided</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <th>LeetCode Handle</th>
                  <td>
                    {s.leetcode ? (
                      <a href={getHandleUrl(s.leetcode, 'https://leetcode.com/')} target="_blank" rel="noreferrer" style={{ color: '#D97706', fontWeight: 600 }}>
                        {s.leetcode} ↗
                      </a>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>Not provided</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <th>Course Enrollments ({enrollments.length})</th>
                  <td>
                    {enrollments.length > 0 ? (
                      enrollments.map((en) => {
                        const c = (db.courses || []).find((x) => x.id === en.courseId) || { title: 'Course' };
                        return (
                          <div key={en.courseId} style={{ marginBottom: 4 }}>
                            <strong>{c.title}</strong> &nbsp;&middot;&nbsp;{' '}
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {(en.completedMaterialIds || []).length} materials completed
                            </span>
                          </div>
                        );
                      })
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>Not enrolled in any courses.</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <th>Applied Internships ({myApplications.length})</th>
                  <td>
                    {myApplications.length > 0 ? (
                      myApplications.map((app) => {
                        const st = app.applicant.status || 'Under Review';
                        const cls =
                          st === 'Selected'
                            ? 'badge-green'
                            : st === 'Rejected'
                            ? 'badge-red'
                            : st === 'Shortlisted'
                            ? 'badge-blue'
                            : 'badge-purple';
                        return (
                          <div key={app.internship.id} style={{ marginBottom: 4 }}>
                            <strong>{app.internship.title}</strong> ({app.internship.company}) &nbsp;&middot;&nbsp;{' '}
                            <span className={`badge ${cls}`} style={{ fontSize: 10.5, padding: '1px 6px' }}>
                              {st}
                            </span>
                          </div>
                        );
                      })
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>No internship applications submitted.</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <th>Verified Certificates</th>
                  <td>
                    <strong>{certs.length}</strong> official certificate(s) issued
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </Modal>
    );
  }

  return null;
}
