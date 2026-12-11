import React from 'react';
import { useLms } from '../../context/LmsContext';

export function MentorCertificatesPage() {
  const { db, mutateState, currentUser } = useLms();

  const myCourseIds = (db.courses || []).filter((c) => c.mentorId === currentUser.email).map((c) => c.id);
  const pending = (db.certificateRequests || []).filter(
    (r) => myCourseIds.includes(r.courseId) && r.status === 'pending_mentor'
  );

  const mentorApproveCert = (certId) =>
    mutateState(
      `/api/certificates/${certId}/mentor-approve`,
      { method: 'PATCH' },
      'Approved! Certificate request forwarded to Admin for final issuance.'
    );

  return (
    <div className="card">
      <div className="card-header">
        <h2>Certificate Requests Awaiting Mentor Sign-Off ({pending.length})</h2>
      </div>
      <div className="table-container">
        <table className="lms-table">
          <thead>
            <tr>
              <th className="text-left">Student Name</th>
              <th className="text-left">Course</th>
              <th className="text-center">Score</th>
              <th className="text-center">Pass Mark</th>
              <th className="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {pending.length > 0 ? (
              pending.map((cert) => (
                <tr key={cert.id}>
                  <td>
                    <strong>{cert.studentName}</strong>
                    <br />
                    <small>{cert.studentEmail}</small>
                  </td>
                  <td>{cert.courseTitle}</td>
                  <td className="text-center">
                    <strong style={{ color: 'var(--success)' }}>{cert.score}%</strong>
                  </td>
                  <td className="text-center">50%</td>
                  <td className="text-right">
                    <button type="button" className="btn btn-success btn-sm" onClick={() => mentorApproveCert(cert.id)}>
                      Approve &amp; Forward to Admin
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="empty-table-state">
                  <div className="empty-box">
                    <p>No certificate requests pending mentor verification.</p>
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
