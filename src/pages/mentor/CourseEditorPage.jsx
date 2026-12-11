import React, { useState, useRef } from 'react';
import { useLms } from '../../context/LmsContext';
import { Modal } from '../../components/Modal';
import { StatusBadge } from '../../components/Badges';
import { DiscussionBoard } from '../../components/DiscussionBoard';
import { LessonContentRenderer } from '../../utils/markdown';
import { formatFileSize, readFileAsDataUrl } from '../../utils/helpers';
import { IconPlus } from '../../utils/icons';

function normalizeType(type, material = null) {
  let t = type;
  if (t === 'text') t = 'type_content';
  if (material && t !== 'type_content' && t !== 'pdf' && t !== 'text_pdf' && t !== 'both') {
    if (material.content || material.typedContent) return 'type_content';
    if (material.pdfData || (material.pdfLink && !material.link)) return 'pdf';
    return 'content';
  }
  return t || 'type_content';
}

export function CourseEditorPage({ courseId }) {
  const { db, mutateState, navigateTo } = useLms();
  const course = (db.courses || []).find((x) => x.id === courseId);

  const [materialModal, setMaterialModal] = useState(null);
  const [matForm, setMatForm] = useState({
    moduleNumber: 1,
    title: 'Module 1: ',
    type: 'type_content',
    content: '',
    link: '',
    pdfLink: '',
    pdfName: '',
    pdfSize: '',
    pdfData: '',
  });
  const pdfInputRef = useRef(null);

  const [previewMat, setPreviewMat] = useState(null);
  const [modAssessmentMatId, setModAssessmentMatId] = useState(null);
  const [mqForm, setMqForm] = useState({ q: '', opt0: '', opt1: '', opt2: '', opt3: '', answer: '0', passMark: '50' });

  const [showAddAsg, setShowAddAsg] = useState(false);
  const [asgForm, setAsgForm] = useState({ title: '', instructions: '', dueDate: '', maxPoints: '100' });

  const [showAddFinalQ, setShowAddFinalQ] = useState(false);
  const [finalQForm, setFinalQForm] = useState({ q: '', opt0: '', opt1: '', opt2: '', opt3: '', answer: '0' });

  if (!course) {
    return <div className="card">Course not found.</div>;
  }

  const openAddMaterial = () => {
    const nextNum = (course.materials || []).length + 1;
    setMatForm({
      moduleNumber: nextNum,
      title: `Module ${nextNum}: `,
      type: 'type_content',
      content: '',
      link: '',
      pdfLink: '',
      pdfName: '',
      pdfSize: '',
      pdfData: '',
    });
    setMaterialModal({ mode: 'add' });
  };

  const openEditMaterial = (m) => {
    setMatForm({
      moduleNumber: m.moduleNumber || 1,
      title: m.title || '',
      type: normalizeType(m.type, m),
      content: m.content || m.typedContent || '',
      link: m.link || '',
      pdfLink: m.pdfLink || '',
      pdfName: m.pdfName || '',
      pdfSize: m.pdfSize || '',
      pdfData: m.pdfData || '',
    });
    setMaterialModal({ mode: 'edit', materialId: m.id });
  };

  const handlePdfSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      window.alert('Please select a valid PDF document (.pdf).');
      e.target.value = '';
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      window.alert('PDF document exceeds the 25MB limit. Please upload a smaller PDF.');
      e.target.value = '';
      return;
    }
    const data = await readFileAsDataUrl(file);
    setMatForm((prev) => ({
      ...prev,
      pdfName: file.name,
      pdfSize: formatFileSize(file.size),
      pdfData: data,
    }));
  };

  const clearPdf = () => {
    setMatForm((prev) => ({ ...prev, pdfName: '', pdfSize: '', pdfData: '' }));
    if (pdfInputRef.current) pdfInputRef.current.value = '';
  };

  const handleSaveMaterial = async (e) => {
    e.preventDefault();
    const modNum = parseInt(matForm.moduleNumber, 10) || (course.materials || []).length + 1;
    const title = matForm.title.trim();
    const type = matForm.type;
    const link = matForm.link.trim();
    const pdfLink = matForm.pdfLink.trim();
    const content = matForm.content.trim();

    if (type === 'type_content' && !content) {
      window.alert('Please type your lesson content.');
      return;
    }
    if (type === 'pdf' && !matForm.pdfData && !pdfLink) {
      window.alert('Please upload a PDF document or provide a PDF URL.');
      return;
    }
    if (type === 'text_pdf' && !content && !matForm.pdfData && !pdfLink) {
      window.alert('Please type content and/or upload a PDF document.');
      return;
    }
    if ((type === 'content' || type === 'video') && !link) {
      window.alert('Please provide a video or embed URL.');
      return;
    }

    const payload = {
      moduleNumber: modNum,
      title,
      type,
      content,
      link,
      pdfLink,
      pdfData: matForm.pdfData,
      pdfName: matForm.pdfName,
      pdfSize: matForm.pdfSize,
    };

    if (materialModal.mode === 'add') {
      await mutateState(
        `/api/courses/${courseId}/materials`,
        { method: 'POST', body: payload },
        `Module ${modNum} uploaded and submitted for Admin approval.`
      );
    } else {
      await mutateState(
        `/api/courses/${courseId}/materials/${materialModal.materialId}`,
        { method: 'PUT', body: payload },
        `Module "${title}" updated successfully!`
      );
    }
    setMaterialModal(null);
  };

  const deleteMaterial = async (mId) => {
    if (!window.confirm('Remove this material?')) return;
    await mutateState(`/api/courses/${courseId}/materials/${mId}`, { method: 'DELETE' }, 'Material removed.');
  };

  const openModuleAssessment = (m) => {
    setMqForm({
      q: '',
      opt0: '',
      opt1: '',
      opt2: '',
      opt3: '',
      answer: '0',
      passMark: String(m.assessment?.passMark || 50),
    });
    setModAssessmentMatId(m.id);
  };

  const handleAddModuleQuestion = async (e) => {
    e.preventDefault();
    if (!modAssessmentMatId) return;
    const activeMat = (course.materials || []).find((m) => m.id === modAssessmentMatId);
    await mutateState(
      `/api/courses/${courseId}/materials/${modAssessmentMatId}/assessment`,
      {
        method: 'POST',
        body: {
          q: mqForm.q.trim(),
          options: [mqForm.opt0.trim(), mqForm.opt1.trim(), mqForm.opt2.trim(), mqForm.opt3.trim()],
          answer: parseInt(mqForm.answer, 10) || 0,
          passMark: parseInt(mqForm.passMark, 10) || 50,
        },
      },
      `Question added to Module ${activeMat?.moduleNumber || 1} assessment!`
    );
    setMqForm((prev) => ({ ...prev, q: '', opt0: '', opt1: '', opt2: '', opt3: '', answer: '0' }));
  };

  const deleteModuleQuestion = async (qIdx) => {
    if (!modAssessmentMatId) return;
    await mutateState(
      `/api/courses/${courseId}/materials/${modAssessmentMatId}/assessment/${qIdx}`,
      { method: 'DELETE' },
      'Question removed.'
    );
  };

  const handleAddAssignment = async (e) => {
    e.preventDefault();
    await mutateState(
      `/api/courses/${courseId}/assignments`,
      {
        method: 'POST',
        body: {
          title: asgForm.title.trim(),
          instructions: asgForm.instructions.trim(),
          dueDate: asgForm.dueDate,
          maxPoints: parseInt(asgForm.maxPoints, 10) || 100,
        },
      },
      'Assignment created.'
    );
    setAsgForm({ title: '', instructions: '', dueDate: '', maxPoints: '100' });
    setShowAddAsg(false);
  };

  const deleteAssignment = async (aId) => {
    if (!window.confirm('Remove assignment?')) return;
    await mutateState(`/api/courses/${courseId}/assignments/${aId}`, { method: 'DELETE' }, 'Assignment removed.');
  };

  const handleAddFinalQuestion = async (e) => {
    e.preventDefault();
    await mutateState(
      `/api/courses/${courseId}/questions`,
      {
        method: 'POST',
        body: {
          q: finalQForm.q.trim(),
          options: [finalQForm.opt0.trim(), finalQForm.opt1.trim(), finalQForm.opt2.trim(), finalQForm.opt3.trim()],
          answer: parseInt(finalQForm.answer, 10) || 0,
        },
      },
      'MCQ question added.'
    );
    setFinalQForm({ q: '', opt0: '', opt1: '', opt2: '', opt3: '', answer: '0' });
    setShowAddFinalQ(false);
  };

  const deleteFinalQuestion = async (qIdx) => {
    if (!window.confirm('Remove question?')) return;
    await mutateState(`/api/courses/${courseId}/questions/${qIdx}`, { method: 'DELETE' }, 'Question removed.');
  };

  const activeModAssessmentMat = (course.materials || []).find((m) => m.id === modAssessmentMatId);

  const getFormatBadge = (m) => {
    if (m.type === 'type_content' || m.type === 'text') return <span className="badge badge-purple">TYPED CONTENT</span>;
    if (m.type === 'pdf') return <span className="badge badge-amber">PDF DOC</span>;
    if (m.type === 'text_pdf') return <span className="badge badge-green">CONTENT + PDF</span>;
    if (m.type === 'both') return <span className="badge badge-purple">VIDEO + PDF</span>;
    return <span className="badge badge-blue">VIDEO LECTURE</span>;
  };

  const contentWords = matForm.content.trim() ? matForm.content.trim().split(/\s+/).filter(Boolean).length : 0;

  return (
    <>
      <div style={{ marginBottom: 4 }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateTo('My Courses', null, true)}>
          &larr; Back to My Courses
        </button>
      </div>

      {/* Materials Section */}
      <div className="card">
        <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 17 }}>Course Modules &amp; Learning Materials (Type Content / Upload PDF / Video)</h2>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
              Supports interactive typed content (notes/code), uploaded PDF documents, video lectures, or combined formats.
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={openAddMaterial}>
            <IconPlus /> Add Module Material
          </button>
        </div>

        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Module Title</th>
                <th className="text-center">Format</th>
                <th className="text-left">Resource Links</th>
                <th className="text-center">Module Assessment</th>
                <th className="text-center">Status</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {(course.materials || []).length > 0 ? (
                course.materials.map((m) => {
                  const qCount = m.assessment?.questions?.length || 0;
                  const hasText = Boolean(m.content || m.typedContent);
                  const hasPdf = Boolean(m.pdfData || m.pdfLink || (m.type === 'pdf' && m.link));
                  const hasVid = Boolean(m.link) && m.type !== 'pdf';
                  const rawText = (m.content || m.typedContent || '').trim();
                  const wordCount = rawText ? rawText.split(/\s+/).filter(Boolean).length : 0;
                  const pdfUrl = m.pdfData || m.pdfLink || (m.type === 'pdf' ? m.link : '');

                  return (
                    <tr key={m.id}>
                      <td>
                        <strong>{m.title}</strong>
                      </td>
                      <td className="text-center">{getFormatBadge(m)}</td>
                      <td>
                        {hasText && (
                          <div style={{ marginBottom: 2 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setPreviewMat(m)}
                              style={{ padding: '2px 8px', fontSize: 11 }}
                            >
                              Read Content ({wordCount} words)
                            </button>
                          </div>
                        )}
                        {hasPdf && (
                          <div style={{ marginBottom: 2 }}>
                            <a href={pdfUrl} target="_blank" rel="noreferrer" className="link">
                              {m.pdfName || 'PDF Document'} &#8599;
                            </a>
                          </div>
                        )}
                        {hasVid && (
                          <div>
                            <a href={m.link} target="_blank" rel="noreferrer" className="link">
                              Video / Embed &#8599;
                            </a>
                          </div>
                        )}
                      </td>
                      <td className="text-center">
                        {qCount > 0 ? (
                          <>
                            <span className="badge badge-green" style={{ fontWeight: 600 }}>
                              {qCount} MCQ Questions
                            </span>
                            <div style={{ marginTop: 4 }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => openModuleAssessment(m)}
                                style={{ padding: '2px 8px', fontSize: 11 }}
                              >
                                Manage Assessment
                              </button>
                            </div>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openModuleAssessment(m)}
                            style={{ padding: '3px 10px', fontSize: 11.5, border: '1px dashed var(--accent)', color: 'var(--accent)', fontWeight: 600 }}
                          >
                            + Upload Assessment
                          </button>
                        )}
                      </td>
                      <td className="text-center">
                        <StatusBadge status={m.status} />
                      </td>
                      <td className="text-right" style={{ whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEditMaterial(m)}
                          style={{ marginRight: 4 }}
                        >
                          Edit
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteMaterial(m.id)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="empty-table-state">
                    <div className="empty-box">
                      <p>No materials added. Click &quot;+ Add Module Material&quot; above to type content, upload PDF, or attach video.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assignments Section */}
      <div className="card">
        <div className="card-header">
          <h2>Assignments</h2>
          <button type="button" className="btn btn-sm" onClick={() => setShowAddAsg(true)}>
            <IconPlus /> Add Assignment
          </button>
        </div>
        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">Title</th>
                <th className="text-left">Instructions</th>
                <th className="text-center">Due Date</th>
                <th className="text-center">Max Points</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {(course.assignments || []).length > 0 ? (
                course.assignments.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <strong>{a.title}</strong>
                    </td>
                    <td style={{ maxWidth: 300, fontSize: 12.5, color: 'var(--text-muted)' }}>{a.instructions}</td>
                    <td className="text-center">{a.dueDate}</td>
                    <td className="text-center">
                      <strong>{a.maxPoints} pts</strong>
                    </td>
                    <td className="text-right">
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteAssignment(a.id)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="empty-table-state">
                    <div className="empty-box">
                      <p>No assignments.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Final MCQ Assessment Section */}
      <div className="card">
        <div className="card-header">
          <h2>Final Assessment (MCQ Questions &middot; Pass mark 50%)</h2>
          <button type="button" className="btn btn-sm" onClick={() => setShowAddFinalQ(true)}>
            <IconPlus /> Add Question
          </button>
        </div>
        <div className="table-container">
          <table className="lms-table">
            <thead>
              <tr>
                <th className="text-left">No.</th>
                <th className="text-left">Question</th>
                <th className="text-left">Options</th>
                <th className="text-center">Correct Answer</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {(course.assessment?.questions || []).length > 0 ? (
                course.assessment.questions.map((q, idx) => (
                  <tr key={idx}>
                    <td>{idx + 1}</td>
                    <td>
                      <strong>{q.q}</strong>
                    </td>
                    <td style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {q.options.map((opt, i) => `${String.fromCharCode(65 + i)}. ${opt}`).join(' | ')}
                    </td>
                    <td className="text-center">
                      <span className="badge badge-green">{q.options[q.answer]}</span>
                    </td>
                    <td className="text-right">
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteFinalQuestion(idx)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="empty-table-state">
                    <div className="empty-box">
                      <p>No MCQ questions created yet.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <DiscussionBoard course={course} />

      {/* Add / Edit Material Modal */}
      <Modal
        isOpen={Boolean(materialModal)}
        isWide
        title={materialModal?.mode === 'edit' ? `Edit Module Material: ${matForm.title}` : 'Add Course Module Material'}
        onClose={() => setMaterialModal(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMaterialModal(null)}>
              Cancel
            </button>
            <button type="submit" form="mat-form" className="btn btn-sm">
              {materialModal?.mode === 'edit' ? 'Save Revisions' : 'Upload Module'}
            </button>
          </>
        }
      >
        <form id="mat-form" onSubmit={handleSaveMaterial}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {materialModal?.mode === 'add' && (
              <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#1E40AF' }}>
                Current modules posted: <strong>{(course.materials || []).length}</strong>. Sequential next module is automatically set to{' '}
                <strong>Module {(course.materials || []).length + 1}</strong>.
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: 12 }}>
              <label>
                Module Number
                <input
                  type="number"
                  min="1"
                  value={matForm.moduleNumber}
                  onChange={(e) => {
                    const num = e.target.value;
                    setMatForm((prev) => {
                      let nextTitle = prev.title;
                      if (nextTitle.startsWith('Module ')) {
                        nextTitle = nextTitle.replace(/^Module \d+:/, `Module ${num}:`);
                      }
                      return { ...prev, moduleNumber: num, title: nextTitle };
                    });
                  }}
                  required
                />
              </label>
              <label>
                Module Title
                <input
                  type="text"
                  value={matForm.title}
                  onChange={(e) => setMatForm((prev) => ({ ...prev, title: e.target.value }))}
                  required
                  placeholder={`e.g. Module ${matForm.moduleNumber}: Core Concepts`}
                />
              </label>
            </div>

            <label>
              Material Upload Option
              <select value={matForm.type} onChange={(e) => setMatForm((prev) => ({ ...prev, type: e.target.value }))} required>
                <option value="type_content">Type Content (Written Lesson / Reading Notes / Code)</option>
                <option value="pdf">Upload PDF (Document / File / Reading Notes)</option>
                <option value="content">Video Lecture (YouTube / MP4 / Web Embed)</option>
                <option value="text_pdf">Both (Type Content + Upload PDF Document)</option>
                <option value="both">Both (Video Lecture + Upload PDF Document)</option>
              </select>
            </label>

            {(matForm.type === 'type_content' || matForm.type === 'text_pdf') && (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <label style={{ marginBottom: 6, fontWeight: 600 }}>Type Lesson Content &amp; Reading Notes *</label>
                <textarea
                  rows={12}
                  required
                  value={matForm.content}
                  onChange={(e) => setMatForm((prev) => ({ ...prev, content: e.target.value }))}
                  placeholder="Type your lesson content, reading notes, explanations, formulas, or code blocks here..."
                  style={{ lineHeight: 1.6, fontSize: 13.5 }}
                />
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                  {contentWords} words &middot; {matForm.content.length} characters
                </div>
              </div>
            )}

            {(matForm.type === 'content' || matForm.type === 'video' || matForm.type === 'both') && (
              <label>
                Video / Content URL (MP4 / YouTube / Web Embed)
                <input
                  type="url"
                  required
                  value={matForm.link}
                  onChange={(e) => setMatForm((prev) => ({ ...prev, link: e.target.value }))}
                  placeholder="https://www.youtube.com/embed/... or MP4 video URL"
                />
              </label>
            )}

            {(matForm.type === 'pdf' || matForm.type === 'text_pdf' || matForm.type === 'both') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: matForm.type !== 'pdf' ? '1px dashed var(--line)' : 'none', paddingTop: matForm.type !== 'pdf' ? 14 : 0 }}>
                <label style={{ marginBottom: 2, fontWeight: 600 }}>Upload PDF Document (.pdf) *</label>
                <div
                  className="file-upload-box"
                  onClick={() => pdfInputRef.current?.click()}
                  style={{ border: '2px dashed #CBD5E1', padding: '18px 14px', background: '#F8FAFC', borderRadius: 8, textAlign: 'center', cursor: 'pointer' }}
                >
                  <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--accent)' }}>
                    {matForm.pdfData || matForm.pdfName ? `Attached: ${matForm.pdfName || 'PDF Document'}` : 'Click to Upload PDF Document'}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                    Accepted format: PDF (.pdf) &middot; Max file size: 25MB
                  </div>
                  <input ref={pdfInputRef} type="file" accept="application/pdf,.pdf" style={{ display: 'none' }} onChange={handlePdfSelect} />
                  {matForm.pdfData && (
                    <div style={{ marginTop: 8, fontSize: 12.5, color: '#059669', fontWeight: 600 }}>
                      Attached: {matForm.pdfName || 'PDF Document'} {matForm.pdfSize ? `(${matForm.pdfSize})` : ''}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={clearPdf} style={{ fontSize: 11, padding: '3px 8px' }}>
                    Clear Attached PDF
                  </button>
                </div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  OR Enter PDF Document Web URL (Optional)
                  <input
                    type="url"
                    value={matForm.pdfLink}
                    onChange={(e) => setMatForm((prev) => ({ ...prev, pdfLink: e.target.value }))}
                    placeholder="https://example.com/lecture-slides.pdf"
                  />
                </label>
              </div>
            )}
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 10 }}>
            {materialModal?.mode === 'add'
              ? 'Note: New modules stay "pending" until approved by the Admin before appearing for students.'
              : 'Note: Updating this module will save your revisions directly.'}
          </p>
        </form>
      </Modal>

      {/* Preview Typed Content Modal */}
      <Modal
        isOpen={Boolean(previewMat)}
        isWide
        title={previewMat ? `Module Content: ${previewMat.title}` : ''}
        onClose={() => setPreviewMat(null)}
        footer={
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPreviewMat(null)}>
            Close
          </button>
        }
      >
        {previewMat && (() => {
          const text = previewMat.content || previewMat.typedContent || '';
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

      {/* Module Assessment Modal */}
      <Modal
        isOpen={Boolean(activeModAssessmentMat)}
        isWide
        title={activeModAssessmentMat ? `Module Assessment: ${activeModAssessmentMat.title}` : ''}
        onClose={() => setModAssessmentMatId(null)}
        footer={
          <button type="button" className="btn btn-sm" onClick={() => setModAssessmentMatId(null)}>
            Done
          </button>
        }
      >
        {activeModAssessmentMat && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 8, padding: '12px 14px', fontSize: 13, color: '#1E40AF' }}>
              Dedicated assessment for <strong>{activeModAssessmentMat.title}</strong>. Students must pass this assessment (Score &ge;{' '}
              {activeModAssessmentMat.assessment?.passMark || 50}%) to automatically complete this module and unlock the next module.
            </div>

            <div>
              <h4 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700 }}>
                Uploaded Module Questions ({(activeModAssessmentMat.assessment?.questions || []).length})
              </h4>
              {(activeModAssessmentMat.assessment?.questions || []).length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 220, overflowY: 'auto', paddingRight: 4 }}>
                  {activeModAssessmentMat.assessment.questions.map((q, idx) => (
                    <div key={idx} style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 6, padding: '10px 12px', fontSize: 12.5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <div>
                          <strong>
                            {idx + 1}. {q.q}
                          </strong>
                          <div style={{ marginTop: 4, color: 'var(--text-muted)' }}>
                            {q.options.map((opt, i) => (
                              <span key={i} style={i === q.answer ? { color: '#059669', fontWeight: 700 } : undefined}>
                                {String.fromCharCode(65 + i)}) {opt}
                                {i < q.options.length - 1 && ' · '}
                              </span>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => deleteModuleQuestion(idx)}
                          style={{ padding: '2px 6px', fontSize: 11 }}
                        >
                          &times;
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: 12.5, color: 'var(--text-muted)', margin: 0 }}>No assessment questions added for this module yet.</p>
              )}
            </div>

            <form onSubmit={handleAddModuleQuestion} style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
              <h4 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700 }}>Add MCQ Assessment Question</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label>
                  Question Statement
                  <input
                    type="text"
                    value={mqForm.q}
                    onChange={(e) => setMqForm((prev) => ({ ...prev, q: e.target.value }))}
                    required
                    placeholder="e.g. What is the key concept covered in this module?"
                  />
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label>
                    Option A
                    <input type="text" value={mqForm.opt0} onChange={(e) => setMqForm((p) => ({ ...p, opt0: e.target.value }))} required placeholder="First option" />
                  </label>
                  <label>
                    Option B
                    <input type="text" value={mqForm.opt1} onChange={(e) => setMqForm((p) => ({ ...p, opt1: e.target.value }))} required placeholder="Second option" />
                  </label>
                  <label>
                    Option C
                    <input type="text" value={mqForm.opt2} onChange={(e) => setMqForm((p) => ({ ...p, opt2: e.target.value }))} required placeholder="Third option" />
                  </label>
                  <label>
                    Option D
                    <input type="text" value={mqForm.opt3} onChange={(e) => setMqForm((p) => ({ ...p, opt3: e.target.value }))} required placeholder="Fourth option" />
                  </label>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label>
                    Correct Answer
                    <select value={mqForm.answer} onChange={(e) => setMqForm((p) => ({ ...p, answer: e.target.value }))} required>
                      <option value="0">Option A</option>
                      <option value="1">Option B</option>
                      <option value="2">Option C</option>
                      <option value="3">Option D</option>
                    </select>
                  </label>
                  <label>
                    Module Pass Mark (%)
                    <input
                      type="number"
                      min="10"
                      max="100"
                      value={mqForm.passMark}
                      onChange={(e) => setMqForm((p) => ({ ...p, passMark: e.target.value }))}
                      required
                    />
                  </label>
                </div>
                <div style={{ marginTop: 6, textAlign: 'right' }}>
                  <button type="submit" className="btn btn-sm">
                    + Save Assessment Question
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* Add Assignment Modal */}
      <Modal
        isOpen={showAddAsg}
        title="Add Assignment"
        onClose={() => setShowAddAsg(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAddAsg(false)}>
              Cancel
            </button>
            <button type="submit" form="add-asg-form" className="btn btn-sm">
              Save
            </button>
          </>
        }
      >
        <form id="add-asg-form" onSubmit={handleAddAssignment}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label>
              Assignment Title
              <input type="text" value={asgForm.title} onChange={(e) => setAsgForm((p) => ({ ...p, title: e.target.value }))} required placeholder="Title" />
            </label>
            <label>
              Instructions
              <textarea value={asgForm.instructions} onChange={(e) => setAsgForm((p) => ({ ...p, instructions: e.target.value }))} required placeholder="Instructions..." />
            </label>
            <label>
              Due Date
              <input type="date" value={asgForm.dueDate} onChange={(e) => setAsgForm((p) => ({ ...p, dueDate: e.target.value }))} required />
            </label>
            <label>
              Max Points
              <input type="number" min="10" max="100" value={asgForm.maxPoints} onChange={(e) => setAsgForm((p) => ({ ...p, maxPoints: e.target.value }))} required />
            </label>
          </div>
        </form>
      </Modal>

      {/* Add Final Question Modal */}
      <Modal
        isOpen={showAddFinalQ}
        title="Add Multiple-Choice Question"
        onClose={() => setShowAddFinalQ(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAddFinalQ(false)}>
              Cancel
            </button>
            <button type="submit" form="add-q-form" className="btn btn-sm">
              Save Question
            </button>
          </>
        }
      >
        <form id="add-q-form" onSubmit={handleAddFinalQuestion}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label>
              Question Text
              <textarea value={finalQForm.q} onChange={(e) => setFinalQForm((p) => ({ ...p, q: e.target.value }))} required placeholder="Question..." />
            </label>
            <label>
              Option A
              <input type="text" value={finalQForm.opt0} onChange={(e) => setFinalQForm((p) => ({ ...p, opt0: e.target.value }))} required />
            </label>
            <label>
              Option B
              <input type="text" value={finalQForm.opt1} onChange={(e) => setFinalQForm((p) => ({ ...p, opt1: e.target.value }))} required />
            </label>
            <label>
              Option C
              <input type="text" value={finalQForm.opt2} onChange={(e) => setFinalQForm((p) => ({ ...p, opt2: e.target.value }))} required />
            </label>
            <label>
              Option D
              <input type="text" value={finalQForm.opt3} onChange={(e) => setFinalQForm((p) => ({ ...p, opt3: e.target.value }))} required />
            </label>
            <label>
              Correct Answer
              <select value={finalQForm.answer} onChange={(e) => setFinalQForm((p) => ({ ...p, answer: e.target.value }))}>
                <option value="0">Option A</option>
                <option value="1">Option B</option>
                <option value="2">Option C</option>
                <option value="3">Option D</option>
              </select>
            </label>
          </div>
        </form>
      </Modal>
    </>
  );
}
