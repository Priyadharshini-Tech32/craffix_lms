import React, { useState, useEffect, useRef } from 'react';
import { useLms } from '../../context/LmsContext';
import { Modal } from '../../components/Modal';
import { UpiQrCard } from '../../components/UpiQrCard';
import { formatFileSize, readFileAsDataUrl } from '../../utils/helpers';
import { IconPlus, IconTrash, IconClock } from '../../utils/icons';

function getDefaultWebinarDateTime() {
  const d = new Date();
  d.setDate(d.getDate() + 5);
  d.setHours(18, 0, 0, 0);
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
}

export function WebinarsPage() {
  const { db, mutateState, currentUser, showAlert, setHeaderAction } = useLms();
  const isManager = currentUser.role === 'mentor' || currentUser.role === 'admin';

  const [showHostModal, setShowHostModal] = useState(false);
  const [hostForm, setHostForm] = useState({
    title: '',
    speaker: currentUser.name || '',
    link: '',
    date: getDefaultWebinarDateTime(),
    duration: '60 mins',
    type: 'free',
    seatLimit: '30',
    fee: '',
    upiId: '',
    upiQr: '',
    qrName: '',
  });
  const qrInputRef = useRef(null);

  const [accessWebinarId, setAccessWebinarId] = useState(null);
  const [prebookWebinarId, setPrebookWebinarId] = useState(null);
  const [disclaimerChecked, setDisclaimerChecked] = useState(false);
  const [receiptFile, setReceiptFile] = useState({ name: '', size: '', data: '' });
  const [utrInput, setUtrInput] = useState('');
  const receiptInputRef = useRef(null);

  const [attendeesWebinarId, setAttendeesWebinarId] = useState(null);
  const [receiptViewTarget, setReceiptViewTarget] = useState(null);

  const openHostModal = () => {
    setHostForm({
      title: '',
      speaker: currentUser.name || '',
      link: '',
      date: getDefaultWebinarDateTime(),
      duration: '60 mins',
      type: 'free',
      seatLimit: '30',
      fee: '',
      upiId: '',
      upiQr: '',
      qrName: '',
    });
    setShowHostModal(true);
  };

  useEffect(() => {
    if (isManager) {
      setHeaderAction(
        <button type="button" className="btn btn-sm" onClick={openHostModal}>
          <IconPlus /> Host Webinar
        </button>
      );
    }
    return () => setHeaderAction(null);
  }, [isManager, setHeaderAction]);

  const handleQrUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const data = await readFileAsDataUrl(file);
    setHostForm((p) => ({ ...p, upiQr: data, qrName: file.name }));
  };

  const handleCreateWebinar = async (e) => {
    e.preventDefault();
    const type = hostForm.type;
    await mutateState(
      '/api/webinars',
      {
        method: 'POST',
        body: {
          title: hostForm.title.trim(),
          speaker: hostForm.speaker.trim(),
          date: hostForm.date,
          duration: hostForm.duration.trim(),
          link: hostForm.link.trim(),
          type,
          fee: type === 'paid' ? parseInt(hostForm.fee, 10) || 499 : 0,
          upiId: type === 'paid' ? hostForm.upiId.trim() || 'craffix@okaxis' : '',
          upiQr: hostForm.upiQr || '',
          seatLimit: parseInt(hostForm.seatLimit, 10) || 30,
        },
      },
      'Webinar scheduled successfully.'
    );
    setShowHostModal(false);
  };

  const handleDeleteWebinar = async (id) => {
    if (!window.confirm('Delete webinar?')) return;
    await mutateState(`/api/webinars/${id}`, { method: 'DELETE' }, 'Webinar deleted.');
  };

  const confirmRegisterFree = async (wId) => {
    if (isManager) {
      showAlert('Mentors and Administrators cannot register for webinars as attendees.', 'warning');
      return;
    }
    await mutateState(
      `/api/webinars/${wId}/register-free`,
      { method: 'POST' },
      'Registered for webinar successfully! Live access is unlocked.'
    );
    setAccessWebinarId(null);
  };

  const openPrebookModal = (wId) => {
    if (isManager) {
      showAlert('Mentors and Administrators cannot pre-book webinars as attendees.', 'warning');
      return;
    }
    setDisclaimerChecked(false);
    setReceiptFile({ name: '', size: '', data: '' });
    setUtrInput('');
    setPrebookWebinarId(wId);
  };

  const handleReceiptFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      window.alert('File size exceeds 5MB. Please choose a smaller screenshot.');
      e.target.value = '';
      return;
    }
    const data = await readFileAsDataUrl(file);
    setReceiptFile({
      name: file.name,
      size: formatFileSize(file.size),
      data,
    });
  };

  const submitPaidPrebooking = async (wId) => {
    if (!receiptFile.name) {
      window.alert('Please upload your payment screenshot/receipt to complete pre-booking.');
      return;
    }
    await mutateState(
      `/api/webinars/${wId}/prebook`,
      {
        method: 'POST',
        body: {
          receiptName: receiptFile.name,
          receiptSize: receiptFile.size,
          receiptData: receiptFile.data,
          utr: utrInput.trim() || 'UPI-VERIFIED',
        },
      },
      'Payment screenshot submitted! Your pre-booking is awaiting review by the Admin and Mentor. The joining link will be unlocked once approved.'
    );
    setPrebookWebinarId(null);
  };

  const approvePayment = async (wId, studentEmail, stuName) => {
    await mutateState(
      `/api/webinars/${wId}/registrations/approve`,
      { method: 'PATCH', body: { studentEmail } },
      `Payment approved for ${stuName || studentEmail}! Live joining link has been unlocked.`
    );
    setReceiptViewTarget(null);
  };

  const rejectPayment = async (wId, studentEmail) => {
    const reason = window.prompt('Enter reason for payment rejection:', 'Payment screenshot illegible or transaction unverified');
    if (reason === null) return;
    await mutateState(
      `/api/webinars/${wId}/registrations/reject`,
      { method: 'PATCH', body: { studentEmail, reason } },
      'Payment registration rejected.',
      'danger'
    );
    setReceiptViewTarget(null);
  };

  const copyUpi = (text) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => showAlert(`UPI ID copied: ${text}`, 'success'))
        .catch(() => window.alert(`UPI ID: ${text}`));
    } else {
      window.alert(`UPI ID: ${text}`);
    }
  };

  const accessWebinar = (db.webinars || []).find((w) => w.id === accessWebinarId);
  const prebookWebinar = (db.webinars || []).find((w) => w.id === prebookWebinarId);
  const attendeesWebinar = (db.webinars || []).find((w) => w.id === attendeesWebinarId);
  const receiptWebinar = receiptViewTarget ? (db.webinars || []).find((w) => w.id === receiptViewTarget.webinarId) : null;
  const receiptReg = receiptWebinar
    ? (receiptWebinar.registrations || []).find(
        (r) => r.email === receiptViewTarget.email || r.studentEmail === receiptViewTarget.email
      )
    : null;

  return (
    <>
      <div className="card">
        <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Live Masterclasses &amp; Webinars</h2>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
              Scheduled interactive sessions, masterclasses, and technical workshops.
            </div>
          </div>
          {isManager && (
            <button type="button" className="btn btn-sm" onClick={openHostModal}>
              Host Live Webinar
            </button>
          )}
        </div>

        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Webinar Title &amp; Topic</th>
                <th className="text-left">Speaker / Host</th>
                <th className="text-center">Session Date &amp; Duration</th>
                <th className="text-center">Pricing</th>
                <th className="text-center">Seats</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {(db.webinars || []).length > 0 ? (
                db.webinars.map((w) => {
                  const booked = (w.registeredUsers || []).length;
                  const available = Math.max(0, w.seatLimit - booked);
                  const isRegistered = (w.registeredUsers || []).includes(currentUser.email);
                  const myReg = (w.registrations || []).find((r) => r.email === currentUser.email);
                  const isApproved = isRegistered || myReg?.status === 'confirmed';
                  const isPendingReview = myReg?.status === 'pending_approval';
                  const isRejected = myReg?.status === 'rejected';
                  const isFull = available === 0 && !isApproved;
                  const isPaid = w.type === 'paid';
                  const hostUser = (db.users || []).find((u) => u.email === w.mentorEmail);
                  const hostLi = hostUser?.linkedin || (currentUser.email === w.mentorEmail ? currentUser.linkedin : null);

                  return (
                    <tr key={w.id}>
                      <td>
                        <strong>{w.title}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{w.duration} duration</div>
                      </td>
                      <td>
                        <div>
                          <strong>{w.speaker}</strong>
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{w.mentorEmail || ''}</div>
                        {hostLi && (
                          <div style={{ marginTop: 2 }}>
                            <a href={hostLi} target="_blank" rel="noreferrer" style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>
                              LinkedIn &#8599;
                            </a>
                          </div>
                        )}
                      </td>
                      <td className="text-center" style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>
                        <div>{w.date}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{w.duration}</div>
                      </td>
                      <td className="text-center">
                        <span className={`badge ${isPaid ? 'badge-purple' : 'badge-green'}`}>
                          {isPaid ? `Paid (₹${w.fee})` : 'Free Webinar'}
                        </span>
                      </td>
                      <td className="text-center" style={{ whiteSpace: 'nowrap' }}>
                        <strong>
                          {booked} / {w.seatLimit}
                        </strong>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{available > 0 ? `${available} left` : 'Sold Out'}</div>
                      </td>
                      <td className="text-right" style={{ whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center', justifyContent: 'flex-end' }}>
                          {isManager ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setAccessWebinarId(w.id)}
                                style={{ fontWeight: 600 }}
                              >
                                {currentUser.role === 'admin' ? 'Inspect & Details' : 'View Session'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setAttendeesWebinarId(w.id)}
                                style={{ padding: '4px 10px', fontSize: 12, fontWeight: 600 }}
                              >
                                Attendees ({booked})
                              </button>
                              {(currentUser.role === 'admin' || w.mentorEmail === currentUser.email) && (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleDeleteWebinar(w.id)}
                                  title="Delete Webinar"
                                  style={{ padding: '4px 8px' }}
                                >
                                  <IconTrash />
                                </button>
                              )}
                            </>
                          ) : (
                            <>
                              {isApproved ? (
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => setAccessWebinarId(w.id)}
                                  style={{ background: '#059669', color: '#FFFFFF', fontWeight: 600 }}
                                >
                                  Access Session &rarr;
                                </button>
                              ) : isPendingReview ? (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => setAccessWebinarId(w.id)}
                                  style={{ background: '#FEF3C7', color: '#92400E', border: '1px solid #FCD34D', fontWeight: 600 }}
                                >
                                  Awaiting Review
                                </button>
                              ) : isRejected ? (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => setAccessWebinarId(w.id)}
                                  style={{ fontWeight: 600 }}
                                >
                                  Payment Rejected
                                </button>
                              ) : isFull ? (
                                <button type="button" className="btn btn-secondary btn-sm" disabled style={{ opacity: 0.65 }}>
                                  Seat Limit Full
                                </button>
                              ) : isPaid ? (
                                <button type="button" className="btn btn-sm" onClick={() => openPrebookModal(w.id)} style={{ fontWeight: 600 }}>
                                  Pre-Book (₹{w.fee})
                                </button>
                              ) : (
                                <button type="button" className="btn btn-sm" onClick={() => confirmRegisterFree(w.id)} style={{ fontWeight: 600 }}>
                                  Register Free
                                </button>
                              )}
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAccessWebinarId(w.id)} style={{ fontWeight: 600 }}>
                                View
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="empty-table-state">
                    <div className="empty-box" style={{ padding: 30 }}>
                      <p>No upcoming live masterclasses scheduled at this time.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Host Live Webinar Modal */}
      <Modal
        isOpen={showHostModal}
        isWide
        title="Host Live Webinar"
        onClose={() => setShowHostModal(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowHostModal(false)}>
              Cancel
            </button>
            <button type="submit" form="add-w-form" className="btn btn-sm">
              Schedule Webinar
            </button>
          </>
        }
      >
        <form id="add-w-form" onSubmit={handleCreateWebinar}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label>
              Webinar Title *
              <input
                type="text"
                value={hostForm.title}
                onChange={(e) => setHostForm((p) => ({ ...p, title: e.target.value }))}
                required
                placeholder="e.g. Full Stack System Design Masterclass"
              />
            </label>
            <div className="form-grid-2">
              <label>
                Speaker / Host Name *
                <input type="text" value={hostForm.speaker} onChange={(e) => setHostForm((p) => ({ ...p, speaker: e.target.value }))} required />
              </label>
              <label>
                Meeting URL (Zoom / Google Meet) *
                <input
                  type="url"
                  value={hostForm.link}
                  onChange={(e) => setHostForm((p) => ({ ...p, link: e.target.value }))}
                  required
                  placeholder="https://meet.google.com/xyz-abcd-efg"
                />
              </label>
            </div>
            <div className="form-grid-2">
              <label>
                Date &amp; Time *
                <input type="datetime-local" value={hostForm.date} onChange={(e) => setHostForm((p) => ({ ...p, date: e.target.value }))} required />
              </label>
              <label>
                Duration *
                <input type="text" value={hostForm.duration} onChange={(e) => setHostForm((p) => ({ ...p, duration: e.target.value }))} required />
              </label>
            </div>
            <div className="form-grid-2">
              <label>
                Webinar Pricing Type *
                <select value={hostForm.type} onChange={(e) => setHostForm((p) => ({ ...p, type: e.target.value }))}>
                  <option value="free">Free Webinar</option>
                  <option value="paid">Paid Webinar</option>
                </select>
              </label>
              <label>
                Seat Limit *
                <input type="number" min="5" value={hostForm.seatLimit} onChange={(e) => setHostForm((p) => ({ ...p, seatLimit: e.target.value }))} required />
              </label>
            </div>

            {hostForm.type === 'paid' && (
              <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--accent)' }}>Paid Webinar Payment &amp; Scanner Settings</div>
                <div className="form-grid-2">
                  <label>
                    Registration Fee (₹ INR) *
                    <input type="number" min="1" value={hostForm.fee} onChange={(e) => setHostForm((p) => ({ ...p, fee: e.target.value }))} placeholder="e.g. 499" />
                  </label>
                  <label>
                    Mentor UPI ID *
                    <input
                      type="text"
                      value={hostForm.upiId}
                      onChange={(e) => setHostForm((p) => ({ ...p, upiId: e.target.value }))}
                      placeholder="e.g. mentor@upi or 9876543210@paytm"
                    />
                  </label>
                </div>
                <div>
                  <label style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}>
                    Upload UPI Scanner / QR Code Image (Optional)
                  </label>
                  <div className="file-upload-box" onClick={() => qrInputRef.current?.click()}>
                    <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--accent)' }}>
                      {hostForm.qrName ? `Attached: ${hostForm.qrName}` : 'Click to upload your GPay / PhonePe / Paytm scanner QR image'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      If omitted, Craffix will automatically generate an authentic UPI QR scanner code for your UPI ID!
                    </div>
                    <input ref={qrInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleQrUpload} />
                    {hostForm.upiQr && (
                      <div style={{ marginTop: 6, fontSize: 12, fontWeight: 600, color: '#059669' }}>QR Scanner image uploaded</div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* Pre-Book Paid Webinar Modal */}
      <Modal
        isOpen={Boolean(prebookWebinar)}
        isWide
        title={prebookWebinar ? `Pre-Book Paid Webinar: ${prebookWebinar.title}` : ''}
        onClose={() => setPrebookWebinarId(null)}
        footer={
          prebookWebinar && (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPrebookWebinarId(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!(disclaimerChecked && receiptFile.name)}
                style={!disclaimerChecked || !receiptFile.name ? undefined : { background: '#059669' }}
                onClick={() => submitPaidPrebooking(prebookWebinar.id)}
              >
                Submit Payment &amp; Pre-Book Seat
              </button>
            </>
          )
        }
      >
        {prebookWebinar && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: '12px 16px', fontSize: 13 }}>
              <div style={{ fontWeight: 700, fontSize: 15, color: '#0F172A', marginBottom: 4 }}>{prebookWebinar.title}</div>
              <div style={{ color: 'var(--text-muted)' }}>
                Speaker: <strong>{prebookWebinar.speaker}</strong> &nbsp;&middot;&nbsp; Date: <strong>{prebookWebinar.date}</strong> (
                {prebookWebinar.duration}) &nbsp;&middot;&nbsp; Registration Fee:{' '}
                <strong style={{ color: '#059669', fontSize: 14 }}>₹{prebookWebinar.fee}.00</strong>
              </div>
            </div>

            <div style={{ background: '#FFFBEB', border: '1px solid #FCD34D', borderRadius: 6, padding: '10px 14px' }}>
              <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10, cursor: 'pointer', margin: 0 }}>
                <input
                  type="checkbox"
                  checked={disclaimerChecked}
                  onChange={(e) => setDisclaimerChecked(e.target.checked)}
                  style={{ width: 17, height: 17, cursor: 'pointer' }}
                />
                <span style={{ fontSize: 13, fontWeight: 600, color: '#92400E' }}>Payment Disclaimer: No refunds once paid.</span>
              </label>
            </div>

            {disclaimerChecked && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, borderTop: '1px solid var(--line)', paddingTop: 14 }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    Total Amount Payable
                  </div>
                  <div style={{ fontSize: 26, fontWeight: 800, color: '#059669', margin: '2px 0 10px' }}>₹{prebookWebinar.fee}.00</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 14 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Mentor UPI ID:</span>
                    <code style={{ background: '#F1F5F9', padding: '4px 10px', borderRadius: 6, fontSize: 13.5, fontWeight: 700, color: '#0F172A', border: '1px solid #E2E8F0' }}>
                      {prebookWebinar.upiId || 'craffix@okaxis'}
                    </code>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => copyUpi(prebookWebinar.upiId || 'craffix@okaxis')}
                      style={{ padding: '3px 8px', fontSize: 11.5 }}
                    >
                      Copy
                    </button>
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <UpiQrCard upiQr={prebookWebinar.upiQr} />
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Scan using any UPI App (Google Pay, PhonePe, Paytm, BHIM) on your mobile device.
                  </div>
                </div>

                <div style={{ borderTop: '1px dashed var(--line)', paddingTop: 14 }}>
                  <label style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
                    Upload Payment Receipt / Transaction Screenshot *
                  </label>
                  <div className="file-upload-box" onClick={() => receiptInputRef.current?.click()}>
                    <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--accent)' }}>
                      {receiptFile.name ? `Selected: ${receiptFile.name}` : 'Click to browse and upload payment screenshot'}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      Accepted formats: JPG, PNG, PDF (Max 5MB)
                    </div>
                    <input ref={receiptInputRef} type="file" accept="image/*,.pdf" style={{ display: 'none' }} onChange={handleReceiptFileSelect} />
                    {receiptFile.name && (
                      <div style={{ marginTop: 6, fontSize: 12, fontWeight: 600, color: '#059669' }}>
                        Screenshot attached: {receiptFile.name} ({receiptFile.size})
                      </div>
                    )}
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <label style={{ fontSize: 12.5 }}>
                      UPI Ref / UTR Transaction ID (Optional)
                      <input type="text" value={utrInput} onChange={(e) => setUtrInput(e.target.value)} placeholder="e.g. 432109876543" />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Webinar Access & Details Modal */}
      <Modal
        isOpen={Boolean(accessWebinar)}
        isWide
        title={accessWebinar ? `Webinar Access: ${accessWebinar.title}` : ''}
        onClose={() => setAccessWebinarId(null)}
        footer={
          <button type="button" className="btn btn-sm" onClick={() => setAccessWebinarId(null)}>
            Close
          </button>
        }
      >
        {accessWebinar && (() => {
          const isPaid = accessWebinar.type === 'paid';
          const myReg = (accessWebinar.registrations || []).find((r) => r.email === currentUser.email);
          const isApproved = (accessWebinar.registeredUsers || []).includes(currentUser.email) || myReg?.status === 'confirmed';
          const isPending = myReg?.status === 'pending_approval';
          const isRejected = myReg?.status === 'rejected';
          const booked = (accessWebinar.registeredUsers || []).length;
          const available = Math.max(0, accessWebinar.seatLimit - booked);
          const hostUser = (db.users || []).find((u) => u.email === accessWebinar.mentorEmail);
          const hostLi = hostUser?.linkedin || (currentUser.email === accessWebinar.mentorEmail ? currentUser.linkedin : null);

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: '14px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <h3 style={{ margin: '0 0 4px', fontSize: 17, color: '#0F172A' }}>{accessWebinar.title}</h3>
                    <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600 }}>
                      Host / Speaker: {accessWebinar.speaker}
                      {hostLi && (
                        <>
                          {' '}
                          &nbsp;&middot;&nbsp;{' '}
                          <a href={hostLi} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'underline' }}>
                            LinkedIn Profile &#8599;
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <span className={`badge ${isPaid ? 'badge-purple' : 'badge-green'}`}>
                      {isPaid ? `Paid (₹${accessWebinar.fee})` : 'Free Webinar'}
                    </span>
                    <span className={`badge ${isApproved ? 'badge-green' : isPending ? 'badge-amber' : 'badge-blue'}`}>
                      {isApproved ? 'Seat Confirmed' : isPending ? 'Review Pending' : `${available} seats left`}
                    </span>
                  </div>
                </div>
                <div className="form-grid-2" style={{ fontSize: 13, marginTop: 10, borderTop: '1px solid var(--line)', paddingTop: 10 }}>
                  <div>
                    <strong style={{ color: 'var(--text-muted)' }}>Session Date:</strong> <div>{accessWebinar.date}</div>
                  </div>
                  <div>
                    <strong style={{ color: 'var(--text-muted)' }}>Duration:</strong> <div>{accessWebinar.duration}</div>
                  </div>
                  <div>
                    <strong style={{ color: 'var(--text-muted)' }}>Attendee Capacity:</strong>{' '}
                    <div>
                      {booked} / {accessWebinar.seatLimit} registered
                    </div>
                  </div>
                  <div>
                    <strong style={{ color: 'var(--text-muted)' }}>Webinar Type:</strong>{' '}
                    <div>{isPaid ? `Paid Masterclass (₹${accessWebinar.fee})` : 'Free Open Webinar'}</div>
                  </div>
                </div>
              </div>

              {isManager ? (
                <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: 18, textAlign: 'center' }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: 6, letterSpacing: '0.05em' }}>
                    {currentUser.role === 'admin' ? 'Super Admin Inspection Mode' : 'Mentor / Host Session Access'}
                  </div>
                  <p style={{ margin: '0 0 14px', fontSize: 13, color: '#334155', lineHeight: 1.5 }}>
                    {currentUser.role === 'admin'
                      ? 'As Administrator, you have full oversight of this webinar. Direct session link is available below; registration is not required for admins.'
                      : 'As a Mentor, you can host sessions, join via the direct meeting link, and inspect enrolled student attendees. Mentors cannot register as student attendees.'}
                  </p>
                  <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                    <a href={accessWebinar.link} target="_blank" rel="noreferrer" className="btn btn-sm" style={{ background: 'var(--accent)', fontWeight: 600, padding: '10px 18px' }}>
                      Direct Meeting Link ({accessWebinar.link})
                    </a>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        const wId = accessWebinar.id;
                        setAccessWebinarId(null);
                        setAttendeesWebinarId(wId);
                      }}
                      style={{ fontWeight: 600, padding: '10px 16px' }}
                    >
                      Inspect Attendees ({(accessWebinar.registrations || []).length} Registered)
                    </button>
                  </div>
                </div>
              ) : isPending ? (
                <div style={{ background: '#FFFBEB', border: '1px solid #FCD34D', borderRadius: 8, padding: 20, textAlign: 'center' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
                    <IconClock />
                  </div>
                  <h4 style={{ margin: '0 0 4px', fontSize: 16, color: '#92400E' }}>Payment Screenshot Submitted &middot; Awaiting Review</h4>
                  <p style={{ margin: '0 0 14px', fontSize: 13, color: '#B45309', lineHeight: 1.5 }}>
                    Your transaction screenshot for <strong>₹{accessWebinar.fee}.00</strong> has been received and is currently under review by the Administrator and Mentor.
                    <br />
                    <strong style={{ color: '#78350F' }}>The live joining link will be unlocked once your payment screenshot is approved.</strong>
                  </p>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setReceiptViewTarget({ webinarId: accessWebinar.id, email: currentUser.email })}
                  >
                    View Submitted Screenshot ({myReg.receiptName})
                  </button>
                  <div style={{ marginTop: 12, fontSize: 11.5, color: '#92400E' }}>
                    UTR / Ref: <code>{myReg.utr || 'Pending'}</code> &nbsp;&middot;&nbsp; Submitted on: {myReg.bookedAt}
                  </div>
                </div>
              ) : isApproved ? (
                <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 8, padding: 18, textAlign: 'center' }}>
                  <h4 style={{ margin: '0 0 4px', fontSize: 16, color: '#065F46' }}>Access Granted &middot; Registration Confirmed</h4>
                  <p style={{ margin: '0 0 14px', fontSize: 13, color: '#047857' }}>
                    {isPaid
                      ? `Payment of ₹${accessWebinar.fee} verified and approved. Your live meeting credentials are live.`
                      : 'You are successfully registered for this free masterclass.'}
                  </p>
                  <a href={accessWebinar.link} target="_blank" rel="noreferrer" className="btn btn-sm btn-full" style={{ background: '#059669', fontWeight: 700, fontSize: 14.5, padding: 12 }}>
                    Join Live Webinar ({accessWebinar.link})
                  </a>
                  {myReg?.receiptName && (
                    <div style={{ marginTop: 12 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setReceiptViewTarget({ webinarId: accessWebinar.id, email: currentUser.email })}
                      >
                        View My Payment Receipt ({myReg.receiptName})
                      </button>
                    </div>
                  )}
                </div>
              ) : isRejected ? (
                <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, padding: 18, textAlign: 'center' }}>
                  <h4 style={{ margin: '0 0 4px', fontSize: 16, color: '#991B1B' }}>Payment Screenshot Rejected</h4>
                  <p style={{ margin: '0 0 14px', fontSize: 13, color: '#B91C1C' }}>
                    {myReg.rejectionReason || 'The uploaded payment screenshot could not be verified by the admin or mentor.'}
                  </p>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      const wId = accessWebinar.id;
                      setAccessWebinarId(null);
                      openPrebookModal(wId);
                    }}
                  >
                    Re-Upload Payment Screenshot
                  </button>
                </div>
              ) : isPaid ? (
                <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, padding: 18, textAlign: 'center' }}>
                  <h4 style={{ margin: '0 0 6px', fontSize: 15.5, color: '#991B1B' }}>Live Meeting Locked: Paid Webinar</h4>
                  <p style={{ margin: '0 0 14px', fontSize: 13, color: '#7F1D1D', lineHeight: 1.5 }}>
                    Access to this live session is restricted exclusively to paid pre-booked participants. Pre-book your seat via UPI and submit your payment screenshot to unlock the live session link upon review.
                  </p>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      const wId = accessWebinar.id;
                      setAccessWebinarId(null);
                      openPrebookModal(wId);
                    }}
                    style={{ fontWeight: 700, padding: '10px 18px' }}
                  >
                    Pre-Book &amp; Pay ₹{accessWebinar.fee} to Unlock
                  </button>
                </div>
              ) : (
                <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 8, padding: 16, textAlign: 'center' }}>
                  <h4 style={{ margin: '0 0 4px', fontSize: 15, color: '#1E40AF' }}>Free Seat Available</h4>
                  <p style={{ margin: '0 0 12px', fontSize: 13, color: '#1D4ED8' }}>
                    Click below to register for free and unlock the live meeting session link instantly.
                  </p>
                  <button type="button" className="btn btn-sm" onClick={() => confirmRegisterFree(accessWebinar.id)} style={{ fontWeight: 700 }}>
                    Register Free (1-Click)
                  </button>
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Attendees & Payment Verification Modal */}
      <Modal
        isOpen={Boolean(attendeesWebinar)}
        isWide
        title={attendeesWebinar ? `Attendees & Payment Verification: ${attendeesWebinar.title}` : ''}
        onClose={() => setAttendeesWebinarId(null)}
        footer={
          <button type="button" className="btn btn-sm" onClick={() => setAttendeesWebinarId(null)}>
            Close
          </button>
        }
      >
        {attendeesWebinar && (() => {
          const registrations =
            attendeesWebinar.registrations ||
            (attendeesWebinar.registeredUsers || []).map((u) => ({ email: u, name: u, type: attendeesWebinar.type }));
          const approvedCount = registrations.filter((r) => r.type === 'free' || r.status === 'confirmed').length;
          const pendingCount = registrations.filter((r) => r.type === 'paid' && r.status === 'pending_approval').length;
          const totalRevenue =
            registrations.filter((r) => r.type === 'paid' && r.status === 'confirmed').length * (attendeesWebinar.fee || 0);

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
                <div>
                  <strong>{attendeesWebinar.title}</strong> &nbsp;&middot;&nbsp; Speaker: {attendeesWebinar.speaker} &nbsp;&middot;&nbsp;{' '}
                  <span className={`badge ${attendeesWebinar.type === 'paid' ? 'badge-purple' : 'badge-green'}`}>
                    {attendeesWebinar.type === 'paid' ? `Paid (₹${attendeesWebinar.fee})` : 'Free'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className="badge badge-purple">{registrations.length} Total Registered</span>
                  <span className="badge badge-green">{approvedCount} Access Active</span>
                  {pendingCount > 0 && <span className="badge badge-amber">{pendingCount} Pending Review</span>}
                  {attendeesWebinar.type === 'paid' && <strong style={{ color: '#059669', marginLeft: 4 }}>Revenue: ₹{totalRevenue}</strong>}
                </div>
              </div>

              <div className="table-container">
                <table className="lms-table">
                  <thead>
                    <tr>
                      <th className="text-left">Student Name &amp; Email</th>
                      <th className="text-center">Pricing</th>
                      <th className="text-center">Pre-Booked Date</th>
                      <th className="text-center">UTR / Ref No.</th>
                      <th className="text-center">Review Status</th>
                      <th className="text-right">Screenshot &amp; Review Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {registrations.length > 0 ? (
                      registrations.map((r) => {
                        const isPaid = r.type === 'paid';
                        return (
                          <tr key={r.email || r.studentEmail}>
                            <td>
                              <strong>{r.name || r.email}</strong>
                              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{r.email}</div>
                            </td>
                            <td className="text-center">
                              <span className={`badge ${isPaid ? 'badge-purple' : 'badge-green'}`}>
                                {isPaid ? `Paid (₹${attendeesWebinar.fee})` : 'Free'}
                              </span>
                            </td>
                            <td className="text-center" style={{ fontSize: 12 }}>
                              {r.bookedAt || '2026-11-15'}
                            </td>
                            <td className="text-center" style={{ fontSize: 12, fontFamily: 'monospace' }}>
                              {r.utr || 'UPI-CONFIRMED'}
                            </td>
                            <td className="text-center">
                              {!isPaid ? (
                                <span className="badge badge-green">Free Access</span>
                              ) : r.status === 'confirmed' ? (
                                <span className="badge badge-green">Approved (Access Active)</span>
                              ) : r.status === 'rejected' ? (
                                <span className="badge badge-red">Rejected</span>
                              ) : (
                                <span className="badge badge-amber">Awaiting Review</span>
                              )}
                            </td>
                            <td className="text-right" style={{ whiteSpace: 'nowrap' }}>
                              {isPaid ? (
                                <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center', justifyContent: 'flex-end' }}>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => setReceiptViewTarget({ webinarId: attendeesWebinar.id, email: r.email || r.studentEmail })}
                                    style={{ padding: '4px 8px', fontSize: 11.5 }}
                                  >
                                    Screenshot
                                  </button>
                                  {r.status !== 'confirmed' && (
                                    <button
                                      type="button"
                                      className="btn btn-success btn-sm"
                                      onClick={() => approvePayment(attendeesWebinar.id, r.email || r.studentEmail, r.name)}
                                      style={{ padding: '4px 8px', fontSize: 11.5 }}
                                    >
                                      Approve
                                    </button>
                                  )}
                                  {r.status !== 'rejected' && (
                                    <button
                                      type="button"
                                      className="btn btn-danger btn-sm"
                                      onClick={() => rejectPayment(attendeesWebinar.id, r.email || r.studentEmail)}
                                      style={{ padding: '4px 8px', fontSize: 11.5 }}
                                    >
                                      Reject
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Free Enrollment</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={6} className="empty-table-state">
                          <div className="empty-box" style={{ padding: 30 }}>
                            <p>No attendees have pre-booked for this session yet.</p>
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

      {/* Receipt Preview Modal */}
      <Modal
        isOpen={Boolean(receiptWebinar && receiptReg)}
        title={receiptReg ? `Payment Receipt: ${receiptReg.name || receiptReg.studentName || receiptReg.email}` : ''}
        onClose={() => setReceiptViewTarget(null)}
        footer={
          receiptWebinar && receiptReg ? (
            isManager ? (
              <>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReceiptViewTarget(null)}>
                  Close
                </button>
                {receiptReg.status !== 'confirmed' && (
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
                    onClick={() => approvePayment(receiptWebinar.id, receiptReg.email || receiptReg.studentEmail, receiptReg.name)}
                  >
                    Approve Payment &amp; Unlock Link
                  </button>
                )}
                {receiptReg.status !== 'rejected' && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => rejectPayment(receiptWebinar.id, receiptReg.email || receiptReg.studentEmail)}
                  >
                    Reject Payment
                  </button>
                )}
              </>
            ) : (
              <button type="button" className="btn btn-sm" onClick={() => setReceiptViewTarget(null)}>
                Close
              </button>
            )
          ) : null
        }
      >
        {receiptWebinar && receiptReg && (
          <div style={{ textAlign: 'center' }}>
            {receiptReg.receiptData && (receiptReg.receiptData.startsWith('data:image') || receiptReg.receiptData.startsWith('/api/uploads/')) ? (
              <img
                src={receiptReg.receiptData}
                alt="Payment receipt"
                style={{ maxWidth: '100%', maxHeight: '60vh', borderRadius: 8, border: '1px solid #CBD5E1', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
              />
            ) : (
              <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: 14, maxWidth: 360, margin: '0 auto', textAlign: 'left', fontSize: 13 }}>
                <div style={{ marginBottom: 6 }}>
                  Webinar: <strong>{receiptWebinar.title}</strong>
                </div>
                <div style={{ marginBottom: 6 }}>
                  Amount: <strong style={{ color: '#059669' }}>₹{receiptWebinar.fee}.00</strong>
                </div>
                <div>
                  UTR / Ref: <code>{receiptReg.utr || 'Pending'}</code>
                </div>
              </div>
            )}
            <div style={{ marginTop: 12, fontSize: 13, color: 'var(--text-muted)' }}>
              Student: <strong>{receiptReg.name || receiptReg.studentName}</strong> ({receiptReg.email || receiptReg.studentEmail}) &nbsp;&middot;&nbsp; Ref:{' '}
              <strong>{receiptReg.utr || 'UPI-VERIFIED'}</strong> &nbsp;&middot;&nbsp; Amount:{' '}
              <strong style={{ color: '#059669' }}>₹{receiptWebinar.fee}.00</strong>
            </div>
            <div style={{ marginTop: 6, fontSize: 13 }}>
              Review Status:{' '}
              <strong>
                {receiptReg.status === 'confirmed' ? (
                  <span style={{ color: '#059669' }}>Approved (Access Active)</span>
                ) : receiptReg.status === 'rejected' ? (
                  <span style={{ color: '#DC2626' }}>Rejected</span>
                ) : (
                  <span style={{ color: '#D97706' }}>Awaiting Review</span>
                )}
              </strong>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
