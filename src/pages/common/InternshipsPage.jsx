import React, { useState, useEffect, useRef } from 'react';
import { useLms } from '../../context/LmsContext';
import { Modal } from '../../components/Modal';
import { isDeadlineExpired, formatFileSize, readFileAsDataUrl } from '../../utils/helpers';
import { IconPlus, IconTrash } from '../../utils/icons';

function getDefaultDeadline() {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().split('T')[0];
}

export function InternshipsPage() {
  const { db, mutateState, currentUser, showAlert, setHeaderAction } = useLms();
  const isAdmin = currentUser.role === 'admin';

  const [adminTab, setAdminTab] = useState('jobs');
  const [studentTab, setStudentTab] = useState('browse');
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState('all');
  const [stipendFilter, setStipendFilter] = useState('all');

  const [jobModal, setJobModal] = useState(null);
  const [jobForm, setJobForm] = useState({
    title: '',
    company: '',
    vacancies: '3',
    mode: 'Remote',
    location: 'Remote',
    stipendType: 'Stipend',
    stipendAmount: '₹15,000 / month',
    deadline: getDefaultDeadline(),
    requirements: '',
    description: '',
  });

  const [detailsJobId, setDetailsJobId] = useState(null);
  const [applicantsJobId, setApplicantsJobId] = useState(null);
  const [dossierTarget, setDossierTarget] = useState(null);

  const [applyJobId, setApplyJobId] = useState(null);
  const [applyForm, setApplyForm] = useState({
    name: currentUser.name || '',
    phone: '',
    college: '',
    degree: '',
    linkedin: currentUser.linkedin || '',
    hackerrank: currentUser.hackerrank || '',
    leetcode: currentUser.leetcode || '',
    coverNote: currentUser.bio || '',
  });
  const [resumeFile, setResumeFile] = useState({ name: '', size: '', data: '' });
  const resumeInputRef = useRef(null);

  const [rejectionModal, setRejectionModal] = useState(null);
  const [interviewModal, setInterviewModal] = useState(null);

  const openAddJob = () => {
    setJobForm({
      title: '',
      company: '',
      vacancies: '',
      mode: 'Remote',
      location: '',
      stipendType: 'Stipend',
      stipendAmount: '',
      deadline: getDefaultDeadline(),
      requirements: '',
      description: '',
    });
    setJobModal({ mode: 'add' });
  };

  const openEditJob = (job) => {
    setJobForm({
      title: job.title || '',
      company: job.company || '',
      vacancies: String(job.vacancies || 2),
      mode: job.mode || 'Remote',
      location: job.location || 'Remote',
      stipendType: job.stipendType || 'Stipend',
      stipendAmount: job.stipendAmount || '₹15,000 / month',
      deadline: job.deadline || getDefaultDeadline(),
      requirements: job.requirements || '',
      description: job.description || '',
    });
    setJobModal({ mode: 'edit', id: job.id });
  };

  useEffect(() => {
    if (isAdmin) {
      setHeaderAction(
        <button type="button" className="btn btn-sm" onClick={openAddJob}>
          <IconPlus /> Post Internship
        </button>
      );
    }
    return () => setHeaderAction(null);
  }, [isAdmin, setHeaderAction]);

  const handleSaveJob = async (e) => {
    e.preventDefault();
    const payload = {
      title: jobForm.title.trim(),
      company: jobForm.company.trim(),
      vacancies: parseInt(jobForm.vacancies, 10) || 1,
      mode: jobForm.mode,
      location: jobForm.location.trim(),
      stipendType: jobForm.stipendType,
      stipendAmount: jobForm.stipendAmount.trim(),
      deadline: jobForm.deadline,
      requirements: jobForm.requirements.trim(),
      description: jobForm.description.trim(),
    };

    if (jobModal.mode === 'add') {
      await mutateState('/api/internships', { method: 'POST', body: payload }, 'Job opening successfully posted!');
    } else {
      await mutateState(`/api/internships/${jobModal.id}`, { method: 'PUT', body: payload }, 'Internship opening updated.');
    }
    setJobModal(null);
  };

  const handleDeleteJob = async (id) => {
    if (!window.confirm('Are you sure you want to delete this internship posting?')) return;
    await mutateState(`/api/internships/${id}`, { method: 'DELETE' }, 'Internship deleted.');
  };

  const openApplyModal = (job) => {
    if (isDeadlineExpired(job.deadline)) {
      showAlert('This internship opening has expired and is no longer accepting applications.', 'danger');
      return;
    }
    setApplyForm({
      name: currentUser.name || '',
      phone: '',
      college: '',
      degree: '',
      linkedin: currentUser.linkedin || '',
      hackerrank: currentUser.hackerrank || '',
      leetcode: currentUser.leetcode || '',
      coverNote: currentUser.bio || '',
    });
    setResumeFile({ name: '', size: '', data: '' });
    setApplyJobId(job.id);
  };

  const handleResumeSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      window.alert('Resume file is too large. Please select a document under 5MB.');
      e.target.value = '';
      return;
    }
    const data = await readFileAsDataUrl(file);
    setResumeFile({
      name: file.name,
      size: formatFileSize(file.size),
      data,
    });
  };

  const handleSubmitApply = async (e) => {
    e.preventDefault();
    const job = (db.internships || []).find((x) => x.id === applyJobId);
    if (!job) return;
    await mutateState(
      `/api/internships/${applyJobId}/apply`,
      {
        method: 'POST',
        body: {
          name: applyForm.name.trim(),
          phone: applyForm.phone.trim(),
          college: applyForm.college.trim(),
          degree: applyForm.degree.trim(),
          linkedin: applyForm.linkedin.trim(),
          hackerrank: applyForm.hackerrank.trim(),
          leetcode: applyForm.leetcode.trim(),
          coverNote: applyForm.coverNote.trim(),
          resumeName: resumeFile.name,
          resumeSize: resumeFile.size,
          resumeData: resumeFile.data,
        },
      },
      `Application submitted successfully for "${job.title}"!`
    );
    setApplyJobId(null);
  };

  const handleStatusChange = async (intId, studentEmail, newStatus) => {
    const job = (db.internships || []).find((x) => x.id === intId);
    const app = job?.applicants?.find((x) => x.email === studentEmail);
    if (!app) return;

    if (newStatus === 'Rejected') {
      setRejectionModal({ intId, email: studentEmail, reason: app.rejectionReason || '' });
    } else if (newStatus === 'Interview Scheduled') {
      setInterviewModal({
        intId,
        email: studentEmail,
        date: app.interviewDate || new Date().toISOString().split('T')[0],
        time: app.interviewTime || '10:00',
        link: app.interviewLink || '',
        notes: app.interviewNotes || '',
      });
    } else {
      await mutateState(
        `/api/internships/${intId}/applicants/status`,
        { method: 'PATCH', body: { studentEmail, status: newStatus } },
        `Status for ${app.name} updated to "${newStatus}"`
      );
    }
  };

  const confirmRejection = async () => {
    if (!rejectionModal) return;
    await mutateState(
      `/api/internships/${rejectionModal.intId}/applicants/status`,
      {
        method: 'PATCH',
        body: {
          studentEmail: rejectionModal.email,
          status: 'Rejected',
          rejectionReason: rejectionModal.reason,
        },
      },
      'Application marked as Rejected with feedback recorded.',
      'info'
    );
    setRejectionModal(null);
  };

  const confirmInterview = async () => {
    if (!interviewModal) return;
    await mutateState(
      `/api/internships/${interviewModal.intId}/applicants/status`,
      {
        method: 'PATCH',
        body: {
          studentEmail: interviewModal.email,
          status: 'Interview Scheduled',
          interviewDate: interviewModal.date,
          interviewTime: interviewModal.time,
          interviewLink: interviewModal.link,
          interviewNotes: interviewModal.notes,
        },
      },
      `Interview scheduled on ${interviewModal.date || 'upcoming date'} at ${interviewModal.time || 'scheduled time'}.`
    );
    setInterviewModal(null);
  };

  const removeApplicant = async (intId, studentEmail) => {
    if (!window.confirm('Are you sure you want to remove this applicant?')) return;
    await mutateState(
      `/api/internships/${intId}/applicants`,
      { method: 'DELETE', body: { studentEmail } },
      'Applicant record removed.',
      'info'
    );
  };

  const viewOrDownloadResume = (intId, studentEmail) => {
    const i = (db.internships || []).find((x) => x.id === intId);
    const a = i?.applicants?.find((x) => x.email === studentEmail);
    if (!a) return;

    if (a.resumeData && (a.resumeData.startsWith('data:') || a.resumeData.startsWith('/api/uploads/'))) {
      const cleanName = a.resumeName || `${(a.name || 'Candidate').replace(/\s+/g, '_')}_Resume.pdf`;
      const link = document.createElement('a');
      link.href = a.resumeData.startsWith('/api/uploads/')
        ? `${a.resumeData}${a.resumeData.includes('?') ? '&' : '?'}download=1&name=${encodeURIComponent(cleanName)}`
        : a.resumeData;
      link.download = cleanName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    const win = window.open('', '_blank');
    if (!win) {
      showAlert('Popup window was blocked by your browser. Please allow popups.', 'danger');
      return;
    }
    win.document.write(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>${a.name} - Resume Profile</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; padding: 40px 20px; max-width: 780px; margin: 0 auto; color: #0F172A; line-height: 1.6; background: #FAFAFA; }
          .card-sheet { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 40px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
          .header { border-bottom: 2px solid #2E1065; padding-bottom: 18px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-start; }
          h1 { margin: 0 0 6px; color: #2E1065; font-size: 26px; font-weight: 700; }
          .meta { color: #64748B; font-size: 13.5px; }
          .section { margin-bottom: 24px; }
          .section-title { font-size: 13.5px; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.08em; border-bottom: 1px solid #E2E8F0; padding-bottom: 6px; margin-bottom: 12px; }
          .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
          .info-label { font-size: 11.5px; color: #64748B; font-weight: 600; text-transform: uppercase; }
          .info-val { font-size: 14px; font-weight: 500; color: #0F172A; margin-top: 2px; }
          .badge { display: inline-block; background: #EFF6FF; color: #2563EB; padding: 4px 12px; border-radius: 12px; font-size: 12px; font-weight: 600; border: 1px solid #BFDBFE; }
          .note-box { background: #F8FAFC; border-left: 3px solid #2E1065; padding: 14px 16px; border-radius: 4px; font-size: 13.5px; color: #334155; }
          .btn-print { background: #2E1065; color: #FFFFFF; border: 0; padding: 9px 18px; border-radius: 6px; font-size: 13px; font-weight: 600; cursor: pointer; }
        </style>
      </head>
      <body>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
          <span style="font-size: 13px; color: #64748B;">Craffix LMS Candidate Dossier</span>
          <button class="btn-print" onclick="window.print()">Print / Save as PDF</button>
        </div>
        <div class="card-sheet">
          <div class="header">
            <div>
              <h1>${a.name}</h1>
              <div class="meta">
                ${a.email} &nbsp;&middot;&nbsp; ${a.phone || '+91 98765 43210'}
                ${a.linkedin ? `&nbsp;&middot;&nbsp; <a href="${a.linkedin}" target="_blank" style="color: #2563EB;">LinkedIn: ${a.linkedin}</a>` : ''}
                ${a.hackerrank ? `&nbsp;&middot;&nbsp; <a href="${a.hackerrank}" target="_blank" style="color: #059669;">HackerRank: ${a.hackerrank}</a>` : ''}
                ${a.leetcode ? `&nbsp;&middot;&nbsp; <a href="${a.leetcode}" target="_blank" style="color: #D97706;">LeetCode: ${a.leetcode}</a>` : ''}
              </div>
            </div>
            <div><span class="badge">${a.status || 'Under Review'}</span></div>
          </div>
          <div class="section">
            <div class="section-title">Academic Background</div>
            <div class="grid-2">
              <div><div class="info-label">College / University</div><div class="info-val">${a.college || 'National Institute of Technology'}</div></div>
              <div><div class="info-label">Degree &amp; Department</div><div class="info-val">${a.degree || 'B.Tech Computer Science (Final Year)'}</div></div>
            </div>
          </div>
          <div class="section">
            <div class="section-title">Application Position Details</div>
            <div class="grid-2">
              <div><div class="info-label">Applied Role / Opening</div><div class="info-val"><strong>${i.title}</strong> (${i.company})</div></div>
              <div><div class="info-label">Date Submitted &amp; Document</div><div class="info-val">${a.appliedAt} &nbsp;&middot;&nbsp; ${a.resumeName || 'Resume.pdf'}</div></div>
            </div>
          </div>
          <div class="section">
            <div class="section-title">Candidate Statement / Pitch</div>
            <div class="note-box">${a.coverNote || 'Dedicated student seeking internship placement to apply skills on real-world projects.'}</div>
          </div>
        </div>
      </body>
      </html>
    `);
    win.document.close();
  };

  const internships = db.internships || [];
  const totalOpenings = internships.length;
  const totalVacancies = internships.reduce((acc, curr) => acc + (Number(curr.vacancies) || 1), 0);
  const totalApplicants = internships.reduce((acc, curr) => acc + (curr.applicants ? curr.applicants.length : 0), 0);
  const shortlistedCount = internships.reduce(
    (acc, curr) =>
      acc +
      (curr.applicants || []).filter(
        (a) => a.status === 'Shortlisted' || a.status === 'Interview Scheduled' || a.status === 'Selected'
      ).length,
    0
  );
  const myApplicationsCount = internships.filter((i) =>
    (i.applicants || []).some((a) => a.email === currentUser.email)
  ).length;

  const allApplicantsList = [];
  internships.forEach((item) => {
    (item.applicants || []).forEach((applicant) => {
      allApplicantsList.push({
        ...applicant,
        internshipId: item.id,
        internshipTitle: item.title,
        company: item.company,
      });
    });
  });
  allApplicantsList.sort((a, b) => new Date(b.appliedAt || 0) - new Date(a.appliedAt || 0));

  const myApplied = [];
  internships.forEach((i) => {
    const a = (i.applicants || []).find((app) => app.email === currentUser.email);
    if (a) myApplied.push({ internship: i, applicant: a });
  });
  myApplied.sort((x, y) => new Date(y.applicant.appliedAt || 0) - new Date(x.applicant.appliedAt || 0));

  const filtered = internships.filter((i) => {
    if (modeFilter !== 'all' && (i.mode || '').toLowerCase() !== modeFilter.toLowerCase()) return false;
    if (stipendFilter === 'stipend' && i.stipendType !== 'Stipend') return false;
    if (stipendFilter === 'non-stipend' && i.stipendType === 'Stipend') return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase().trim();
      const match =
        (i.title || '').toLowerCase().includes(q) ||
        (i.company || '').toLowerCase().includes(q) ||
        (i.location || '').toLowerCase().includes(q) ||
        (i.description || '').toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const detailsJob = internships.find((x) => x.id === detailsJobId);
  const applicantsJob = internships.find((x) => x.id === applicantsJobId);
  const applyJob = internships.find((x) => x.id === applyJobId);
  const dossierJob = dossierTarget ? internships.find((x) => x.id === dossierTarget.intId) : null;
  const dossierApplicant = dossierJob
    ? (dossierJob.applicants || []).find((x) => x.email === dossierTarget.email)
    : null;
  const rejectionJob = rejectionModal ? internships.find((x) => x.id === rejectionModal.intId) : null;
  const rejectionApp = rejectionJob
    ? (rejectionJob.applicants || []).find((x) => x.email === rejectionModal.email)
    : null;
  const interviewJob = interviewModal ? internships.find((x) => x.id === interviewModal.intId) : null;
  const interviewApp = interviewJob
    ? (interviewJob.applicants || []).find((x) => x.email === interviewModal.email)
    : null;

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {isAdmin ? (
          <>
            <div className="stats-grid" style={{ marginBottom: 4 }}>
              <div className="stat-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="stat-label">Job Openings</span>
                  <span className="badge badge-purple" style={{ fontSize: 11, padding: '2px 7px' }}>
                    Recruiting
                  </span>
                </div>
                <div className="stat-val" style={{ margin: '6px 0 2px' }}>
                  {totalOpenings}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Active recruitment posts</div>
              </div>

              <div className="stat-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="stat-label">Total Vacancies</span>
                  <span className="badge badge-blue" style={{ fontSize: 11, padding: '2px 7px' }}>
                    Open Seats
                  </span>
                </div>
                <div className="stat-val" style={{ margin: '6px 0 2px' }}>
                  {totalVacancies}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Available intake capacity</div>
              </div>

              <div className="stat-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="stat-label">Candidate Applications</span>
                  <span className="badge badge-green" style={{ fontSize: 11, padding: '2px 7px' }}>
                    In Review
                  </span>
                </div>
                <div className="stat-val" style={{ margin: '6px 0 2px' }}>
                  {totalApplicants}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Total applicant submissions</div>
              </div>

              <div className="stat-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="stat-label">Shortlisted &amp; Selected</span>
                  <span className="badge badge-amber" style={{ fontSize: 11, padding: '2px 7px' }}>
                    Evaluated
                  </span>
                </div>
                <div className="stat-val" style={{ margin: '6px 0 2px' }}>
                  {shortlistedCount}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Qualified candidates</div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid var(--line)', paddingBottom: 10 }}>
              <button type="button" className={`tab-btn ${adminTab === 'jobs' ? 'active' : ''}`} onClick={() => setAdminTab('jobs')}>
                Job Postings ({totalOpenings})
              </button>
              <button
                type="button"
                className={`tab-btn ${adminTab === 'applicants' ? 'active' : ''}`}
                onClick={() => setAdminTab('applicants')}
              >
                All Applied Candidates ({totalApplicants})
              </button>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid var(--line)', paddingBottom: 10 }}>
            <button
              type="button"
              className={`tab-btn ${studentTab === 'browse' ? 'active' : ''}`}
              onClick={() => setStudentTab('browse')}
            >
              Browse Openings ({totalOpenings})
            </button>
            <button
              type="button"
              className={`tab-btn ${studentTab === 'tracker' ? 'active' : ''}`}
              onClick={() => setStudentTab('tracker')}
            >
              My Applied Jobs &amp; Track Status ({myApplicationsCount})
            </button>
          </div>
        )}
      </div>

      {isAdmin && adminTab === 'applicants' ? (
        <div className="card">
          <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Applied Candidates Master List</h2>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
                Total {allApplicantsList.length} applicant records received across posted internships.
              </div>
            </div>
          </div>

          <div className="table-container">
            <table className="lms-table">
              <thead>
                <tr>
                  <th className="text-left">Candidate</th>
                  <th className="text-left">Applied Role</th>
                  <th className="text-left">Academic</th>
                  <th className="text-center">Applied Date</th>
                  <th className="text-center">Status</th>
                  <th className="text-center">Resume</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {allApplicantsList.length > 0 ? (
                  allApplicantsList.map((a) => (
                    <tr key={`${a.internshipId}-${a.email}`}>
                      <td>
                        <strong>{a.name}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                          {a.email} &nbsp;&middot;&nbsp; {a.phone || 'N/A'}
                        </div>
                        {a.rejectionReason && a.status === 'Rejected' && (
                          <div style={{ fontSize: 11, color: '#DC2626', marginTop: 2 }}>Reason: {a.rejectionReason}</div>
                        )}
                        {a.interviewNotes && a.status === 'Interview Scheduled' && (
                          <div style={{ fontSize: 11, color: '#1D4ED8', marginTop: 2 }}>
                            Interview: {a.interviewDate ? `${a.interviewDate}${a.interviewTime ? ' ' + a.interviewTime : ''} · ` : ''}
                            {a.interviewNotes.length > 55 ? a.interviewNotes.slice(0, 55) + '...' : a.interviewNotes}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0F172A' }}>{a.internshipTitle}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{a.company}</div>
                      </td>
                      <td>
                        <div style={{ fontSize: 12.5, fontWeight: 500 }}>{a.degree || 'Degree'}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{a.college || 'College'}</div>
                      </td>
                      <td className="text-center" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                        {a.appliedAt}
                      </td>
                      <td className="text-center">
                        <select
                          className="status-select"
                          value={a.status || 'Under Review'}
                          onChange={(e) => handleStatusChange(a.internshipId, a.email, e.target.value)}
                        >
                          <option value="Under Review">Under Review</option>
                          <option value="Shortlisted">Shortlisted</option>
                          <option value="Interview Scheduled">Interview Scheduled</option>
                          <option value="Selected">Selected</option>
                          <option value="Rejected">Rejected</option>
                        </select>
                      </td>
                      <td className="text-center">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => viewOrDownloadResume(a.internshipId, a.email)}
                          style={{ padding: '4px 10px', fontSize: 11.5, whiteSpace: 'nowrap' }}
                        >
                          Resume
                        </button>
                      </td>
                      <td className="text-right" style={{ whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setDossierTarget({ intId: a.internshipId, email: a.email })}
                          style={{ padding: '4px 10px', fontSize: 12, fontWeight: 600, marginRight: 6 }}
                        >
                          Dossier
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => removeApplicant(a.internshipId, a.email)}
                          title="Delete application"
                          style={{ padding: '4px 8px' }}
                        >
                          <IconTrash />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="empty-table-state">
                      <div className="empty-box" style={{ padding: '40px 20px' }}>
                        <p>No student applications submitted yet.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : !isAdmin && studentTab === 'tracker' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {myApplied.length > 0 ? (
            myApplied.map(({ internship: i, applicant: a }) => {
              const status = a.status || 'Under Review';
              const step1Class = 'completed';
              let step2Class = 'active';
              let step3Class = '';
              let step4Class = '';
              let step2Subtitle = 'In Progress';
              let step3Subtitle = 'Pending';
              let decisionLabel = 'Final Decision';
              let decisionSubtitle = 'Pending';
              let statusBadgeClass = 'badge-blue';

              if (status === 'Shortlisted') {
                step2Class = 'completed';
                step3Class = 'active';
                step2Subtitle = 'Passed';
                step3Subtitle = 'Shortlisted';
                statusBadgeClass = 'badge-purple';
              } else if (status === 'Interview Scheduled') {
                step2Class = 'completed';
                step3Class = 'active';
                step2Subtitle = 'Passed';
                step3Subtitle = 'Scheduled';
                statusBadgeClass = 'badge-blue';
              } else if (status === 'Selected') {
                step2Class = 'completed';
                step3Class = 'completed';
                step4Class = 'completed';
                step2Subtitle = 'Passed';
                step3Subtitle = 'Completed';
                decisionLabel = 'Offer Accepted';
                decisionSubtitle = 'Selected';
                statusBadgeClass = 'badge-green';
              } else if (status === 'Rejected') {
                step2Class = 'completed';
                step3Class = 'rejected';
                step4Class = 'rejected';
                step2Subtitle = 'Completed';
                step3Subtitle = 'Closed';
                decisionLabel = 'Not Selected';
                decisionSubtitle = a.rejectedAt || 'Rejected';
                statusBadgeClass = 'badge-red';
              }

              return (
                <div key={i.id} className="card" style={{ padding: 20, borderRadius: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                        <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#0F172A' }}>{i.title}</h3>
                        <span className={`badge ${statusBadgeClass}`}>{status}</span>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600 }}>
                        {i.company} &nbsp;&middot;&nbsp;{' '}
                        <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                          {i.location || 'Remote'} &nbsp;&middot;&nbsp; Mode: {i.mode}
                        </span>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: 12.5, color: 'var(--text-muted)' }}>
                      Applied Date: <strong style={{ color: '#0F172A' }}>{a.appliedAt}</strong>
                      <br />
                      Package:{' '}
                      <strong style={{ color: '#059669' }}>{i.stipendType === 'Stipend' ? i.stipendAmount : 'Non-Stipend'}</strong>
                    </div>
                  </div>

                  <div className="tracker-stepper" style={{ margin: '16px 0' }}>
                    <div className={`tracker-step ${step1Class}`}>
                      <div className="tracker-dot">1</div>
                      <div className="tracker-label">Application Submitted</div>
                      <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{a.appliedAt}</div>
                    </div>
                    <div style={{ flex: 1, height: 2, background: step2Class === 'completed' ? '#059669' : step2Class === 'active' ? 'var(--accent)' : '#CBD5E1', alignSelf: 'center', margin: '0 4px' }} />
                    <div className={`tracker-step ${step2Class}`}>
                      <div className="tracker-dot">2</div>
                      <div className="tracker-label">Under Review</div>
                      <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{step2Subtitle}</div>
                    </div>
                    <div style={{ flex: 1, height: 2, background: step3Class === 'completed' ? '#059669' : step3Class === 'rejected' ? '#DC2626' : step3Class === 'active' ? 'var(--accent)' : '#CBD5E1', alignSelf: 'center', margin: '0 4px' }} />
                    <div className={`tracker-step ${step3Class}`}>
                      <div className="tracker-dot">3</div>
                      <div className="tracker-label">Interview / Shortlist</div>
                      <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{step3Subtitle}</div>
                    </div>
                    <div style={{ flex: 1, height: 2, background: step4Class === 'completed' ? '#059669' : step4Class === 'rejected' ? '#DC2626' : '#CBD5E1', alignSelf: 'center', margin: '0 4px' }} />
                    <div className={`tracker-step ${step4Class}`}>
                      <div className="tracker-dot">4</div>
                      <div className="tracker-label">{decisionLabel}</div>
                      <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{decisionSubtitle}</div>
                    </div>
                  </div>

                  {status === 'Rejected' ? (
                    <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, padding: '14px 16px', marginTop: 14 }}>
                      <div style={{ fontWeight: 700, fontSize: 13.5, color: '#991B1B', marginBottom: 4 }}>
                        Application Status: Not Selected / Closed
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: '#7F1D1D', textTransform: 'uppercase', marginTop: 8 }}>
                        Reason &amp; Feedback from Admin / Recruiter:
                      </div>
                      <div style={{ fontSize: 13, color: '#7F1D1D', lineHeight: 1.5, background: '#FFFFFF', border: '1px solid #FCA5A5', borderRadius: 6, padding: '10px 12px', marginTop: 4 }}>
                        {a.rejectionReason ||
                          'The hiring committee reviewed your profile and decided to move forward with applicants whose experience more closely matched the specific opening requirements.'}
                      </div>
                    </div>
                  ) : status === 'Selected' ? (
                    <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 8, padding: '14px 16px', marginTop: 14 }}>
                      <div style={{ fontWeight: 700, fontSize: 13.5, color: '#065F46', marginBottom: 2 }}>
                        Offer Extended: Application Selected!
                      </div>
                      <div style={{ fontSize: 13, color: '#047857', lineHeight: 1.5 }}>
                        Congratulations! You have been selected for this position. The coordinator will contact you directly at{' '}
                        <strong>{a.email}</strong> with next onboarding steps.
                      </div>
                    </div>
                  ) : status === 'Interview Scheduled' ? (
                    <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 8, padding: '14px 16px', marginTop: 14 }}>
                      <div style={{ fontWeight: 700, fontSize: 13.5, color: '#1E40AF', marginBottom: 2 }}>Interview Round Scheduled</div>
                      <div style={{ fontSize: 13, color: '#1D4ED8', lineHeight: 1.5 }}>
                        {a.interviewDate && (
                          <>
                            Date: <strong>{a.interviewDate}</strong>
                          </>
                        )}
                        {a.interviewTime && (
                          <>
                            {' '}
                            &nbsp;&middot;&nbsp; Time: <strong>{a.interviewTime}</strong>
                          </>
                        )}
                        {a.interviewLink && (
                          <>
                            <br />
                            Joining Link / Venue:{' '}
                            <a
                              href={a.interviewLink.startsWith('http') ? a.interviewLink : 'https://' + a.interviewLink}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: '#1E40AF', fontWeight: 600, textDecoration: 'underline' }}
                            >
                              {a.interviewLink} &#8599;
                            </a>
                          </>
                        )}
                      </div>
                      {a.interviewNotes ? (
                        <>
                          <div style={{ fontSize: 12, fontWeight: 600, color: '#1E40AF', textTransform: 'uppercase', marginTop: 8 }}>
                            Interview Notes &amp; Preparation Instructions:
                          </div>
                          <div style={{ fontSize: 13, color: '#1E3A8A', lineHeight: 1.5, background: '#FFFFFF', border: '1px solid #93C5FD', borderRadius: 6, padding: '10px 12px', marginTop: 4, whiteSpace: 'pre-wrap' }}>
                            {a.interviewNotes}
                          </div>
                        </>
                      ) : (
                        <div style={{ fontSize: 12.5, color: '#1D4ED8', marginTop: 4 }}>
                          Your profile has progressed to the interview stage. Please prepare your portfolio and check your email for any additional scheduling instructions.
                        </div>
                      )}
                    </div>
                  ) : status === 'Shortlisted' ? (
                    <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 8, padding: '12px 16px', marginTop: 14 }}>
                      <div style={{ fontWeight: 700, fontSize: 13, color: '#166534' }}>Shortlisted for Evaluation</div>
                      <div style={{ fontSize: 12.5, color: '#15803D', marginTop: 2 }}>
                        Your resume has passed primary review and is queued for candidate interview selection.
                      </div>
                    </div>
                  ) : (
                    <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: '12px 16px', marginTop: 14 }}>
                      <div style={{ fontSize: 13, color: '#475569' }}>
                        Your application has been received and is currently under review by our recruitment team.
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--line)', flexWrap: 'wrap', gap: 10 }}>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      Attached Document: <strong style={{ color: '#0F172A' }}>{a.resumeName || 'Resume.pdf'}</strong> ({a.resumeSize || 'Attached'})
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => viewOrDownloadResume(i.id, currentUser.email)}
                        style={{ fontWeight: 600 }}
                      >
                        Download Resume
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setDossierTarget({ intId: i.id, email: currentUser.email })}
                        style={{ fontWeight: 600 }}
                      >
                        View Dossier
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="card" style={{ textAlign: 'center', padding: '48px 20px' }}>
              <h3 style={{ margin: '0 0 6px', fontSize: 16, color: '#0F172A' }}>No Applied Internships Yet</h3>
              <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--text-muted)' }}>
                You have not applied for any internship openings yet.
              </p>
              <button type="button" className="btn btn-sm" onClick={() => setStudentTab('browse')}>
                Browse Openings
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="card" style={{ padding: '12px 16px', display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <input
                type="text"
                placeholder="Search internships by role, company or location..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', fontSize: 13 }}
              />
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <select value={modeFilter} onChange={(e) => setModeFilter(e.target.value)} style={{ padding: '8px 12px', fontSize: 13 }}>
                <option value="all">All Modes</option>
                <option value="Remote">Remote</option>
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Hybrid">Hybrid</option>
              </select>
              <select value={stipendFilter} onChange={(e) => setStipendFilter(e.target.value)} style={{ padding: '8px 12px', fontSize: 13 }}>
                <option value="all">All Packages</option>
                <option value="stipend">Stipend (Paid)</option>
                <option value="non-stipend">Non-Stipend</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Internship Openings &amp; Job Postings</h2>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>Showing {filtered.length} active opportunities.</div>
            </div>
            {isAdmin && (
              <button type="button" className="btn btn-sm" onClick={openAddJob}>
                Post Job Opening
              </button>
            )}
          </div>

          {filtered.length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: 18 }}>
              {filtered.map((i) => {
                const myApp = (i.applicants || []).find((a) => a.email === currentUser.email);
                const hasApplied = Boolean(myApp);
                const expired = isDeadlineExpired(i.deadline);
                const reqTags = (i.requirements || '')
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);

                return (
                  <div
                    key={i.id}
                    className="card"
                    style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 20, borderRadius: 12, margin: 0, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}
                  >
                    <div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <span className={`badge ${i.stipendType === 'Stipend' ? 'badge-green' : 'badge-amber'}`} style={{ fontSize: 11.5, padding: '3px 10px', borderRadius: 20, fontWeight: 600 }}>
                          {i.stipendType === 'Stipend' ? `Stipend: ${i.stipendAmount}` : 'Non-Stipend'}
                        </span>
                        <span className="badge badge-blue" style={{ fontSize: 11.5, padding: '3px 10px', borderRadius: 20, fontWeight: 600 }}>
                          {i.mode || 'Remote'}
                        </span>
                        <span className="badge badge-purple" style={{ fontSize: 11.5, padding: '3px 10px', borderRadius: 20, fontWeight: 600 }}>
                          {i.vacancies || 1} {Number(i.vacancies) === 1 ? 'Vacancy' : 'Vacancies'}
                        </span>
                      </div>

                      <h3 style={{ margin: '14px 0 4px', fontSize: 17, fontWeight: 700, color: '#0F172A', lineHeight: 1.35 }}>
                        {i.title}
                      </h3>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent)', marginBottom: 12 }}>
                        {i.company} &nbsp;&middot;&nbsp; <span style={{ color: '#64748B', fontWeight: 500 }}>{i.location || 'Remote'}</span>
                      </div>

                      <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.5, margin: '0 0 14px', minHeight: 38 }}>
                        {i.description || 'Full stack internship opportunity with real hands-on projects.'}
                      </p>

                      {reqTags.length > 0 && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
                          {reqTags.map((t, idx) => (
                            <span key={idx} className="badge" style={{ background: '#F8FAFC', color: '#334155', border: '1px solid #E2E8F0', fontSize: 11, padding: '3px 8px', borderRadius: 6, fontWeight: 500 }}>
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTop: '1px solid var(--line)', marginBottom: 14, fontSize: 12.5 }}>
                        <span style={{ fontWeight: 600, color: expired ? '#DC2626' : '#475569' }}>
                          Deadline: {i.deadline} {expired ? '(Expired)' : ''}
                        </span>
                        <span style={{ color: '#64748B', fontWeight: 500 }}>{(i.applicants || []).length} applied</span>
                      </div>

                      {isAdmin ? (
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setApplicantsJobId(i.id)}
                            style={{ flex: 1, fontWeight: 600, padding: '7px 12px' }}
                          >
                            Applied List ({(i.applicants || []).length})
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openEditJob(i)}
                            style={{ padding: '7px 12px', fontWeight: 600 }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeleteJob(i.id)}
                            style={{ padding: '7px 10px' }}
                            title="Delete Opening"
                          >
                            <IconTrash />
                          </button>
                        </div>
                      ) : hasApplied ? (
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setStudentTab('tracker')}
                            style={{ flex: 1, background: '#ECFDF5', color: '#047857', border: '1px solid #A7F3D0', fontWeight: 600, padding: '7px 12px' }}
                          >
                            Applied ({myApp.status || 'Under Review'})
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setDossierTarget({ intId: i.id, email: currentUser.email })}
                            style={{ minWidth: 65, fontWeight: 600, padding: '7px 12px' }}
                          >
                            View
                          </button>
                        </div>
                      ) : expired ? (
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled
                            style={{ flex: 1, opacity: 0.65, cursor: 'not-allowed', background: '#F8FAFC', color: '#64748B', fontWeight: 600, padding: '7px 12px' }}
                          >
                            Expired
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setDetailsJobId(i.id)}
                            style={{ minWidth: 65, fontWeight: 600, padding: '7px 12px' }}
                          >
                            View
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => openApplyModal(i)}
                            style={{ flex: 1, fontWeight: 600, padding: '7px 12px' }}
                          >
                            Apply Now
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setDetailsJobId(i.id)}
                            style={{ minWidth: 65, fontWeight: 600, padding: '7px 12px' }}
                          >
                            View
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="card" style={{ padding: 40, textAlign: 'center' }}>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
                No internship opportunities match your filter criteria.
              </p>
            </div>
          )}
        </>
      )}

      {/* ADD / EDIT INTERNSHIP MODAL */}
      <Modal
        isOpen={Boolean(jobModal)}
        isWide
        title={jobModal?.mode === 'edit' ? 'Edit Internship / Job Opening' : 'Post Internship / Job Opening'}
        onClose={() => setJobModal(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setJobModal(null)}>
              Cancel
            </button>
            <button type="submit" form="job-modal-form" className="btn btn-sm">
              {jobModal?.mode === 'edit' ? 'Save Changes' : 'Post Opening'}
            </button>
          </>
        }
      >
        <form id="job-modal-form" onSubmit={handleSaveJob}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-grid-2">
              <label>
                Job Opening / Role Title *
                <input type="text" value={jobForm.title} onChange={(e) => setJobForm((p) => ({ ...p, title: e.target.value }))} required placeholder="e.g. Frontend Engineering Intern" />
              </label>
              <label>
                Company Name *
                <input type="text" value={jobForm.company} onChange={(e) => setJobForm((p) => ({ ...p, company: e.target.value }))} required placeholder="e.g. Craffix Web Technologies" />
              </label>
            </div>

            <div className="form-grid-3">
              <label>
                Job Vacancy (Seats) *
                <input type="number" min="1" max="100" value={jobForm.vacancies} onChange={(e) => setJobForm((p) => ({ ...p, vacancies: e.target.value }))} required placeholder="e.g. 3" />
              </label>
              <label>
                Work Mode *
                <select value={jobForm.mode} onChange={(e) => setJobForm((p) => ({ ...p, mode: e.target.value }))}>
                  <option value="Remote">Remote</option>
                  <option value="Full-time">Full-time (On-site)</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
              </label>
              <label>
                Location Setting *
                <input type="text" value={jobForm.location} onChange={(e) => setJobForm((p) => ({ ...p, location: e.target.value }))} required placeholder="e.g. Mumbai, India or Remote" />
              </label>
            </div>

            <div className="form-grid-2">
              <label>
                Package Type *
                <select
                  value={jobForm.stipendType}
                  onChange={(e) => {
                    const val = e.target.value;
                    setJobForm((p) => ({
                      ...p,
                      stipendType: val,
                      stipendAmount:
                        val === 'Non-Stipend'
                          ? 'Unpaid / Experience & Certificate'
                          : p.stipendAmount.includes('Unpaid')
                          ? '₹15,000 / month'
                          : p.stipendAmount,
                    }));
                  }}
                >
                  <option value="Stipend">Stipend (Paid Package)</option>
                  <option value="Non-Stipend">Non-Stipend (Unpaid / Experience)</option>
                </select>
              </label>
              <label>
                Stipend Package Amount
                <input
                  type="text"
                  value={jobForm.stipendAmount}
                  onChange={(e) => setJobForm((p) => ({ ...p, stipendAmount: e.target.value }))}
                  disabled={jobForm.stipendType === 'Non-Stipend'}
                  style={jobForm.stipendType === 'Non-Stipend' ? { backgroundColor: '#F1F5F9' } : undefined}
                  placeholder="e.g. ₹15,000 / month or $800/mo"
                />
              </label>
            </div>

            <div className="form-grid-2">
              <label>
                Application Deadline *
                <input type="date" value={jobForm.deadline} onChange={(e) => setJobForm((p) => ({ ...p, deadline: e.target.value }))} required />
              </label>
              <label>
                Key Skills / Requirements
                <input type="text" value={jobForm.requirements} onChange={(e) => setJobForm((p) => ({ ...p, requirements: e.target.value }))} placeholder="e.g. HTML5, CSS3, JavaScript, React, Git" />
              </label>
            </div>

            <label>
              Job Description &amp; Scope *
              <textarea rows={3} value={jobForm.description} onChange={(e) => setJobForm((p) => ({ ...p, description: e.target.value }))} required placeholder="Outline key responsibilities, qualifications, and learning outcomes..." />
            </label>
          </div>
        </form>
      </Modal>

      {/* JOB DETAILS VIEW MODAL */}
      <Modal
        isOpen={Boolean(detailsJob)}
        isWide
        title={detailsJob ? `Job Opening: ${detailsJob.title}` : ''}
        onClose={() => setDetailsJobId(null)}
        footer={
          detailsJob && (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetailsJobId(null)}>
                Close
              </button>
              {!isAdmin && !isDeadlineExpired(detailsJob.deadline) && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    const target = detailsJob;
                    setDetailsJobId(null);
                    openApplyModal(target);
                  }}
                >
                  Apply Now
                </button>
              )}
            </>
          )
        }
      >
        {detailsJob && (() => {
          const expired = isDeadlineExpired(detailsJob.deadline);
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: '14px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                  <div>
                    <h3 style={{ margin: '0 0 4px', fontSize: 17, color: '#0F172A' }}>{detailsJob.title}</h3>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--accent)' }}>
                      {detailsJob.company} &nbsp;&middot;&nbsp; {detailsJob.location || 'Remote'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <span className={`badge ${detailsJob.stipendType === 'Stipend' ? 'badge-green' : 'badge-amber'}`}>
                      {detailsJob.stipendType === 'Stipend' ? detailsJob.stipendAmount : 'Non-Stipend'}
                    </span>
                    <span className="badge badge-purple">{detailsJob.mode}</span>
                  </div>
                </div>
                <div className="form-grid-2" style={{ fontSize: 13, marginTop: 10, borderTop: '1px solid var(--line)', paddingTop: 10 }}>
                  <div>
                    <strong style={{ color: 'var(--text-muted)' }}>Vacancies:</strong> <div>{detailsJob.vacancies} Seats</div>
                  </div>
                  <div>
                    <strong style={{ color: 'var(--text-muted)' }}>Deadline:</strong>{' '}
                    <div>
                      {detailsJob.deadline} {expired ? '(Expired)' : '(Active)'}
                    </div>
                  </div>
                  <div>
                    <strong style={{ color: 'var(--text-muted)' }}>Work Mode:</strong> <div>{detailsJob.mode}</div>
                  </div>
                  <div>
                    <strong style={{ color: 'var(--text-muted)' }}>Location Setting:</strong> <div>{detailsJob.location || 'Remote'}</div>
                  </div>
                </div>
              </div>

              <div>
                <h4 style={{ margin: '0 0 6px', fontSize: 13.5, fontWeight: 700, color: '#0F172A' }}>Required Skills &amp; Qualifications</h4>
                <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.5, background: '#FFFFFF', border: '1px solid var(--line)', borderRadius: 6, padding: '10px 14px' }}>
                  {detailsJob.requirements || 'Web development fundamentals, problem solving, Git'}
                </div>
              </div>

              <div>
                <h4 style={{ margin: '0 0 6px', fontSize: 13.5, fontWeight: 700, color: '#0F172A' }}>Role Description &amp; Responsibilities</h4>
                <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.6, background: '#FFFFFF', border: '1px solid var(--line)', borderRadius: 6, padding: '12px 14px', whiteSpace: 'pre-wrap' }}>
                  {detailsJob.description}
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* STUDENT APPLY MODAL */}
      <Modal
        isOpen={Boolean(applyJob)}
        isWide
        title={applyJob ? `Apply for ${applyJob.title}` : ''}
        onClose={() => setApplyJobId(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setApplyJobId(null)}>
              Cancel
            </button>
            <button type="submit" form="apply-int-form" className="btn btn-sm">
              Submit Application
            </button>
          </>
        }
      >
        {applyJob && (
          <form id="apply-int-form" onSubmit={handleSubmitApply}>
            <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: '12px 14px', marginBottom: 16, fontSize: 13 }}>
              <div style={{ fontWeight: 700, color: '#0F172A', fontSize: 14, marginBottom: 4 }}>
                {applyJob.company} &nbsp;&middot;&nbsp; {applyJob.location || 'Remote'}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                <span className={`badge ${applyJob.stipendType === 'Stipend' ? 'badge-green' : 'badge-amber'}`}>
                  {applyJob.stipendType === 'Stipend' ? applyJob.stipendAmount : 'Non-Stipend'}
                </span>
                <span className="badge badge-purple">Mode: {applyJob.mode}</span>
                <span className="badge" style={{ background: '#FFF', border: '1px solid #CBD5E1' }}>
                  {applyJob.vacancies} {Number(applyJob.vacancies) === 1 ? 'Vacancy' : 'Vacancies'}
                </span>
                <span className="badge badge-blue">Deadline: {applyJob.deadline}</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-grid-2">
                <label>
                  Full Name *
                  <input type="text" value={applyForm.name} onChange={(e) => setApplyForm((p) => ({ ...p, name: e.target.value }))} required placeholder="Your full legal name" />
                </label>
                <label>
                  Email Address *
                  <input type="email" value={currentUser.email || ''} required readOnly style={{ background: '#F1F5F9', color: '#475569' }} />
                </label>
              </div>

              <div className="form-grid-2">
                <label>
                  Phone Number *
                  <input type="tel" value={applyForm.phone} onChange={(e) => setApplyForm((p) => ({ ...p, phone: e.target.value }))} required placeholder="+91 98765 43210" />
                </label>
                <label>
                  College / University Name *
                  <input type="text" value={applyForm.college} onChange={(e) => setApplyForm((p) => ({ ...p, college: e.target.value }))} required placeholder="e.g. National Institute of Technology" />
                </label>
              </div>

              <div className="form-grid-2">
                <label>
                  Degree &amp; Branch / Graduation Year *
                  <input type="text" value={applyForm.degree} onChange={(e) => setApplyForm((p) => ({ ...p, degree: e.target.value }))} required placeholder="e.g. B.Tech Computer Science (2026 Batch)" />
                </label>
                <label>
                  LinkedIn Profile URL
                  <input type="url" value={applyForm.linkedin} onChange={(e) => setApplyForm((p) => ({ ...p, linkedin: e.target.value }))} placeholder="https://linkedin.com/in/username" />
                </label>
              </div>

              <div className="form-grid-2">
                <label>
                  HackerRank Profile URL / Handle
                  <input type="text" value={applyForm.hackerrank} onChange={(e) => setApplyForm((p) => ({ ...p, hackerrank: e.target.value }))} placeholder="https://hackerrank.com/username" />
                </label>
                <label>
                  LeetCode Profile URL / Handle
                  <input type="text" value={applyForm.leetcode} onChange={(e) => setApplyForm((p) => ({ ...p, leetcode: e.target.value }))} placeholder="https://leetcode.com/username" />
                </label>
              </div>

              <label>
                Candidate Bio &amp; Pitch (Cover Note)
                <textarea rows={3} value={applyForm.coverNote} onChange={(e) => setApplyForm((p) => ({ ...p, coverNote: e.target.value }))} placeholder="Briefly highlight your background, practical experience, or enthusiasm for this internship..." />
              </label>

              <div>
                <label style={{ marginBottom: 6 }}>Upload Resume (PDF, DOC, DOCX - Max 5MB) *</label>
                <div className="file-upload-box" onClick={() => resumeInputRef.current?.click()}>
                  <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--accent)' }}>
                    {resumeFile.name ? `Selected: ${resumeFile.name}` : 'Click to select and upload your resume'}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                    Accepted formats: PDF (.pdf), Word (.doc, .docx)
                  </div>
                  <input ref={resumeInputRef} type="file" accept=".pdf,.doc,.docx" style={{ display: 'none' }} onChange={handleResumeSelect} />
                  {resumeFile.name && (
                    <div style={{ marginTop: 8, fontSize: 12.5, fontWeight: 600, color: '#059669' }}>
                      Attached: {resumeFile.name} ({resumeFile.size})
                    </div>
                  )}
                </div>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* ADMIN: APPLIED LIST MODAL FOR SPECIFIC INTERNSHIP */}
      <Modal
        isOpen={Boolean(applicantsJob)}
        isWide
        title={applicantsJob ? `Applied Candidates: ${applicantsJob.title}` : ''}
        onClose={() => setApplicantsJobId(null)}
        footer={
          <button type="button" className="btn btn-sm" onClick={() => setApplicantsJobId(null)}>
            Close
          </button>
        }
      >
        {applicantsJob && (() => {
          const applicants = applicantsJob.applicants || [];
          const expired = isDeadlineExpired(applicantsJob.deadline);
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: '12px 16px', fontSize: 13, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong>{applicantsJob.company}</strong> &nbsp;&middot;&nbsp; {applicantsJob.location || 'Remote'} &nbsp;&middot;&nbsp; Mode:{' '}
                  <strong>{applicantsJob.mode}</strong> &nbsp;&middot;&nbsp;{' '}
                  <span className={`badge ${applicantsJob.stipendType === 'Stipend' ? 'badge-green' : 'badge-amber'}`}>
                    {applicantsJob.stipendType === 'Stipend' ? applicantsJob.stipendAmount : 'Non-Stipend'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className={`badge ${expired ? 'badge-red' : 'badge-blue'}`}>{expired ? 'Expired' : 'Active'}</span>
                  <span className="badge badge-purple">{applicants.length} Total Applied</span> &nbsp;&middot;&nbsp;
                  <span>{applicantsJob.vacancies} Seats</span>
                </div>
              </div>

              <div className="table-container">
                <table className="lms-table">
                  <thead>
                    <tr>
                      <th className="text-left">Candidate Name &amp; Contact</th>
                      <th className="text-left">Education &amp; College</th>
                      <th className="text-center">Applied Date</th>
                      <th className="text-center">Status</th>
                      <th className="text-center">Resume</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applicants.length > 0 ? (
                      applicants.map((a) => (
                        <tr key={a.email}>
                          <td>
                            <strong>{a.name}</strong>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                              {a.email} &nbsp;&middot;&nbsp; {a.phone || 'N/A'}
                            </div>
                          </td>
                          <td>
                            <div style={{ fontSize: 12.5, fontWeight: 500 }}>{a.degree || 'Degree'}</div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{a.college || 'College'}</div>
                          </td>
                          <td className="text-center" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                            {a.appliedAt}
                          </td>
                          <td className="text-center">
                            <select
                              className="status-select"
                              value={a.status || 'Under Review'}
                              onChange={(e) => handleStatusChange(applicantsJob.id, a.email, e.target.value)}
                            >
                              <option value="Under Review">Under Review</option>
                              <option value="Shortlisted">Shortlisted</option>
                              <option value="Interview Scheduled">Interview Scheduled</option>
                              <option value="Selected">Selected</option>
                              <option value="Rejected">Rejected</option>
                            </select>
                          </td>
                          <td className="text-center">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => viewOrDownloadResume(applicantsJob.id, a.email)}
                              style={{ padding: '4px 10px', fontSize: 11.5, whiteSpace: 'nowrap' }}
                            >
                              Resume
                            </button>
                          </td>
                          <td className="text-right" style={{ whiteSpace: 'nowrap' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setDossierTarget({ intId: applicantsJob.id, email: a.email })}
                              style={{ padding: '4px 10px', fontSize: 12, fontWeight: 600, marginRight: 6 }}
                            >
                              View Dossier
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => removeApplicant(applicantsJob.id, a.email)}
                              style={{ padding: '4px 8px' }}
                              title="Delete application"
                            >
                              <IconTrash />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="empty-table-state">
                          <div className="empty-box" style={{ padding: 30 }}>
                            <p>No candidates have applied for this position yet.</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* CANDIDATE DOSSIER MODAL */}
      <Modal
        isOpen={Boolean(dossierJob && dossierApplicant)}
        isWide
        title={dossierApplicant ? `Applicant Dossier: ${dossierApplicant.name}` : ''}
        onClose={() => setDossierTarget(null)}
        footer={
          dossierJob &&
          dossierApplicant && (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDossierTarget(null)}>
                Close
              </button>
              <button type="button" className="btn btn-sm" onClick={() => viewOrDownloadResume(dossierJob.id, dossierApplicant.email)}>
                Download Resume
              </button>
            </>
          )
        }
      >
        {dossierJob && dossierApplicant && (() => {
          const i = dossierJob;
          const a = dossierApplicant;
          const expired = isDeadlineExpired(i.deadline);
          const statusColor =
            a.status === 'Selected'
              ? 'badge-green'
              : a.status === 'Rejected'
              ? 'badge-red'
              : a.status === 'Shortlisted'
              ? 'badge-blue'
              : 'badge-purple';

          const handleUrl = (val, base) => (val.startsWith('http') ? val : base + val);

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <span style={{ fontSize: 15, fontWeight: 700, color: '#0F172A' }}>{i.title}</span>
                  <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                    {' '}
                    &nbsp;&middot;&nbsp; {i.company} &nbsp;&middot;&nbsp; {i.location || 'Remote'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span className={`badge ${expired ? 'badge-red' : 'badge-blue'}`}>{expired ? 'Opening Expired' : 'Active Opening'}</span>
                  <span className={`badge ${statusColor}`}>{a.status || 'Under Review'}</span>
                </div>
              </div>

              <div className="table-container" style={{ border: '1px solid var(--line)', borderRadius: 8, overflow: 'hidden', background: '#FFFFFF' }}>
                <table className="detail-table">
                  <tbody>
                    <tr>
                      <th>Applicant Full Name</th>
                      <td style={{ fontWeight: 700, fontSize: 14.5, color: '#0F172A' }}>{a.name}</td>
                    </tr>
                    <tr>
                      <th>Email Address</th>
                      <td>{a.email}</td>
                    </tr>
                    <tr>
                      <th>Phone Number</th>
                      <td style={{ fontWeight: 500 }}>{a.phone || 'N/A'}</td>
                    </tr>
                    <tr>
                      <th>College / University</th>
                      <td>{a.college || 'N/A'}</td>
                    </tr>
                    <tr>
                      <th>Degree &amp; Branch / Batch</th>
                      <td>{a.degree || 'N/A'}</td>
                    </tr>
                    <tr>
                      <th>LinkedIn Profile</th>
                      <td>
                        {a.linkedin || a.portfolio ? (
                          <a href={a.linkedin || a.portfolio} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                            {a.linkedin || a.portfolio} &#8599;
                          </a>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>Not provided</span>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <th>HackerRank Profile</th>
                      <td>
                        {a.hackerrank ? (
                          <a href={handleUrl(a.hackerrank, 'https://hackerrank.com/')} target="_blank" rel="noreferrer" style={{ color: '#059669', fontWeight: 600 }}>
                            {a.hackerrank} &#8599;
                          </a>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>Not provided</span>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <th>LeetCode Profile</th>
                      <td>
                        {a.leetcode ? (
                          <a href={handleUrl(a.leetcode, 'https://leetcode.com/')} target="_blank" rel="noreferrer" style={{ color: '#D97706', fontWeight: 600 }}>
                            {a.leetcode} &#8599;
                          </a>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>Not provided</span>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <th>Applied Role</th>
                      <td>
                        <strong>{i.title}</strong> ({i.company})
                      </td>
                    </tr>
                    <tr>
                      <th>Package &amp; Work Mode</th>
                      <td>
                        {i.stipendType === 'Stipend' ? i.stipendAmount : 'Non-Stipend'} &nbsp;&middot;&nbsp; Mode: {i.mode} &nbsp;&middot;&nbsp;{' '}
                        {i.location || 'Remote'}
                      </td>
                    </tr>
                    <tr>
                      <th>Submission Date</th>
                      <td>{a.appliedAt}</td>
                    </tr>
                    <tr>
                      <th>Application Status</th>
                      <td>
                        {isAdmin ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <select className="status-select" value={a.status || 'Under Review'} onChange={(e) => handleStatusChange(i.id, a.email, e.target.value)}>
                              <option value="Under Review">Under Review</option>
                              <option value="Shortlisted">Shortlisted</option>
                              <option value="Interview Scheduled">Interview Scheduled</option>
                              <option value="Selected">Selected</option>
                              <option value="Rejected">Rejected</option>
                            </select>
                            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>(Changes saved live)</span>
                          </div>
                        ) : (
                          <span className={`badge ${statusColor}`} style={{ fontSize: 12 }}>
                            {a.status || 'Under Review'}
                          </span>
                        )}
                      </td>
                    </tr>
                    {a.status === 'Rejected' && (
                      <tr style={{ background: '#FEF2F2' }}>
                        <th style={{ color: '#991B1B' }}>Rejection Feedback</th>
                        <td>
                          <div style={{ fontWeight: 600, color: '#991B1B', marginBottom: 4 }}>
                            {a.rejectionReason || 'Skillset mismatch for current project vacancy requirements.'}
                          </div>
                          {isAdmin && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setRejectionModal({ intId: i.id, email: a.email, reason: a.rejectionReason || '' })}
                              style={{ fontSize: 11, padding: '3px 8px', marginTop: 4 }}
                            >
                              Edit Rejection Reason
                            </button>
                          )}
                        </td>
                      </tr>
                    )}
                    {a.status === 'Interview Scheduled' && (
                      <tr style={{ background: '#EFF6FF' }}>
                        <th style={{ color: '#1E40AF' }}>Interview Schedule &amp; Notes</th>
                        <td>
                          <div style={{ fontWeight: 600, color: '#1E40AF', marginBottom: 4 }}>
                            {a.interviewDate && (
                              <>
                                Date: <strong>{a.interviewDate}</strong>
                              </>
                            )}
                            {a.interviewTime && (
                              <>
                                {' '}
                                &nbsp;&middot;&nbsp; Time: <strong>{a.interviewTime}</strong>
                              </>
                            )}
                            {a.interviewLink && (
                              <>
                                <br />
                                Link:{' '}
                                <a
                                  href={a.interviewLink.startsWith('http') ? a.interviewLink : 'https://' + a.interviewLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{ color: '#1E40AF', textDecoration: 'underline' }}
                                >
                                  {a.interviewLink} &#8599;
                                </a>
                              </>
                            )}
                          </div>
                          {a.interviewNotes && <div style={{ color: '#1E3A8A', whiteSpace: 'pre-wrap' }}>{a.interviewNotes}</div>}
                          {isAdmin && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() =>
                                setInterviewModal({
                                  intId: i.id,
                                  email: a.email,
                                  date: a.interviewDate || '',
                                  time: a.interviewTime || '10:00',
                                  link: a.interviewLink || '',
                                  notes: a.interviewNotes || '',
                                })
                              }
                              style={{ fontSize: 11, padding: '3px 8px', marginTop: 6 }}
                            >
                              Edit Interview Details
                            </button>
                          )}
                        </td>
                      </tr>
                    )}
                    <tr>
                      <th>Cover Note / Statement</th>
                      <td style={{ whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{a.coverNote || 'No cover note provided.'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* REJECTION FEEDBACK MODAL */}
      <Modal
        isOpen={Boolean(rejectionModal && rejectionApp)}
        isWide
        title={rejectionApp ? `Rejection Feedback: ${rejectionApp.name}` : ''}
        onClose={() => setRejectionModal(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRejectionModal(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={confirmRejection}>
              Confirm Rejection &amp; Save Feedback
            </button>
          </>
        }
      >
        {rejectionModal && rejectionJob && rejectionApp && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, padding: '12px 16px' }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: '#991B1B', marginBottom: 2 }}>
                Candidate: {rejectionApp.name} ({rejectionApp.email})
              </div>
              <div style={{ fontSize: 12.5, color: '#7F1D1D' }}>
                Opening: <strong>{rejectionJob.title}</strong> at {rejectionJob.company}
              </div>
            </div>
            <div>
              <label style={{ fontWeight: 600, fontSize: 13, marginBottom: 4, display: 'block' }}>
                Constructive Rejection Reason &amp; Feedback for Candidate *
              </label>
              <textarea
                rows={5}
                value={rejectionModal.reason}
                onChange={(e) => setRejectionModal((p) => ({ ...p, reason: e.target.value }))}
                style={{ width: '100%', padding: 10, fontSize: 13, border: '1px solid var(--line)', borderRadius: 6 }}
                placeholder="Explain constructive feedback or why the candidate was not selected..."
              />
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                This feedback will be directly visible to the candidate in their Application Tracker.
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* INTERVIEW SCHEDULE MODAL */}
      <Modal
        isOpen={Boolean(interviewModal && interviewApp)}
        isWide
        title={interviewApp ? `Schedule Interview: ${interviewApp.name}` : ''}
        onClose={() => setInterviewModal(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setInterviewModal(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-sm" onClick={confirmInterview}>
              Schedule Interview &amp; Save Notes
            </button>
          </>
        }
      >
        {interviewModal && interviewJob && interviewApp && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 8, padding: '12px 16px' }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: '#1E40AF', marginBottom: 2 }}>
                Candidate: {interviewApp.name} ({interviewApp.email})
              </div>
              <div style={{ fontSize: 12.5, color: '#1D4ED8' }}>
                Opening: <strong>{interviewJob.title}</strong> at {interviewJob.company} &nbsp;&middot;&nbsp; Degree:{' '}
                {interviewApp.degree || 'N/A'}
              </div>
            </div>

            <div className="form-grid-2">
              <label>
                Interview Date *
                <input type="date" value={interviewModal.date} onChange={(e) => setInterviewModal((p) => ({ ...p, date: e.target.value }))} />
              </label>
              <label>
                Interview Time *
                <input type="time" value={interviewModal.time} onChange={(e) => setInterviewModal((p) => ({ ...p, time: e.target.value }))} />
              </label>
            </div>

            <label>
              Meeting Link / Room / Location
              <input
                type="text"
                placeholder="e.g. https://meet.google.com/abc-defg-hij or Craffix Conference Room 2"
                value={interviewModal.link}
                onChange={(e) => setInterviewModal((p) => ({ ...p, link: e.target.value }))}
              />
            </label>

            <div>
              <label>
                Interview Notes &amp; Agenda Instructions *
                <textarea
                  rows={4}
                  value={interviewModal.notes}
                  onChange={(e) => setInterviewModal((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Provide round details, topics to prepare, interviewer names, or instructions for the candidate..."
                />
              </label>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                These interview notes and scheduling details will be displayed directly in the candidate&apos;s tracker and alerts.
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
