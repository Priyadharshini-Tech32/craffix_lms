import React from 'react';
import { useLms } from '../../context/LmsContext';
import { CertBadge } from '../../components/Badges';

export function StudentReportsPage() {
  const { db, mutateState, currentUser, setProfileModal } = useLms();

  const myCourseIds = (db.courses || []).filter((c) => c.mentorId === currentUser.email).map((c) => c.id);
  const myEnrollments = (db.enrollments || []).filter((e) => myCourseIds.includes(e.courseId));

  const mentorApproveCert = (certId) =>
    mutateState(
      `/api/certificates/${certId}/mentor-approve`,
      { method: 'PATCH' },
      'Approved! Certificate request forwarded to Admin for final issuance.'
    );

  return (
    <div className="card">
      <div className="card-header" style={{ marginBottom: 14 }}>
        <h2>Enrolled Student Reports ({myEnrollments.length})</h2>
      </div>
      <div className="table-container">
        <table className="lms-table">
          <thead>
            <tr>
              <th className="text-left" style={{ whiteSpace: 'nowrap' }}>
                Student
              </th>
              <th className="text-left" style={{ whiteSpace: 'nowrap' }}>
                Course
              </th>
              <th className="text-center" style={{ whiteSpace: 'nowrap' }}>
                Materials Done
              </th>
              <th className="text-center" style={{ whiteSpace: 'nowrap' }}>
                Assignment Status
              </th>
              <th className="text-center" style={{ whiteSpace: 'nowrap' }}>
                Assessment
              </th>
              <th className="text-center" style={{ whiteSpace: 'nowrap' }}>
                Certificate Approval
              </th>
              <th className="text-right" style={{ whiteSpace: 'nowrap' }}>
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {myEnrollments.length > 0 ? (
              myEnrollments.map((en) => {
                const student = (db.users || []).find((u) => u.email === en.studentEmail) || { name: en.studentEmail };
                const course = (db.courses || []).find((c) => c.id === en.courseId);
                const approvedMats = (course?.materials || []).filter((m) => m.status === 'approved');
                const pct = approvedMats.length
                  ? Math.round(((en.completedMaterialIds || []).length / approvedMats.length) * 100)
                  : 0;
                const sub = (en.assignmentSubmissions || [])[0];
                const cert = (db.certificateRequests || []).find(
                  (r) => r.studentEmail === en.studentEmail && r.courseId === en.courseId
                );

                return (
                  <tr key={`${en.studentEmail}-${en.courseId}`} style={{ whiteSpace: 'nowrap' }}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
                        <strong style={{ color: '#0F172A' }}>{student.name}</strong>
                        <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>&middot; {en.studentEmail}</span>
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{course ? course.title : 'Course'}</td>
                    <td className="text-center" style={{ whiteSpace: 'nowrap' }}>
                      <strong>
                        {(en.completedMaterialIds || []).length} / {approvedMats.length}
                      </strong>{' '}
                      ({pct}%)
                    </td>
                    <td className="text-center" style={{ whiteSpace: 'nowrap' }}>
                      {sub ? (
                        sub.status === 'graded' ? (
                          <span className="badge badge-green">{sub.grade} pts</span>
                        ) : (
                          <span className="badge badge-amber">Submitted</span>
                        )
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>None</span>
                      )}
                    </td>
                    <td className="text-center" style={{ whiteSpace: 'nowrap' }}>
                      {en.finalScore !== null && en.finalScore !== undefined ? (
                        <strong style={{ color: en.finalPassed ? 'var(--success)' : 'var(--danger)' }}>
                          {en.finalScore}% ({en.finalPassed ? 'Passed' : 'Failed'})
                        </strong>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Not Taken</span>
                      )}
                    </td>
                    <td className="text-center" style={{ whiteSpace: 'nowrap' }}>
                      {cert ? (
                        cert.status === 'pending_mentor' ? (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => mentorApproveCert(cert.id)}
                            style={{ padding: '3px 8px', fontSize: 11 }}
                          >
                            Approve
                          </button>
                        ) : (
                          <CertBadge status={cert.status} />
                        )
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>None</span>
                      )}
                    </td>
                    <td className="text-right" style={{ whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setProfileModal({ type: 'student', idOrEmail: student.id || en.studentEmail })}
                        style={{ padding: '4px 10px', fontSize: 11.5, fontWeight: 600, whiteSpace: 'nowrap' }}
                      >
                        View Profile
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} className="empty-table-state">
                  <div className="empty-box">
                    <p>No student reports.</p>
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
