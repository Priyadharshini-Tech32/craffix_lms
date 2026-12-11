import React, { useState } from 'react';
import { useLms } from '../../context/LmsContext';
import { Modal } from '../../components/Modal';

export function GradeSubmissionsPage() {
  const { db, mutateState, currentUser } = useLms();
  const [gradeTarget, setGradeTarget] = useState(null);
  const [gradeVal, setGradeVal] = useState('100');
  const [feedback, setFeedback] = useState('');

  const myCourseIds = (db.courses || []).filter((c) => c.mentorId === currentUser.email).map((c) => c.id);

  const subs = [];
  (db.enrollments || []).forEach((en) => {
    if (myCourseIds.includes(en.courseId)) {
      const course = (db.courses || []).find((c) => c.id === en.courseId);
      const student = (db.users || []).find((u) => u.email === en.studentEmail) || { name: en.studentEmail };
      (en.assignmentSubmissions || []).forEach((sub) => {
        const asg = (course?.assignments || []).find((a) => a.id === sub.assignmentId) || { title: 'Assignment', maxPoints: 100 };
        subs.push({ student, studentEmail: en.studentEmail, course, assignment: asg, submission: sub });
      });
    }
  });

  const openGrade = (item) => {
    setGradeTarget(item);
    setGradeVal(String(item.submission.grade !== null && item.submission.grade !== undefined ? item.submission.grade : item.assignment.maxPoints));
    setFeedback(item.submission.feedback || '');
  };

  const handleSaveGrade = async (e) => {
    e.preventDefault();
    if (!gradeTarget) return;
    await mutateState(
      `/api/courses/${gradeTarget.course.id}/assignments/${gradeTarget.assignment.id}/grade`,
      {
        method: 'POST',
        body: {
          studentEmail: gradeTarget.studentEmail,
          grade: parseInt(gradeVal, 10),
          feedback: feedback.trim(),
        },
      },
      'Grade saved successfully.'
    );
    setGradeTarget(null);
  };

  return (
    <>
      <div className="card">
        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Student</th>
                <th className="text-left">Course</th>
                <th className="text-left">Assignment</th>
                <th className="text-left">Submission</th>
                <th className="text-center">Status / Score</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {subs.length > 0 ? (
                subs.map((item) => (
                  <tr key={`${item.studentEmail}-${item.course.id}-${item.assignment.id}`}>
                    <td>
                      <strong>{item.student.name}</strong>
                      <br />
                      <small>{item.studentEmail}</small>
                    </td>
                    <td>{item.course.title}</td>
                    <td>{item.assignment.title}</td>
                    <td>
                      <a href={item.submission.submissionLink} target="_blank" rel="noreferrer" className="link">
                        Open Link
                      </a>
                      <p style={{ margin: '2px 0 0', fontSize: 11, color: 'var(--text-muted)' }}>
                        &quot;{item.submission.notes || ''}&quot;
                      </p>
                    </td>
                    <td className="text-center">
                      {item.submission.status === 'graded' ? (
                        <span className="badge badge-green">
                          Graded: {item.submission.grade} / {item.assignment.maxPoints} pts
                        </span>
                      ) : (
                        <span className="badge badge-amber">Submitted</span>
                      )}
                    </td>
                    <td className="text-right">
                      <button type="button" className="btn btn-sm" onClick={() => openGrade(item)}>
                        {item.submission.status === 'graded' ? 'Update Grade' : 'Grade Submission'}
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="empty-table-state">
                    <div className="empty-box">
                      <p>No student submissions to grade.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={Boolean(gradeTarget)}
        title="Grade Submission"
        onClose={() => setGradeTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setGradeTarget(null)}>
              Cancel
            </button>
            <button type="submit" form="gr-form" className="btn btn-sm">
              Save Grade
            </button>
          </>
        }
      >
        {gradeTarget && (
          <form id="gr-form" onSubmit={handleSaveGrade}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <label>
                Points Awarded (Max {gradeTarget.assignment.maxPoints})
                <input
                  type="number"
                  min="0"
                  max={gradeTarget.assignment.maxPoints}
                  value={gradeVal}
                  onChange={(e) => setGradeVal(e.target.value)}
                  required
                />
              </label>
              <label>
                Mentor Feedback Remarks
                <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Constructive feedback..." />
              </label>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
