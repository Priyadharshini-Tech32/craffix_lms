import React from 'react';
import { useLms } from '../../context/LmsContext';
import { IconTrash } from '../../utils/icons';

export function StudentsPage() {
  const { db, mutateState, setProfileModal } = useLms();

  const students = (db.users || []).filter((u) => u.role === 'student');
  const totalEnrollments = (db.enrollments || []).length;

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this student?')) return;
    await mutateState(`/api/students/${id}`, { method: 'DELETE' }, 'Student deleted.');
  };

  return (
    <>
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Registered Students</div>
          <div className="stat-val" style={{ margin: '6px 0 2px' }}>
            {students.length}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Active learners</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Account Provisioning</div>
          <div className="stat-val" style={{ margin: '6px 0 2px', color: '#10B981', fontSize: 18 }}>
            Open Registration
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Students create own credentials</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Course Enrollments</div>
          <div className="stat-val" style={{ margin: '6px 0 2px' }}>
            {totalEnrollments}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Active course trackings</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Credential Scope</div>
          <div className="stat-val" style={{ margin: '6px 0 2px', color: 'var(--accent)', fontSize: 18 }}>
            Mentors Only
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Admin provisions mentor logins</div>
        </div>
      </div>

      <div className="card">
        <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Student Directory (Open Registration)</h2>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
              Student accounts and passwords are created directly by students via open portal sign-up. The Administrator provisions credentials for Faculty Mentors only.
            </div>
          </div>
          <span className="badge badge-green" style={{ fontSize: 11.5, padding: '4px 10px', fontWeight: 600 }}>
            Open Portal Access
          </span>
        </div>

        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Student Details</th>
                <th className="text-center">Account Type</th>
                <th className="text-center">Enrolled Courses</th>
                <th className="text-center">Issued Certs</th>
                <th className="text-center">Registered Date</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {students.length > 0 ? (
                students.map((s) => {
                  const enrolled = (db.enrollments || []).filter((e) => e.studentEmail === s.email);
                  const certs = (db.certificateRequests || []).filter((r) => r.studentEmail === s.email && r.status === 'issued');
                  const initial = (s.name || 'S').charAt(0).toUpperCase();

                  return (
                    <tr key={s.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#EFF6FF', color: '#2563EB', fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid #BFDBFE' }}>
                            {initial}
                          </div>
                          <div>
                            <strong>{s.name}</strong>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{s.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="text-center">
                        <span className="badge badge-purple" style={{ fontSize: 11 }}>
                          Open Student
                        </span>
                      </td>
                      <td className="text-center">
                        <strong>{enrolled.length}</strong>
                      </td>
                      <td className="text-center">
                        <strong>{certs.length}</strong>
                      </td>
                      <td className="text-center" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {s.createdAt || new Date().toISOString().split('T')[0]}
                      </td>
                      <td className="text-right" style={{ whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: 6, justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setProfileModal({ type: 'student', idOrEmail: s.id })}
                            style={{ fontWeight: 600, padding: '4px 10px' }}
                          >
                            View Profile
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDelete(s.id)}
                            style={{ padding: '4px 8px' }}
                            title="Delete Student"
                          >
                            <IconTrash />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="empty-table-state">
                    <div className="empty-box">
                      <p>No registered students found.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
