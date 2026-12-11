import React from 'react';
import { useLms } from '../../context/LmsContext';
import { CertBadge } from '../../components/Badges';

export function StudentMyCoursesPage() {
  const { db, currentUser, navigateTo } = useLms();

  const myEnrollments = (db.enrollments || []).filter((e) => e.studentEmail === currentUser.email);

  return (
    <div className="card">
      <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>My Enrolled Courses &amp; Progress</h2>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
            Track your study materials completion, assignment grades, and graduation certifications.
          </div>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateTo('Browse Courses', null, true)}>
          Browse More Courses
        </button>
      </div>
      <div className="table-container">
        <table className="lms-table">
          <thead>
            <tr>
              <th className="text-left">Enrolled Course</th>
              <th className="text-left">Instructor</th>
              <th className="text-left" style={{ minWidth: 170 }}>
                Materials Progress
              </th>
              <th className="text-center">Assessment Score</th>
              <th className="text-center">Certificate Status</th>
              <th className="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {myEnrollments.length > 0 ? (
              myEnrollments.map((en) => {
                const c = (db.courses || []).find((x) => x.id === en.courseId);
                if (!c) return null;
                const approvedMats = (c.materials || []).filter((m) => m.status === 'approved');
                const pct = approvedMats.length
                  ? Math.round(((en.completedMaterialIds || []).length / approvedMats.length) * 100)
                  : 0;
                const cert = (db.certificateRequests || []).find(
                  (r) => r.studentEmail === currentUser.email && r.courseId === c.id
                );

                return (
                  <tr key={en.courseId}>
                    <td>
                      <strong>{c.title}</strong>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{c.category || 'Development'}</div>
                      <div style={{ fontSize: 11, color: '#059669', fontWeight: 600, marginTop: 2 }}>
                        Free Access &middot; No Bill
                      </div>
                    </td>
                    <td>
                      <div>{c.mentorName || 'Certified Mentor'}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.mentorId}</div>
                    </td>
                    <td>
                      <div className="progress-track" style={{ marginBottom: 4 }}>
                        <div className="progress-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <span style={{ fontSize: 12, fontWeight: 600 }}>{pct}% Completed</span>
                    </td>
                    <td className="text-center">
                      {en.finalScore !== null && en.finalScore !== undefined ? (
                        <strong style={{ color: en.finalPassed ? 'var(--success)' : 'var(--danger)' }}>
                          {en.finalScore}% ({en.finalPassed ? 'Passed' : 'Needs Retake'})
                        </strong>
                      ) : (
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Pending Exam</span>
                      )}
                    </td>
                    <td className="text-center">
                      {cert ? (
                        <CertBadge status={cert.status} />
                      ) : (
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Not Requested</span>
                      )}
                    </td>
                    <td className="text-right" style={{ whiteSpace: 'nowrap' }}>
                      <button type="button" className="btn btn-sm" onClick={() => navigateTo('course_player', c.id)}>
                        Open Course Player
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={6} className="empty-table-state">
                  <div className="empty-box" style={{ padding: 30 }}>
                    <p>No enrolled courses yet. Check &quot;Browse Courses&quot; to start learning.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
