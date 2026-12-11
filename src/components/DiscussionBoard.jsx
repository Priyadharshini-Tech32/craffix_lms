import React, { useState } from 'react';
import { useLms } from '../context/LmsContext';
import { Modal } from './Modal';

export function DiscussionBoard({ course }) {
  const { currentUser, mutateState, showAlert } = useLms();
  const [newText, setNewText] = useState('');
  const [editingPost, setEditingPost] = useState(null);
  const [editText, setEditText] = useState('');

  const discussions = course.discussions || [];

  const handleAdd = async (e) => {
    e.preventDefault();
    const clean = newText.trim();
    if (!clean) return;
    await mutateState(
      `/api/courses/${course.id}/discussions`,
      { method: 'POST', body: { content: clean } },
      'Message posted to Course Discussion.'
    );
    setNewText('');
  };

  const openEdit = (post) => {
    if (post.authorEmail !== currentUser.email && currentUser.role !== 'mentor' && currentUser.role !== 'admin') {
      showAlert('You can only edit your own discussion messages.', 'warning');
      return;
    }
    setEditingPost(post);
    setEditText(post.content || post.text || '');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const clean = editText.trim();
    if (!clean || !editingPost) return;
    await mutateState(
      `/api/courses/${course.id}/discussions/${editingPost.id}`,
      { method: 'PUT', body: { content: clean } },
      'Discussion message updated successfully.'
    );
    setEditingPost(null);
  };

  const handleDelete = async (discId) => {
    if (!window.confirm('Delete this message?')) return;
    await mutateState(
      `/api/courses/${course.id}/discussions/${discId}`,
      { method: 'DELETE' },
      'Message deleted.'
    );
  };

  return (
    <div className="card" style={{ marginTop: 22 }}>
      <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 17 }}>Course Discussion Board</h2>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
            Private classroom forum visible only to this course&apos;s mentor ({course.mentorName || 'Instructor'}) and enrolled students.
          </div>
        </div>
        <span className="badge badge-purple">{discussions.length} Discussions</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 18, maxHeight: 420, overflowY: 'auto', paddingRight: 4 }}>
        {discussions.length > 0 ? (
          discussions.map((d) => {
            const isAuthor = d.authorEmail === currentUser.email;
            const isMentor = d.authorRole === 'mentor';
            const canModify = isAuthor || currentUser.role === 'mentor' || currentUser.role === 'admin';

            return (
              <div
                key={d.id}
                style={{
                  background: isAuthor ? '#F8FAFC' : '#FFFFFF',
                  border: '1px solid var(--line)',
                  borderRadius: 8,
                  padding: '12px 16px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ color: '#0F172A' }}>{d.authorName}</strong>
                    <span className={`badge ${isMentor ? 'badge-purple' : 'badge-blue'}`} style={{ fontSize: 10.5, padding: '2px 7px' }}>
                      {isMentor ? 'Course Mentor' : 'Student'}
                    </span>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {d.createdAt}{' '}
                      {d.updatedAt && <span style={{ fontStyle: 'italic', color: '#64748B' }}>(edited {d.updatedAt})</span>}
                    </span>
                  </div>
                  {canModify && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openEdit(d)}
                        style={{ padding: '2px 8px', fontSize: 11, fontWeight: 600 }}
                      >
                        Edit Text
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(d.id)}
                        style={{ padding: '2px 7px', fontSize: 11 }}
                        title="Delete Message"
                      >
                        &times;
                      </button>
                    </div>
                  )}
                </div>
                <div style={{ fontSize: 13.5, color: '#1E293B', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                  {d.content || d.text || ''}
                </div>
              </div>
            );
          })
        ) : (
          <div style={{ textAlign: 'center', padding: 26, color: 'var(--text-muted)', fontSize: 13, background: '#F8FAFC', border: '1px dashed var(--line)', borderRadius: 8 }}>
            No messages posted in this course discussion yet. Post a question or note below!
          </div>
        )}
      </div>

      <form onSubmit={handleAdd} style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
        <label style={{ fontWeight: 600, fontSize: 13, marginBottom: 6, display: 'block' }}>
          Post Discussion Note / Question:
        </label>
        <div style={{ display: 'flex', gap: 10 }}>
          <textarea
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            required
            placeholder="Type your note, question, or explanation here..."
            style={{
              flex: 1,
              minHeight: 60,
              padding: '10px 12px',
              border: '1px solid var(--line)',
              borderRadius: 6,
              fontFamily: 'inherit',
              fontSize: 13,
              resize: 'vertical',
            }}
          />
          <button className="btn btn-sm" type="submit" style={{ alignSelf: 'flex-end', padding: '10px 16px', fontWeight: 600 }}>
            Post Note
          </button>
        </div>
      </form>

      <Modal
        isOpen={Boolean(editingPost)}
        title="Edit Discussion Message"
        onClose={() => setEditingPost(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingPost(null)}>
              Cancel
            </button>
            <button type="submit" form="edit-disc-form" className="btn btn-sm">
              Save Revisions
            </button>
          </>
        }
      >
        <form id="edit-disc-form" onSubmit={handleSaveEdit}>
          <label style={{ fontWeight: 600, fontSize: 13, display: 'block' }}>
            Edit Text:
            <textarea
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              required
              style={{
                width: '100%',
                minHeight: 120,
                marginTop: 8,
                padding: 10,
                border: '1px solid var(--line)',
                borderRadius: 6,
                fontFamily: 'inherit',
                fontSize: 13,
                resize: 'vertical',
              }}
            />
          </label>
        </form>
      </Modal>
    </div>
  );
}
