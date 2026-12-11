import React, { useState } from 'react';
import { useLms } from '../../context/LmsContext';
import { Modal } from '../../components/Modal';
import { LessonContentRenderer } from '../../utils/markdown';

export function ApprovalsPage() {
  const { db, mutateState } = useLms();
  const [previewMaterial, setPreviewMaterial] = useState(null);
  const [previewReceipt, setPreviewReceipt] = useState(null);

  const pendingCourses = (db.courses || []).filter((c) => c.status === 'pending');
  const pendingMats = [];
  (db.courses || []).forEach((c) => {
    (c.materials || []).forEach((m) => {
      if (m.status === 'pending') pendingMats.push({ courseId: c.id, courseTitle: c.title, material: m });
    });
  });
  const pendingCerts = (db.certificateRequests || []).filter((r) => r.status === 'pending_admin');

  const pendingWebinarPayments = [];
  (db.webinars || []).forEach((w) => {
    (w.registrations || []).forEach((r) => {
      if (r.type === 'paid' && r.status === 'pending_approval') {
        pendingWebinarPayments.push({
          webinarId: w.id,
          webinarTitle: w.title,
          speaker: w.speaker,
          fee: w.fee,
          email: r.email,
          name: r.name || r.email,
          utr: r.utr,
          bookedAt: r.bookedAt,
          receiptName: r.receiptName,
          reg: r,
          webinar: w,
        });
      }
    });
  });

  const approveCourse = (c) =>
    mutateState(`/api/courses/${c.id}/status`, { method: 'PATCH', body: { status: 'approved' } }, `Course "${c.title}" approved.`);

  const rejectCourse = (id) =>
    mutateState(`/api/courses/${id}/status`, { method: 'PATCH', body: { status: 'rejected' } }, 'Course rejected.', 'danger');

  const approveMaterial = (cId, m) =>
    mutateState(
      `/api/courses/${cId}/materials/${m.id}/status`,
      { method: 'PATCH', body: { status: 'approved' } },
      `Material "${m.title}" approved.`
    );

  const rejectMaterial = (cId, mId) =>
    mutateState(
      `/api/courses/${cId}/materials/${mId}/status`,
      { method: 'PATCH', body: { status: 'rejected' } },
      'Material rejected and removed.',
      'danger'
    );

  const adminIssueCert = (cert) =>
    mutateState(
      `/api/certificates/${cert.id}/admin-issue`,
      { method: 'PATCH' },
      `Certificate for ${cert.studentName} issued successfully!`
    );

  const approveWebinarPayment = async (wId, studentEmail, stuName) => {
    await mutateState(
      `/api/webinars/${wId}/registrations/approve`,
      { method: 'PATCH', body: { studentEmail } },
      `Payment approved for ${stuName || studentEmail}! Live joining link has been unlocked.`
    );
    setPreviewReceipt(null);
  };

  const rejectWebinarPayment = async (wId, studentEmail) => {
    const reason = window.prompt('Enter reason for payment rejection:', 'Payment screenshot illegible or transaction unverified');
    if (reason === null) return;
    await mutateState(
      `/api/webinars/${wId}/registrations/reject`,
      { method: 'PATCH', body: { studentEmail, reason } },
      'Payment registration rejected.',
      'danger'
    );
    setPreviewReceipt(null);
  };

  const getMatBadge = (m) => {
    if (m.type === 'type_content' || m.type === 'text') return <span className="badge badge-purple">TYPED CONTENT</span>;
    if (m.type === 'pdf') return <span className="badge badge-amber">PDF DOC</span>;
    if (m.type === 'text_pdf') return <span className="badge badge-green">CONTENT + PDF</span>;
    if (m.type === 'both') return <span className="badge badge-purple">VIDEO + PDF</span>;
    return <span className="badge badge-blue">VIDEO LECTURE</span>;
  };

  return (
    <>
      <div className="card">
        <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 17 }}>Paid Webinar Payment Reviews ({pendingWebinarPayments.length})</h2>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
              Verify transaction screenshots uploaded by students before releasing live session meeting links.
            </div>
          </div>
        </div>
        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Student Name &amp; Email</th>
                <th className="text-left">Masterclass Webinar</th>
                <th className="text-center">Fee Paid</th>
                <th className="text-center">UTR / Ref No.</th>
                <th className="text-center">Screenshot</th>
                <th className="text-right">Review Actions</th>
              </tr>
            </thead>
            <tbody>
              {pendingWebinarPayments.length > 0 ? (
                pendingWebinarPayments.map((p) => (
                  <tr key={`${p.webinarId}-${p.email}`}>
                    <td>
                      <strong>{p.name}</strong>
                      <br />
                      <small style={{ color: 'var(--text-muted)' }}>{p.email}</small>
                    </td>
                    <td>
                      <strong>{p.webinarTitle}</strong>
                      <br />
                      <small style={{ color: 'var(--text-muted)' }}>Host: {p.speaker}</small>
                    </td>
                    <td className="text-center">
                      <span className="badge badge-purple">₹{p.fee}.00</span>
                    </td>
                    <td className="text-center" style={{ fontSize: 12, fontFamily: 'monospace' }}>
                      {p.utr || 'Pending'}
                    </td>
                    <td className="text-center">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setPreviewReceipt({ webinar: p.webinar, reg: p.reg })}
                        style={{ padding: '4px 10px', fontSize: 11.5 }}
                      >
                        View Screenshot
                      </button>
                    </td>
                    <td className="text-right" style={{ whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-success btn-sm"
                        onClick={() => approveWebinarPayment(p.webinarId, p.email, p.name)}
                        style={{ marginRight: 6 }}
                      >
                        Approve &amp; Unlock
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => rejectWebinarPayment(p.webinarId, p.email)}
                      >
                        Reject
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="empty-table-state">
                    <div className="empty-box">
                      <p>No webinar payments pending review.</p>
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
          <h2>Pending Courses ({pendingCourses.length})</h2>
        </div>
        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Course Title</th>
                <th className="text-left">Mentor</th>
                <th className="text-left">Description</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {pendingCourses.length > 0 ? (
                pendingCourses.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.title}</strong>
                    </td>
                    <td>{c.mentorName || c.mentorId}</td>
                    <td style={{ maxWidth: 320, fontSize: 12.5, color: 'var(--text-muted)' }}>{c.description}</td>
                    <td className="text-right">
                      <button type="button" className="btn btn-success btn-sm" onClick={() => approveCourse(c)} style={{ marginRight: 6 }}>
                        Approve
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => rejectCourse(c.id)}>
                        Reject
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="empty-table-state">
                    <div className="empty-box">
                      <p>No courses pending approval.</p>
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
          <h2>Pending Learning Materials ({pendingMats.length})</h2>
        </div>
        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Course</th>
                <th className="text-left">Material Title</th>
                <th className="text-center">Type</th>
                <th className="text-left">Resource Link</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {pendingMats.length > 0 ? (
                pendingMats.map((pm) => {
                  const m = pm.material;
                  const hasText = Boolean(m.content || m.typedContent);
                  const hasPdf = Boolean(m.pdfData || m.pdfLink || (m.type === 'pdf' && m.link));
                  const hasVid = Boolean(m.link) && m.type !== 'pdf';
                  const rawText = (m.content || m.typedContent || '').trim();
                  const wordCount = rawText ? rawText.split(/\s+/).filter(Boolean).length : 0;
                  const pdfUrl = m.pdfData || m.pdfLink || (m.type === 'pdf' ? m.link : '');

                  return (
                    <tr key={`${pm.courseId}-${m.id}`}>
                      <td>
                        <strong>{pm.courseTitle}</strong>
                      </td>
                      <td>{m.title}</td>
                      <td className="text-center">{getMatBadge(m)}</td>
                      <td>
                        {hasText && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setPreviewMaterial(m)}
                            style={{ padding: '2px 8px', fontSize: 11, marginRight: 4 }}
                          >
                            Read Content ({wordCount} words)
                          </button>
                        )}
                        {hasPdf && (
                          <a href={pdfUrl} target="_blank" rel="noreferrer" className="link" style={{ marginRight: 6 }}>
                            {m.pdfName || 'PDF Document'} &#8599;
                          </a>
                        )}
                        {hasVid && (
                          <a href={m.link} target="_blank" rel="noreferrer" className="link">
                            Video &#8599;
                          </a>
                        )}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => approveMaterial(pm.courseId, m)}
                          style={{ marginRight: 6 }}
                        >
                          Approve
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => rejectMaterial(pm.courseId, m.id)}>
                          Reject
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="empty-table-state">
                    <div className="empty-box">
                      <p>No materials pending approval.</p>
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
          <h2>Certificates Pending Admin Sign-Off ({pendingCerts.length})</h2>
        </div>
        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Student</th>
                <th className="text-left">Course</th>
                <th className="text-center">Score</th>
                <th className="text-left">Mentor Verification</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {pendingCerts.length > 0 ? (
                pendingCerts.map((cert) => (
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
                    <td>Verified by Mentor ({cert.mentorApprovedAt || 'Approved'})</td>
                    <td className="text-right">
                      <button type="button" className="btn btn-success btn-sm" onClick={() => adminIssueCert(cert)}>
                        Approve &amp; Issue
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="empty-table-state">
                    <div className="empty-box">
                      <p>No certificates pending admin approval.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={Boolean(previewMaterial)}
        isWide
        title={previewMaterial ? `Module Content: ${previewMaterial.title}` : ''}
        onClose={() => setPreviewMaterial(null)}
        footer={
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPreviewMaterial(null)}>
            Close
          </button>
        }
      >
        {previewMaterial && (() => {
          const text = previewMaterial.content || previewMaterial.typedContent || '';
          const wordCount = text.trim() ? text.trim().split(/\s+/).filter(Boolean).length : 0;
          const readTime = Math.max(1, Math.ceil(wordCount / 180));
          return (
            <>
              <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--line)', paddingBottom: 10 }}>
                <span className="badge badge-purple" style={{ fontSize: 12, fontWeight: 600 }}>
                  Typed Content
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Reading time: ~{readTime} min read ({wordCount} words)
                </span>
              </div>
              <div style={{ maxHeight: '65vh', overflowY: 'auto', padding: '4px 6px' }}>
                {text ? <LessonContentRenderer text={text} /> : <p style={{ color: 'var(--text-muted)' }}>No typed content available.</p>}
              </div>
            </>
          );
        })()}
      </Modal>

      <Modal
        isOpen={Boolean(previewReceipt)}
        title={previewReceipt ? `Payment Receipt: ${previewReceipt.reg.name || previewReceipt.reg.studentName}` : ''}
        onClose={() => setPreviewReceipt(null)}
        footer={
          previewReceipt && (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPreviewReceipt(null)}>
                Close
              </button>
              {previewReceipt.reg.status !== 'confirmed' && (
                <button
                  type="button"
                  className="btn btn-success btn-sm"
                  onClick={() =>
                    approveWebinarPayment(
                      previewReceipt.webinar.id,
                      previewReceipt.reg.email || previewReceipt.reg.studentEmail,
                      previewReceipt.reg.name || previewReceipt.reg.studentName
                    )
                  }
                >
                  Approve Payment &amp; Unlock Link
                </button>
              )}
              {previewReceipt.reg.status !== 'rejected' && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() =>
                    rejectWebinarPayment(previewReceipt.webinar.id, previewReceipt.reg.email || previewReceipt.reg.studentEmail)
                  }
                >
                  Reject Payment
                </button>
              )}
            </>
          )
        }
      >
        {previewReceipt && (
          <div style={{ textAlign: 'center' }}>
            {previewReceipt.reg.receiptData && (previewReceipt.reg.receiptData.startsWith('data:image') || previewReceipt.reg.receiptData.startsWith('/api/uploads/')) ? (
              <img
                src={previewReceipt.reg.receiptData}
                alt="Payment receipt"
                style={{ maxWidth: '100%', maxHeight: '60vh', borderRadius: 8, border: '1px solid #CBD5E1', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
              />
            ) : (
              <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: 14, maxWidth: 360, margin: '0 auto', textAlign: 'left', fontSize: 13 }}>
                <div style={{ marginBottom: 6 }}>
                  Webinar: <strong>{previewReceipt.webinar.title}</strong>
                </div>
                <div style={{ marginBottom: 6 }}>
                  Amount: <strong style={{ color: '#059669' }}>₹{previewReceipt.webinar.fee}.00</strong>
                </div>
                <div>
                  UTR / Ref: <code>{previewReceipt.reg.utr || 'Pending'}</code>
                </div>
              </div>
            )}
            <div style={{ marginTop: 12, fontSize: 13, color: 'var(--text-muted)' }}>
              Student: <strong>{previewReceipt.reg.name || previewReceipt.reg.studentName}</strong> ({previewReceipt.reg.email || previewReceipt.reg.studentEmail}) &nbsp;&middot;&nbsp; Ref:{' '}
              <strong>{previewReceipt.reg.utr || 'UPI-VERIFIED'}</strong> &nbsp;&middot;&nbsp; Amount:{' '}
              <strong style={{ color: '#059669' }}>₹{previewReceipt.webinar.fee}.00</strong>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
