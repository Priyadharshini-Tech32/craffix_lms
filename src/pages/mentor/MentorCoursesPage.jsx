import React, { useState, useEffect } from 'react';
import { useLms } from '../../context/LmsContext';
import { StatusBadge } from '../../components/Badges';
import { Modal } from '../../components/Modal';
import { IconPlus, IconTrash } from '../../utils/icons';

export function MentorCoursesPage() {
  const { db, mutateState, currentUser, navigateTo, setHeaderAction } = useLms();
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    setHeaderAction(
      <button type="button" className="btn btn-sm" onClick={() => setShowCreate(true)}>
        <IconPlus /> Create Course
      </button>
    );
    return () => setHeaderAction(null);
  }, [setHeaderAction]);

  const myCourses = (db.courses || []).filter((c) => c.mentorId === currentUser.email);

  const handleCreate = async (e) => {
    e.preventDefault();
    await mutateState(
      '/api/courses',
      { method: 'POST', body: { title: title.trim(), category: category.trim(), description: description.trim() } },
      'Course created and submitted for Admin approval.'
    );
    setTitle('');
    setCategory('');
    setDescription('');
    setShowCreate(false);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this course permanently?')) return;
    await mutateState(`/api/courses/${id}`, { method: 'DELETE' }, 'Course deleted.');
  };

  return (
    <>
      <div className="card">
        <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>My Created Courses &amp; Curriculum Programs</h2>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
              Total {myCourses.length} course programs managed by you.
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => setShowCreate(true)}>
            Create New Course
          </button>
        </div>

        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Course Program</th>
                <th className="text-center">Category</th>
                <th className="text-center">Approval Status</th>
                <th className="text-center">Curriculum Modules</th>
                <th className="text-center">Enrolled Students</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {myCourses.length > 0 ? (
                myCourses.map((c) => {
                  const studentCount = (db.enrollments || []).filter((e) => e.courseId === c.id).length;
                  return (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.title}</strong>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 380 }}>{c.description}</div>
                      </td>
                      <td className="text-center">
                        <span className="badge badge-purple">{c.category || 'Engineering'}</span>
                      </td>
                      <td className="text-center">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="text-center">
                        <span style={{ fontSize: 12.5 }}>
                          {(c.materials || []).length} materials &middot; {(c.assignments || []).length} assignments
                        </span>
                      </td>
                      <td className="text-center">
                        <span className="badge badge-blue">{studentCount} Enrolled</span>
                      </td>
                      <td className="text-right" style={{ whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => navigateTo('course_editor', c.id)}
                          style={{ marginRight: 6 }}
                        >
                          Manage
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(c.id)}
                          title="Delete Course"
                          style={{ padding: '4px 8px' }}
                        >
                          <IconTrash />
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="empty-table-state">
                    <div className="empty-box" style={{ padding: 30 }}>
                      <p>No courses created yet. Click &quot;Create New Course&quot; to begin.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={showCreate}
        title="Create New Course"
        onClose={() => setShowCreate(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowCreate(false)}>
              Cancel
            </button>
            <button type="submit" form="add-c-form" className="btn btn-sm">
              Submit Course
            </button>
          </>
        }
      >
        <form id="add-c-form" onSubmit={handleCreate}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label>
              Course Title
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Distributed Systems Architecture" />
            </label>
            <label>
              Category
              <input type="text" value={category} onChange={(e) => setCategory(e.target.value)} required placeholder="Backend / DevOps / Frontend" />
            </label>
            <label>
              Description
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} required placeholder="Explain curriculum outcomes..." />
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
