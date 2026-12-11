import React from 'react';
import { useLms } from '../../context/LmsContext';

export function BrowseCoursesPage() {
  const { db, mutateState, currentUser, navigateTo } = useLms();

  const approved = (db.courses || []).filter((c) => c.status === 'approved');
  const myCourseIds = (db.enrollments || [])
    .filter((e) => e.studentEmail === currentUser.email)
    .map((e) => e.courseId);

  const handleEnroll = async (courseId) => {
    await mutateState(
      `/api/courses/${courseId}/enroll`,
      { method: 'POST' },
      'Enrolled successfully! Free course access granted with zero billing or fees.'
    );
    navigateTo('course_player', courseId);
  };

  return (
    <>
      <div style={{ marginBottom: 4 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#0F172A' }}>Explore &amp; Browse Courses</h2>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 3 }}>
              Industry-certified curriculum programs featuring video lectures, PDF notes, interactive discussions, and verified certificates.
            </div>
          </div>
          <span className="badge badge-purple" style={{ fontSize: 12, padding: '4px 10px' }}>
            {approved.length} Courses Available
          </span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20 }}>
        {approved.length > 0 ? (
          approved.map((c) => {
            const isEnrolled = myCourseIds.includes(c.id);
            const approvedMats = (c.materials || []).filter((m) => m.status === 'approved');
            return (
              <div
                key={c.id}
                className="card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  height: '100%',
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <span className="badge badge-purple" style={{ fontWeight: 600, fontSize: 11.5 }}>
                      {c.category || 'Development'}
                    </span>
                    <span className="badge badge-green" style={{ fontSize: 11, fontWeight: 600 }}>
                      100% Free &middot; No Payment
                    </span>
                  </div>
                  <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 700, color: '#0F172A', lineHeight: 1.35 }}>
                    {c.title}
                  </h3>
                  <p
                    style={{
                      fontSize: 13,
                      color: 'var(--text-muted)',
                      lineHeight: 1.5,
                      margin: '0 0 16px',
                      display: '-webkit-box',
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {c.description}
                  </p>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderTop: '1px solid var(--line)', fontSize: 12, color: 'var(--text-muted)', marginBottom: 14 }}>
                    <div>
                      Instructor: <strong>{c.mentorName || 'Certified Mentor'}</strong>
                    </div>
                    <div>
                      <strong>{approvedMats.length}</strong> Modules
                    </div>
                  </div>

                  {isEnrolled ? (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ width: '100%', fontWeight: 600 }}
                      onClick={() => navigateTo('course_player', c.id)}
                    >
                      Open Course Player &rarr;
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn"
                      style={{ width: '100%', fontWeight: 600 }}
                      onClick={() => handleEnroll(c.id)}
                    >
                      Enroll Free &amp; Start &rarr;
                    </button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40 }}>
            <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: 0 }}>No approved courses available at this time.</p>
          </div>
        )}
      </div>
    </>
  );
}
