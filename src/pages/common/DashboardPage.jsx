import React, { useState } from 'react';
import { useLms } from '../../context/LmsContext';
import { StatusBadge, CertBadge } from '../../components/Badges';
import { Modal } from '../../components/Modal';
import { IconPlus, IconEdit } from '../../utils/icons';

export function DashboardPage() {
  const { db, currentUser, navigateTo } = useLms();

  if (currentUser.role === 'admin') return <AdminDashboard db={db} navigateTo={navigateTo} />;
  if (currentUser.role === 'mentor') return <MentorDashboard db={db} currentUser={currentUser} navigateTo={navigateTo} />;
  return <StudentDashboard db={db} currentUser={currentUser} navigateTo={navigateTo} />;
}

function AdminDashboard({ db, navigateTo }) {
  const [inspectInternshipId, setInspectInternshipId] = useState(null);

  const totalStudents = (db.users || []).filter((u) => u.role === 'student').length;
  const totalMentors = (db.users || []).filter((u) => u.role === 'mentor').length;
  const totalCourses = (db.courses || []).length;
  const pendingCourses = (db.courses || []).filter((c) => c.status === 'pending');

  const pendingMaterials = [];
  (db.courses || []).forEach((c) => {
    (c.materials || []).forEach((m) => {
      if (m.status === 'pending') pendingMaterials.push({ course: c, material: m });
    });
  });

  const pendingCerts = (db.certificateRequests || []).filter((r) => r.status === 'pending_admin');
  const totalPending = pendingCourses.length + pendingMaterials.length + pendingCerts.length;
  const issuedCerts = (db.certificateRequests || []).filter((r) => r.status === 'issued').length;
  const totalInternships = (db.internships || []).length;
  const totalVacancies = (db.internships || []).reduce((acc, curr) => acc + (Number(curr.vacancies) || 1), 0);
  const totalApplicants = (db.internships || []).reduce((acc, curr) => acc + (curr.applicants ? curr.applicants.length : 0), 0);
  const totalWebinars = (db.webinars || []).length;
  const totalWebinarAttendees = (db.webinars || []).reduce((acc, curr) => acc + (curr.registeredUsers || []).length, 0);

  const pendingItems = [
    ...pendingCourses.map((c) => ({
      id: `pc_${c.id}`,
      category: 'Course Proposal',
      badgeClass: 'badge-purple',
      title: c.title,
      submittedBy: c.mentorName || c.mentorId,
      date: c.createdAt || '2026-11-14',
      target: 'Approvals',
    })),
    ...pendingMaterials.map((pm) => ({
      id: `pm_${pm.course.id}_${pm.material.id}`,
      category: 'Learning Material',
      badgeClass: 'badge-blue',
      title: `${pm.material.title} (${pm.course.title})`,
      submittedBy: pm.course.mentorName || pm.course.mentorId,
      date: pm.material.createdAt || '2026-11-14',
      target: 'Approvals',
    })),
    ...pendingCerts.map((r) => ({
      id: `pcert_${r.id}`,
      category: 'Certificate Sign-Off',
      badgeClass: 'badge-amber',
      title: `${r.courseTitle} - ${r.studentName}`,
      submittedBy: r.mentorEmail || 'Mentor Sign-Off',
      date: r.requestedAt || '2026-11-14',
      target: 'Approvals',
    })),
  ];

  const inspectedInternship = (db.internships || []).find((i) => i.id === inspectInternshipId);

  return (
    <>
      <div className="card">
        <div className="card-header">
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>System Overview &amp; Operational Metrics</h2>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
              High-level platform capacity and administrative health indicators.
            </div>
          </div>
        </div>
        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Operational Area</th>
                <th className="text-center">Total Volume</th>
                <th className="text-center">Pending Approvals / Actions</th>
                <th className="text-center">System Status</th>
                <th className="text-right">Quick Navigation</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Students &amp; Learners</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Enrolled student accounts across all courses</div>
                </td>
                <td className="text-center">
                  <strong>{totalStudents}</strong> Students
                </td>
                <td className="text-center">
                  <span className="badge badge-green">Up to date</span>
                </td>
                <td className="text-center">
                  <span className="badge badge-green">Active</span>
                </td>
                <td className="text-right">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateTo('Students', null, true)}>
                    Manage Students
                  </button>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Mentors &amp; Instructors</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Teaching faculty and curriculum leaders</div>
                </td>
                <td className="text-center">
                  <strong>{totalMentors}</strong> Instructors
                </td>
                <td className="text-center">
                  <span className="badge badge-green">Verified</span>
                </td>
                <td className="text-center">
                  <span className="badge badge-green">Active</span>
                </td>
                <td className="text-right">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateTo('Mentors', null, true)}>
                    Manage Mentors
                  </button>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Courses &amp; Learning Modules</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Curriculum programs and study materials</div>
                </td>
                <td className="text-center">
                  <strong>{totalCourses}</strong> Courses
                </td>
                <td className="text-center">
                  {pendingCourses.length > 0 ? (
                    <span className="badge badge-red">{pendingCourses.length} Pending Approval</span>
                  ) : (
                    <span className="badge badge-green">All Approved</span>
                  )}
                </td>
                <td className="text-center">
                  <span className="badge badge-blue">Published</span>
                </td>
                <td className="text-right">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateTo('Courses', null, true)}>
                    View Catalog
                  </button>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Certificates &amp; Credentials</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Official student graduation certifications</div>
                </td>
                <td className="text-center">
                  <strong>{issuedCerts}</strong> Issued
                </td>
                <td className="text-center">
                  {pendingCerts.length > 0 ? (
                    <span className="badge badge-amber">{pendingCerts.length} Awaiting Sign-Off</span>
                  ) : (
                    <span className="badge badge-green">Zero Pending</span>
                  )}
                </td>
                <td className="text-center">
                  <span className="badge badge-green">Verified</span>
                </td>
                <td className="text-right">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateTo('Approvals', null, true)}>
                    Certificate Queue
                  </button>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Career Internships &amp; Jobs</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Corporate placements and applicant intake</div>
                </td>
                <td className="text-center">
                  <strong>{totalInternships}</strong> Postings ({totalVacancies} Seats)
                </td>
                <td className="text-center">
                  <span className="badge badge-purple">{totalApplicants} Applicants</span>
                </td>
                <td className="text-center">
                  <span className="badge badge-green">Recruiting</span>
                </td>
                <td className="text-right">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateTo('Internships', null, true)}>
                    Internship Hub
                  </button>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Live Webinar Masterclasses</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Interactive workshops and masterclasses</div>
                </td>
                <td className="text-center">
                  <strong>{totalWebinars}</strong> Sessions
                </td>
                <td className="text-center">
                  <span className="badge badge-blue">{totalWebinarAttendees} Attendees</span>
                </td>
                <td className="text-center">
                  <span className="badge badge-green">Scheduled</span>
                </td>
                <td className="text-right">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateTo('Webinars', null, true)}>
                    Inspect Webinars
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Pending Administrative Approvals Queue</h2>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
              {totalPending > 0
                ? `${totalPending} items require administrator review and sign-off.`
                : 'All submissions and requests are fully processed.'}
            </div>
          </div>
          {totalPending > 0 && (
            <button type="button" className="btn btn-sm" onClick={() => navigateTo('Approvals', null, true)}>
              Open Approvals Center ({totalPending})
            </button>
          )}
        </div>
        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Category</th>
                <th className="text-left">Subject / Item Details</th>
                <th className="text-left">Submitted By</th>
                <th className="text-center">Submission Date</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {pendingItems.length > 0 ? (
                pendingItems.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className={`badge ${item.badgeClass}`}>{item.category}</span>
                    </td>
                    <td>
                      <strong>{item.title}</strong>
                    </td>
                    <td>{item.submittedBy}</td>
                    <td className="text-center" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                      {item.date}
                    </td>
                    <td className="text-right">
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateTo(item.target, null, true)}>
                        Review in Approvals
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="empty-table-state">
                    <div className="empty-box" style={{ padding: 26 }}>
                      <p>All course proposals, study materials, and certificates are reviewed and up to date.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Student Academic Progress &amp; Performance</h2>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
              Real-time enrollment tracking, material completion, assignments, and examination scores.
            </div>
          </div>
        </div>
        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Student &amp; Email</th>
                <th className="text-left">Enrolled Course</th>
                <th className="text-left">Materials Progress</th>
                <th className="text-center">Assignment Status</th>
                <th className="text-center">Assessment Score</th>
                <th className="text-right">Certificate Status</th>
              </tr>
            </thead>
            <tbody>
              {(db.enrollments || []).length > 0 ? (
                db.enrollments.map((en) => {
                  const student = (db.users || []).find((u) => u.email === en.studentEmail) || { name: en.studentEmail };
                  const course = (db.courses || []).find((c) => c.id === en.courseId) || { title: 'Unknown Course', materials: [] };
                  const approvedMats = (course.materials || []).filter((m) => m.status === 'approved');
                  const matPct = approvedMats.length
                    ? Math.round(((en.completedMaterialIds || []).length / approvedMats.length) * 100)
                    : 0;
                  const sub = (en.assignmentSubmissions || [])[0];
                  const cert = (db.certificateRequests || []).find(
                    (r) => r.studentEmail === en.studentEmail && r.courseId === en.courseId
                  );

                  return (
                    <tr key={`${en.studentEmail}-${en.courseId}`}>
                      <td>
                        <strong>{student.name}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{en.studentEmail}</div>
                      </td>
                      <td>
                        <strong>{course.title}</strong>
                      </td>
                      <td>
                        <div className="progress-track" style={{ marginBottom: 4 }}>
                          <div className="progress-fill" style={{ width: `${matPct}%` }} />
                        </div>
                        <span style={{ fontSize: 12, fontWeight: 600 }}>{matPct}% Completed</span>
                      </td>
                      <td className="text-center">
                        {sub ? (
                          sub.status === 'graded' ? (
                            <span className="badge badge-green">Graded: {sub.grade} pts</span>
                          ) : (
                            <span className="badge badge-amber">Submitted</span>
                          )
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Not Submitted</span>
                        )}
                      </td>
                      <td className="text-center">
                        {en.finalScore !== null && en.finalScore !== undefined ? (
                          <strong style={{ color: en.finalPassed ? 'var(--success)' : 'var(--danger)' }}>
                            {en.finalScore}% ({en.finalPassed ? 'Passed' : 'Needs Retake'})
                          </strong>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Pending Exam</span>
                        )}
                      </td>
                      <td className="text-right">
                        {cert ? (
                          <CertBadge status={cert.status} />
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Not Requested</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="empty-table-state">
                    <div className="empty-box">
                      <p>No student enrollment records found.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Career Internships &amp; Candidate Pipeline</h2>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
              Active job postings, applicant counts, and recruitment statuses.
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateTo('Internships', null, true)}>
            View All Postings
          </button>
        </div>
        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Position Title</th>
                <th className="text-left">Company &amp; Location</th>
                <th className="text-center">Work Mode</th>
                <th className="text-center">Package</th>
                <th className="text-center">Vacancies</th>
                <th className="text-center">Applicants</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {(db.internships || []).length > 0 ? (
                db.internships.map((i) => (
                  <tr key={i.id}>
                    <td>
                      <strong>{i.title}</strong>
                    </td>
                    <td>
                      <div>{i.company}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{i.location || 'Remote'}</div>
                    </td>
                    <td className="text-center">
                      <span className="badge badge-purple">{i.mode || 'Remote'}</span>
                    </td>
                    <td className="text-center">
                      <span className={`badge ${i.stipendType === 'Stipend' ? 'badge-green' : 'badge-amber'}`}>
                        {i.stipendType === 'Stipend' ? i.stipendAmount : 'Non-Stipend'}
                      </span>
                    </td>
                    <td className="text-center">{i.vacancies || 1} Seats</td>
                    <td className="text-center">
                      <strong>{(i.applicants || []).length}</strong> applied
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setInspectInternshipId(i.id)}
                        style={{ fontWeight: 600 }}
                      >
                        View Applicants
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="empty-table-state">
                    <div className="empty-box">
                      <p>No internship postings found.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={Boolean(inspectedInternship)}
        isWide
        title={inspectedInternship ? `Applied Candidates: ${inspectedInternship.title}` : ''}
        onClose={() => setInspectInternshipId(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setInspectInternshipId(null)}>
              Close
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setInspectInternshipId(null);
                navigateTo('Internships', null, true);
              }}
            >
              Manage in Internships Hub
            </button>
          </>
        }
      >
        {inspectedInternship && (
          <div className="table-container">
            <table className="lms-table">
              <thead>
                <tr>
                  <th className="text-left">Candidate</th>
                  <th className="text-left">Education</th>
                  <th className="text-center">Applied Date</th>
                  <th className="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {(inspectedInternship.applicants || []).length > 0 ? (
                  inspectedInternship.applicants.map((a) => (
                    <tr key={a.email}>
                      <td>
                        <strong>{a.name}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {a.email} &middot; {a.phone || 'N/A'}
                        </div>
                      </td>
                      <td>
                        <div>{a.degree || 'Degree'}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{a.college || 'College'}</div>
                      </td>
                      <td className="text-center">{a.appliedAt}</td>
                      <td className="text-center">
                        <span className="badge badge-purple">{a.status || 'Under Review'}</span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="empty-table-state">
                      <div className="empty-box">
                        <p>No candidates have applied for this position yet.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </>
  );
}

function MentorDashboard({ db, currentUser, navigateTo }) {
  const { mutateState } = useLms();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');

  const myCourses = (db.courses || []).filter((c) => c.mentorId === currentUser.email);
  const myCourseIds = myCourses.map((c) => c.id);
  const myEnrollments = (db.enrollments || []).filter((e) => myCourseIds.includes(e.courseId));
  const pendingCerts = (db.certificateRequests || []).filter(
    (r) => myCourseIds.includes(r.courseId) && r.status === 'pending_mentor'
  ).length;

  const handleCreateCourse = async (e) => {
    e.preventDefault();
    await mutateState(
      '/api/courses',
      { method: 'POST', body: { title: title.trim(), category: category.trim(), description: description.trim() } },
      'Course created and submitted for Admin approval.'
    );
    setTitle('');
    setCategory('');
    setDescription('');
    setShowCreateModal(false);
  };

  return (
    <>
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-val">{myCourses.length}</span>
          <span className="stat-label">Active Courses</span>
        </div>
        <div className="stat-card">
          <span className="stat-val">{myEnrollments.length}</span>
          <span className="stat-label">Enrolled Students</span>
        </div>
        <div className="stat-card">
          <span className="stat-val" style={{ color: 'var(--warning)' }}>
            {pendingCerts}
          </span>
          <span className="stat-label">Certificates to Approve</span>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2>My Course Catalog</h2>
          <button type="button" className="btn btn-sm" onClick={() => setShowCreateModal(true)}>
            <IconPlus /> New Course
          </button>
        </div>
        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Course Title</th>
                <th className="text-center">Status</th>
                <th className="text-center">Materials</th>
                <th className="text-center">Assignments</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {myCourses.length > 0 ? (
                myCourses.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.title}</strong>
                    </td>
                    <td className="text-center">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="text-center">
                      {(c.materials || []).length} ({(c.materials || []).filter((m) => m.status === 'approved').length} approved)
                    </td>
                    <td className="text-center">{(c.assignments || []).length}</td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => navigateTo('course_editor', c.id)}
                      >
                        <IconEdit /> Manage
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="empty-table-state">
                    <div className="empty-box">
                      <p>No courses created yet.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={showCreateModal}
        title="Create New Course"
        onClose={() => setShowCreateModal(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowCreateModal(false)}>
              Cancel
            </button>
            <button type="submit" form="dash-add-c-form" className="btn btn-sm">
              Submit Course
            </button>
          </>
        }
      >
        <form id="dash-add-c-form" onSubmit={handleCreateCourse}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label>
              Course Title
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="e.g. Distributed Systems Architecture"
              />
            </label>
            <label>
              Category
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
                placeholder="Backend / DevOps / Frontend"
              />
            </label>
            <label>
              Description
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                placeholder="Explain curriculum outcomes..."
              />
            </label>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
            Note: New courses will stay &quot;pending&quot; until approved by the Admin.
          </p>
        </form>
      </Modal>
    </>
  );
}

function StudentDashboard({ db, currentUser, navigateTo }) {
  const myEnrollments = (db.enrollments || []).filter((e) => e.studentEmail === currentUser.email);
  const myCerts = (db.certificateRequests || []).filter(
    (r) => r.studentEmail === currentUser.email && r.status === 'issued'
  );

  return (
    <>
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-val">{myEnrollments.length}</span>
          <span className="stat-label">Enrolled Courses</span>
        </div>
        <div className="stat-card">
          <span className="stat-val" style={{ color: 'var(--success)' }}>
            {myCerts.length}
          </span>
          <span className="stat-label">Earned Certificates</span>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2>Enrolled Courses</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateTo('Browse Courses', null, true)}>
            Browse More Courses
          </button>
        </div>
        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Course</th>
                <th className="text-left">Materials Done</th>
                <th className="text-center">Assessment</th>
                <th className="text-center">Certificate</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {myEnrollments.length > 0 ? (
                myEnrollments.map((en) => {
                  const course = (db.courses || []).find((c) => c.id === en.courseId);
                  if (!course) return null;
                  const approvedMats = (course.materials || []).filter((m) => m.status === 'approved');
                  const pct = approvedMats.length
                    ? Math.round(((en.completedMaterialIds || []).length / approvedMats.length) * 100)
                    : 0;
                  const cert = (db.certificateRequests || []).find(
                    (r) => r.studentEmail === currentUser.email && r.courseId === en.courseId
                  );

                  return (
                    <tr key={en.courseId}>
                      <td>
                        <strong>{course.title}</strong>
                        <br />
                        <small>{course.mentorName || 'Mentor'}</small>
                      </td>
                      <td>
                        <div className="progress-track" style={{ marginBottom: 4 }}>
                          <div className="progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <strong>{pct}%</strong>
                      </td>
                      <td className="text-center">
                        {en.finalScore !== null && en.finalScore !== undefined ? (
                          <strong style={{ color: en.finalPassed ? 'var(--success)' : 'var(--danger)' }}>
                            {en.finalScore}% ({en.finalPassed ? 'Passed' : 'Failed'})
                          </strong>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Not Taken</span>
                        )}
                      </td>
                      <td className="text-center">
                        {cert ? (
                          <CertBadge status={cert.status} />
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Locked</span>
                        )}
                      </td>
                      <td className="text-right">
                        <button type="button" className="btn btn-sm" onClick={() => navigateTo('course_player', course.id)}>
                          Continue Course
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="empty-table-state">
                    <div className="empty-box">
                      <p>You are not enrolled in any courses yet.</p>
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
