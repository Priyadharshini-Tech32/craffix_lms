import React from 'react';
import { useLms } from '../context/LmsContext';

export function Footer() {
  const { db, currentUser } = useLms();

  let latestAssessment = null;
  let courseTitle = 'Course';

  if (currentUser?.role === 'student') {
    const myEnrollments = (db.enrollments || []).filter(
      (e) => e.studentEmail === currentUser.email && e.finalScore !== null && e.finalScore !== undefined
    );
    if (myEnrollments.length > 0) {
      latestAssessment = myEnrollments[myEnrollments.length - 1];
      const course = (db.courses || []).find((c) => c.id === latestAssessment.courseId);
      if (course) courseTitle = course.title;
    }
  }

  return (
    <footer className="footer">
      {latestAssessment && (
        <div className="assessment-banner">
          Latest assessment: <strong>{courseTitle}</strong> &middot; Score{' '}
          <strong>{latestAssessment.finalScore}%</strong> &middot;{' '}
          <span className={latestAssessment.finalPassed ? 'badge-pass' : 'badge-fail'}>
            {latestAssessment.finalPassed ? 'Passed (pass mark 50%)' : 'Needs Retake'}
          </span>
        </div>
      )}
      <div className="copyright">
        &copy; 2026{' '}
        <a href="https://craffix.com" target="_blank" rel="noopener noreferrer">
          Craffix Web Technologies
        </a>
        . All rights reserved.
      </div>
    </footer>
  );
}
