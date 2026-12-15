import React, { useState } from 'react';
import { useLms } from '../context/LmsContext';
import { Modal } from './Modal';

function getAuthorRoleMeta(role) {
  if (role === 'mentor') return { label: 'Course Mentor', badgeClass: 'badge-purple' };
  if (role === 'admin') return { label: 'Admin', badgeClass: 'badge-amber' };
  return { label: 'Student', badgeClass: 'badge-blue' };
}

export function DiscussionBoard({ course }) {
  const { currentUser, mutateState, showAlert } = useLms();
  const [newText, setNewText] = useState('');
  const [replyingToId, setReplyingToId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [editingTarget, setEditingTarget] = useState(null);
  const [editText, setEditText] = useState('');

  const discussions = course.discussions || [];
  const totalReplies = discussions.reduce((sum, d) => sum + (d.replies?.length || 0), 0);

  const canModifyEntry = (entry) =>
    entry.authorEmail === currentUser.email || currentUser.role === 'mentor' || currentUser.role === 'admin';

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

  const openReply = (postId, mentionName = '') => {
    if (!mentionName && replyingToId === postId) {
      setReplyingToId(null);
      setReplyText('');
      return;
    }
    setReplyingToId(postId);
    setReplyText(mentionName ? `@${mentionName} ` : '');
  };

  const handleAddReply = async (e, postId) => {
    e.preventDefault();
    const clean = replyText.trim();
    if (!clean) return;
    await mutateState(
      `/api/courses/${course.id}/discussions/${postId}/replies`,
      { method: 'POST', body: { content: clean } },
      'Reply posted to discussion.'
    );
    setReplyText('');
    setReplyingToId(null);
  };

  const openEdit = (target) => {
    if (!canModifyEntry(target.entry)) {
      showAlert('You can only edit your own discussion messages.', 'warning');
      return;
    }
    setEditingTarget(target);
    setEditText(target.entry.content || target.entry.text || '');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const clean = editText.trim();
    if (!clean || !editingTarget) return;

    const isReply = editingTarget.type === 'reply';
    const url = isReply
      ? `/api/courses/${course.id}/discussions/${editingTarget.postId}/replies/${editingTarget.entry.id}`
      : `/api/courses/${course.id}/discussions/${editingTarget.postId}`;

    await mutateState(
      url,
      { method: 'PUT', body: { content: clean } },
      isReply ? 'Reply updated successfully.' : 'Discussion message updated successfully.'
    );
    setEditingTarget(null);
  };

  const handleDeletePost = async (discId) => {
    if (!window.confirm('Delete this message?')) return;
    await mutateState(
      `/api/courses/${course.id}/discussions/${discId}`,
      { method: 'DELETE' },
      'Message deleted.'
    );
  };

  const handleDeleteReply = async (discId, replyId) => {
    if (!window.confirm('Delete this reply?')) return;
    await mutateState(
      `/api/courses/${course.id}/discussions/${discId}/replies/${replyId}`,
      { method: 'DELETE' },
      'Reply deleted.'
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
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span className="badge badge-purple">{discussions.length} Discussions</span>
          {totalReplies > 0 && <span className="badge badge-blue">{totalReplies} Replies</span>}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 18, maxHeight: 540, overflowY: 'auto', paddingRight: 4 }}>
        {discussions.length > 0 ? (
          discussions.map((d) => {
            const isAuthor = d.authorEmail === currentUser.email;
            const roleMeta = getAuthorRoleMeta(d.authorRole);
            const canModify = canModifyEntry(d);
            const replies = d.replies || [];
            const isReplying = replyingToId === d.id;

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
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ color: '#0F172A' }}>{d.authorName}</strong>
                    <span className={`badge ${roleMeta.badgeClass}`} style={{ fontSize: 10.5, padding: '2px 7px' }}>
                      {roleMeta.label}
                    </span>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {d.createdAt}{' '}
                      {d.updatedAt && <span style={{ fontStyle: 'italic', color: '#64748B' }}>(edited {d.updatedAt})</span>}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => openReply(d.id)}
                      style={{ padding: '2px 8px', fontSize: 11, fontWeight: 600 }}
                    >
                      {isReplying ? 'Close Reply' : `Reply${replies.length > 0 ? ` (${replies.length})` : ''}`}
                    </button>
                    {canModify && (
                      <>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEdit({ type: 'post', postId: d.id, entry: d })}
                          style={{ padding: '2px 8px', fontSize: 11, fontWeight: 600 }}
                        >
                          Edit Text
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeletePost(d.id)}
                          style={{ padding: '2px 7px', fontSize: 11 }}
                          title="Delete Message"
                        >
                          &times;
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div style={{ fontSize: 13.5, color: '#1E293B', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                  {d.content || d.text || ''}
                </div>

                {replies.length > 0 && (
                  <div
                    style={{
                      marginTop: 12,
                      paddingLeft: 14,
                      borderLeft: '2px solid #CBD5E1',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    {replies.map((r) => {
                      const isReplyAuthor = r.authorEmail === currentUser.email;
                      const replyRoleMeta = getAuthorRoleMeta(r.authorRole);
                      const canModifyReply = canModifyEntry(r);

                      return (
                        <div
                          key={r.id}
                          style={{
                            background: isReplyAuthor ? '#F1F5F9' : '#F8FAFC',
                            border: '1px solid #E2E8F0',
                            borderRadius: 6,
                            padding: '9px 12px',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: 12.5, color: '#0F172A' }}>{r.authorName}</strong>
                              <span className={`badge ${replyRoleMeta.badgeClass}`} style={{ fontSize: 10, padding: '1px 6px' }}>
                                {replyRoleMeta.label}
                              </span>
                              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                {r.createdAt}{' '}
                                {r.updatedAt && <span style={{ fontStyle: 'italic', color: '#64748B' }}>(edited {r.updatedAt})</span>}
                              </span>
                            </div>
                            <div style={{ display: 'flex', gap: 5 }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => openReply(d.id, r.authorName)}
                                style={{ padding: '1px 7px', fontSize: 10.5, fontWeight: 600 }}
                              >
                                Reply
                              </button>
                              {canModifyReply && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => openEdit({ type: 'reply', postId: d.id, entry: r })}
                                    style={{ padding: '1px 7px', fontSize: 10.5, fontWeight: 600 }}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    onClick={() => handleDeleteReply(d.id, r.id)}
                                    style={{ padding: '1px 6px', fontSize: 10.5 }}
                                    title="Delete Reply"
                                  >
                                    &times;
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                          <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>
                            {r.content}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {isReplying && (
                  <form
                    onSubmit={(e) => handleAddReply(e, d.id)}
                    style={{
                      marginTop: 12,
                      paddingTop: 10,
                      paddingLeft: 14,
                      borderLeft: '2px solid var(--accent)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <textarea
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      required
                      placeholder={`Write a reply to ${d.authorName}...`}
                      style={{
                        width: '100%',
                        minHeight: 54,
                        padding: '8px 10px',
                        border: '1px solid var(--line)',
                        borderRadius: 6,
                        fontFamily: 'inherit',
                        fontSize: 12.5,
                        resize: 'vertical',
                      }}
                    />
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setReplyingToId(null);
                          setReplyText('');
                        }}
                      >
                        Cancel
                      </button>
                      <button type="submit" className="btn btn-sm" style={{ fontWeight: 600 }}>
                        Post Reply
                      </button>
                    </div>
                  </form>
                )}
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
        isOpen={Boolean(editingTarget)}
        title={editingTarget?.type === 'reply' ? 'Edit Discussion Reply' : 'Edit Discussion Message'}
        onClose={() => setEditingTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingTarget(null)}>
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
