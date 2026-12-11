import React, { useState, useEffect } from 'react';
import { useLms } from '../../context/LmsContext';
import { Modal } from '../../components/Modal';
import { IconPlus, IconTrash } from '../../utils/icons';

export function MentorsPage() {
  const { db, mutateState, setHeaderAction, setProfileModal } = useLms();
  const [showAdd, setShowAdd] = useState(false);
  const [editingMentor, setEditingMentor] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', expertise: '', linkedin: '' });

  const openAdd = () => {
    setForm({ name: '', email: '', password: '', expertise: '', linkedin: '' });
    setShowAdd(true);
  };

  useEffect(() => {
    setHeaderAction(
      <button type="button" className="btn btn-sm" onClick={openAdd}>
        <IconPlus /> Add Mentor
      </button>
    );
    return () => setHeaderAction(null);
  }, [setHeaderAction]);

  const mentors = (db.users || []).filter((u) => u.role === 'mentor');
  const totalCourses = (db.courses || []).length;
  const totalWebinars = (db.webinars || []).length;

  const openEdit = (m) => {
    setForm({
      name: m.name || '',
      email: m.email || '',
      password: '',
      expertise: m.expertise || '',
      linkedin: m.linkedin || '',
    });
    setEditingMentor(m);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    await mutateState(
      '/api/mentors',
      {
        method: 'POST',
        body: {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          expertise: form.expertise.trim(),
          linkedin: form.linkedin.trim(),
        },
      },
      `Mentor "${form.name.trim()}" added to directory.`
    );
    setShowAdd(false);
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    if (!editingMentor) return;
    await mutateState(
      `/api/mentors/${editingMentor.id}`,
      {
        method: 'PUT',
        body: {
          name: form.name.trim(),
          ...(form.password.trim() ? { password: form.password } : {}),
          expertise: form.expertise.trim(),
          linkedin: form.linkedin.trim(),
        },
      },
      'Mentor profile updated successfully.'
    );
    setEditingMentor(null);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this mentor?')) return;
    await mutateState(`/api/mentors/${id}`, { method: 'DELETE' }, 'Mentor deleted.');
  };

  return (
    <>
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Faculty Mentors</div>
          <div className="stat-val" style={{ margin: '6px 0 2px' }}>
            {mentors.length}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Active subject instructors</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Assigned Courses</div>
          <div className="stat-val" style={{ margin: '6px 0 2px' }}>
            {totalCourses}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Curriculum programs</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Hosted Masterclasses</div>
          <div className="stat-val" style={{ margin: '6px 0 2px' }}>
            {totalWebinars}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Interactive live sessions</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Faculty Status</div>
          <div className="stat-val" style={{ margin: '6px 0 2px', color: '#10B981' }}>
            100% Verified
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Dual-approval authorization</div>
        </div>
      </div>

      <div className="card">
        <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Faculty &amp; Mentor Directory (Admin-Provisioned)</h2>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
              Faculty Mentor credentials (email &amp; password) are provisioned exclusively by the Administrator. Students register via open sign-up.
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={openAdd}>
            <IconPlus /> Add New Mentor
          </button>
        </div>

        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Mentor Details</th>
                <th className="text-left">Specialization / Domain</th>
                <th className="text-center">LinkedIn Profile</th>
                <th className="text-center">Assigned Courses</th>
                <th className="text-center">Webinars</th>
                <th className="text-center">Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {mentors.length > 0 ? (
                mentors.map((m) => {
                  const courses = (db.courses || []).filter((c) => c.mentorId === m.email);
                  const webinars = (db.webinars || []).filter((w) => w.mentorEmail === m.email);
                  const initial = (m.name || 'M').charAt(0).toUpperCase();

                  return (
                    <tr key={m.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#EEF2FF', color: '#4F46E5', fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid #C7D2FE' }}>
                            {initial}
                          </div>
                          <div>
                            <strong>{m.name}</strong>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{m.email}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-purple" style={{ fontSize: 11.5 }}>
                          {m.expertise || 'Software Engineering'}
                        </span>
                      </td>
                      <td className="text-center">
                        {m.linkedin ? (
                          <a
                            href={m.linkedin}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '3px 8px', fontSize: 11.5, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                          >
                            LinkedIn ↗
                          </a>
                        ) : (
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>-</span>
                        )}
                      </td>
                      <td className="text-center">
                        <strong>{courses.length}</strong>
                        {courses.length > 0 && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', margin: '0 auto' }}>
                            {courses.map((c) => c.title).join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="text-center">
                        <strong>{webinars.length}</strong>
                      </td>
                      <td className="text-center">
                        <span className="badge badge-green" style={{ fontSize: 11 }}>
                          Active
                        </span>
                      </td>
                      <td className="text-right" style={{ whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: 6, justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setProfileModal({ type: 'mentor', idOrEmail: m.id })}
                            style={{ fontWeight: 600, padding: '4px 10px' }}
                          >
                            Profile
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openEdit(m)}
                            style={{ padding: '4px 10px' }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDelete(m.id)}
                            style={{ padding: '4px 8px' }}
                            title="Delete Mentor"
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
                  <td colSpan={7} className="empty-table-state">
                    <div className="empty-box">
                      <p>No mentors found.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={showAdd}
        title="Add New Mentor"
        onClose={() => setShowAdd(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAdd(false)}>
              Cancel
            </button>
            <button type="submit" form="add-m-form" className="btn btn-sm">
              Save Mentor
            </button>
          </>
        }
      >
        <form id="add-m-form" onSubmit={handleAdd}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label>
              Full Name
              <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="Dr. Jane Smith" />
            </label>
            <label>
              Email Address
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required placeholder="mentor@domain.com" />
            </label>
            <label>
              Password
              <input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required placeholder="Set temporary password" />
            </label>
            <label>
              Specialization / Domain
              <input type="text" value={form.expertise} onChange={(e) => setForm({ ...form, expertise: e.target.value })} required placeholder="Full Stack Web Architecture" />
            </label>
            <label>
              LinkedIn Profile URL
              <input type="url" value={form.linkedin} onChange={(e) => setForm({ ...form, linkedin: e.target.value })} placeholder="https://linkedin.com/in/mentor-profile" />
            </label>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(editingMentor)}
        title="Edit Mentor"
        onClose={() => setEditingMentor(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingMentor(null)}>
              Cancel
            </button>
            <button type="submit" form="edit-m-form" className="btn btn-sm">
              Save Changes
            </button>
          </>
        }
      >
        <form id="edit-m-form" onSubmit={handleEdit}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label>
              Full Name
              <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </label>
            <label>
              Email (Read-only)
              <input type="email" value={form.email} disabled />
            </label>
            <label>
              New Password (Optional)
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Leave blank to keep existing password"
              />
            </label>
            <label>
              Specialization / Domain
              <input type="text" value={form.expertise} onChange={(e) => setForm({ ...form, expertise: e.target.value })} required />
            </label>
            <label>
              LinkedIn Profile URL
              <input type="url" value={form.linkedin} onChange={(e) => setForm({ ...form, linkedin: e.target.value })} placeholder="https://linkedin.com/in/..." />
            </label>
          </div>
        </form>
      </Modal>
    </>
  );
}
