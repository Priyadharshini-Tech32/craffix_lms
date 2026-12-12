import React, { useState, useRef } from 'react';
import { useLms } from '../../context/LmsContext';
import { Modal } from '../../components/Modal';
import { CertBadge } from '../../components/Badges';

export function CertificatesPage() {
  const { db, currentUser } = useLms();
  const [printCertId, setPrintCertId] = useState(null);
  const printAreaRef = useRef(null);

  const isAdmin = currentUser.role === 'admin';
  const myCerts = isAdmin
    ? db.certificateRequests || []
    : (db.certificateRequests || []).filter((r) => r.studentEmail === currentUser.email);

  const activeCert = (db.certificateRequests || []).find((r) => r.id === printCertId);
  const course = activeCert ? (db.courses || []).find((c) => c.id === activeCert.courseId) : null;
  const mentor =
    (db.users || []).find((u) => u.email === course?.mentorId) || { name: course?.mentorName || 'Faculty Mentor' };
  const admin = (db.users || []).find((u) => u.role === 'admin') || { name: 'Institution Administrator' };

  const printCertWindow = () => {
    const el = printAreaRef.current;
    if (!el) return;
    const w = window.open('', '', 'width=900,height=650');
    if (!w) return;
    w.document.write(`
      <html>
        <head>
          <title>Certificate</title>
          <style>
            body { background: #fff; padding: 30px; display: flex; justify-content: center; font-family: Georgia, serif; }
            .cert-printable { width: 100%; max-width: 780px; border: 10px solid #0F172A; outline: 2px solid #D4AF37; outline-offset: -5px; background: #fff; padding: 36px 40px; text-align: center; color: #1E293B; }
            .cert-printable h2 { font-size: 26px; letter-spacing: 0.15em; text-transform: uppercase; color: #0F172A; margin: 10px 0; }
            .cert-name { font-size: 32px; font-weight: bold; color: #2E1065; border-bottom: 2px solid #CBD5E1; display: inline-block; padding: 4px 32px; margin: 16px 0; }
            .cert-footer-row { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 36px; padding-top: 20px; border-top: 1px dashed #CBD5E1; }
          </style>
        </head>
        <body>${el.outerHTML}</body>
      </html>
    `);
    w.document.close();
    w.focus();
    setTimeout(() => {
      w.print();
      w.close();
    }, 350);
  };

  const downloadPdf = async () => {
    if (!activeCert) return;
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const w = doc.internal.pageSize.getWidth();
    const h = doc.internal.pageSize.getHeight();

    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(10);
    doc.rect(24, 24, w - 48, h - 48);
    doc.setDrawColor(212, 175, 55);
    doc.setLineWidth(2);
    doc.rect(34, 34, w - 68, h - 68);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(100, 116, 139);
    doc.text('CRAFFIX WEB TECHNOLOGIES', w / 2, 95, { align: 'center' });

    doc.setFont('times', 'bold');
    doc.setFontSize(30);
    doc.setTextColor(15, 23, 42);
    doc.text('CERTIFICATE OF COMPLETION', w / 2, 145, { align: 'center' });

    doc.setFont('times', 'italic');
    doc.setFontSize(15);
    doc.setTextColor(100, 116, 139);
    doc.text('This is to certify that', w / 2, 195, { align: 'center' });

    doc.setFont('times', 'bold');
    doc.setFontSize(34);
    doc.setTextColor(46, 16, 101);
    doc.text(activeCert.studentName || 'Student', w / 2, 245, { align: 'center' });

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(1.5);
    doc.line(w / 2 - 160, 258, w / 2 + 160, 258);

    doc.setFont('times', 'normal');
    doc.setFontSize(15);
    doc.setTextColor(51, 65, 85);
    doc.text(
      `has successfully passed the comprehensive assessment with a score of ${activeCert.score}% in the curriculum:`,
      w / 2,
      305,
      { align: 'center' }
    );

    doc.setFont('times', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(15, 23, 42);
    doc.text(activeCert.courseTitle || 'Course', w / 2, 345, { align: 'center' });

    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(1);
    doc.line(90, 460, 250, 460);
    doc.line(w - 250, 460, w - 90, 460);

    doc.setFont('times', 'italic');
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text(mentor.name, 170, 450, { align: 'center' });
    doc.text(admin.name, w - 170, 450, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(100, 116, 139);
    doc.text('Course Mentor', 170, 478, { align: 'center' });
    doc.text('System Administrator', w - 170, 478, { align: 'center' });

    doc.setDrawColor(212, 175, 55);
    doc.setLineWidth(2);
    doc.circle(w / 2, 440, 26);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(212, 175, 55);
    doc.text('SEAL', w / 2, 444, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(`ID: ${activeCert.certId || 'CRX-' + activeCert.id}`, w / 2, 482, { align: 'center' });

    doc.save(`${(activeCert.studentName || 'Certificate').replace(/\s+/g, '_')}_${activeCert.certId || 'CRX'}.pdf`);
  };

  return (
    <>
      <div className="card">
        <div className="card-header">
          <h2>
            {isAdmin ? 'All Issued Certificates' : 'My Verified Certificates'} ({myCerts.length})
          </h2>
        </div>
        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                {isAdmin && (
                  <th className="text-left" style={{ whiteSpace: 'nowrap' }}>
                    Student
                  </th>
                )}
                <th className="text-left" style={{ whiteSpace: 'nowrap' }}>
                  Course
                </th>
                <th className="text-center" style={{ whiteSpace: 'nowrap' }}>
                  Score
                </th>
                <th className="text-center" style={{ whiteSpace: 'nowrap' }}>
                  Approval Stage
                </th>
                <th className="text-center" style={{ whiteSpace: 'nowrap' }}>
                  Certificate ID
                </th>
                <th className="text-right" style={{ whiteSpace: 'nowrap' }}>
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {myCerts.length > 0 ? (
                myCerts.map((cert) => (
                  <tr key={cert.id} style={{ whiteSpace: 'nowrap' }}>
                    {isAdmin && (
                      <td>
                        <strong>{cert.studentName || 'Student'}</strong>
                        <br />
                        <small style={{ color: 'var(--text-muted)' }}>{cert.studentEmail}</small>
                      </td>
                    )}
                    <td>
                      <strong>{cert.courseTitle}</strong>
                    </td>
                    <td className="text-center">
                      <strong style={{ color: 'var(--success)' }}>{cert.score}%</strong>
                    </td>
                    <td className="text-center">
                      <CertBadge status={cert.status} />
                    </td>
                    <td className="text-center">
                      <code>{cert.status === 'issued' ? cert.certId || 'CRX-ISSUED' : 'PENDING'}</code>
                    </td>
                    <td className="text-right">
                      {cert.status === 'issued' ? (
                        <button type="button" className="btn btn-sm" onClick={() => setPrintCertId(cert.id)}>
                          Open &amp; Print
                        </button>
                      ) : (
                        <button type="button" className="btn btn-secondary btn-sm" disabled style={{ opacity: 0.6 }}>
                          Awaiting Approvals
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="empty-table-state">
                    <div className="empty-box">
                      <p>No certificates earned yet.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={Boolean(activeCert)}
        isWide
        title="Certificate of Completion"
        onClose={() => setPrintCertId(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPrintCertId(null)}>
              Close
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={printCertWindow}>
              Print Certificate
            </button>
            <button type="button" className="btn btn-sm" onClick={downloadPdf}>
              Download PDF
            </button>
          </>
        }
      >
        {activeCert && (
          <div ref={printAreaRef} className="cert-printable">
            <div style={{ fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase', color: '#64748B' }}>
              Craffix Web Technologies
            </div>
            <h2>Certificate of Completion</h2>
            <p style={{ fontStyle: 'italic', color: '#64748B' }}>This is to certify that</p>
            <div className="cert-name">{activeCert.studentName}</div>
            <p style={{ fontSize: 14.5, lineHeight: 1.6, maxWidth: 580, margin: '0 auto', color: '#334155' }}>
              has successfully passed the comprehensive assessment with a score of <strong>{activeCert.score}%</strong> in the curriculum:
              <br />
              <strong style={{ fontSize: 17, color: '#0F172A', display: 'inline-block', marginTop: 6 }}>{activeCert.courseTitle}</strong>
            </p>

            <div className="cert-footer-row">
              <div>
                <div style={{ borderBottom: '1px solid #0F172A', width: 140, marginBottom: 4, fontStyle: 'italic' }}>{mentor.name}</div>
                <small>Course Mentor</small>
              </div>
              <div>
                <div style={{ border: '2px solid #D4AF37', borderRadius: '50%', width: 50, height: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 4px', color: '#D4AF37', fontSize: 9, fontWeight: 'bold' }}>
                  SEAL
                </div>
                <small style={{ color: '#64748B' }}>ID: {activeCert.certId || 'CRX-' + activeCert.id}</small>
              </div>
              <div>
                <div style={{ borderBottom: '1px solid #0F172A', width: 140, marginBottom: 4, fontStyle: 'italic' }}>{admin.name}</div>
                <small>System Administrator</small>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
