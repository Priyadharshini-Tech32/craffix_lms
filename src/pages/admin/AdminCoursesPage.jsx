import React from 'react';
import { useLms } from '../../context/LmsContext';
import { StatusBadge } from '../../components/Badges';

export function AdminCoursesPage() {
  const { db, mutateState } = useLms();

  const deleteCourse = async (id) => {
    if (!window.confirm('Delete this course permanently?')) return;
    await mutateState(`/api/courses/${id}`, { method: 'DELETE' }, 'Course deleted.');
  };

  return (
    <div className="card">
      <div className="table-container">
        <table className="lms-table">
          <thead>
            <tr>
              <th className="text-left">Course</th>
              <th className="text-left">Mentor</th>
              <th className="text-center">Status</th>
              <th className="text-center">Materials</th>
              <th className="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {(db.courses || []).length > 0 ? (
              db.courses.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.title}</strong>
                  </td>
                  <td>{c.mentorName || c.mentorId}</td>
                  <td className="text-center">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="text-center">{(c.materials || []).length} items</td>
                  <td className="text-right">
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteCourse(c.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="empty-table-state">
                  <div className="empty-box">
                    <p>No courses.</p>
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
