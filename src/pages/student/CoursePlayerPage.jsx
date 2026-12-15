import React, { useState, useEffect } from 'react';
import { useLms } from '../../context/LmsContext';
import { Modal } from '../../components/Modal';
import { DiscussionBoard } from '../../components/DiscussionBoard';
import { LessonContentRenderer } from '../../utils/markdown';
import { getCourseAssessmentQuestions } from '../../utils/helpers';
import { IconCheck, IconLock } from '../../utils/icons';

function downloadMaterialPdf(pdfData, filename) {
  if (!pdfData) return;
  const cleanName = filename || 'Module_Document.pdf';
  const link = document.createElement('a');
  if (pdfData.startsWith('/api/uploads/')) {
    const sep = pdfData.includes('?') ? '&' : '?';
    link.href = `${pdfData}${sep}download=1&name=${encodeURIComponent(cleanName)}`;
  } else {
    link.href = pdfData;
    if (!pdfData.startsWith('data:')) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  }
  link.download = cleanName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function CoursePlayerPage({ courseId }) {
  const { db, mutateState, currentUser, navigateTo, showAlert } = useLms();
  const course = (db.courses || []).find((c) => c.id === courseId);
  const enrollment = (db.enrollments || []).find((e) => e.studentEmail === currentUser.email && e.courseId === courseId);

  const approvedMats = (course?.materials || []).filter((m) => m.status === 'approved');
  const completed = enrollment?.completedMaterialIds || [];

  const [activeMaterialIndex, setActiveMaterialIndex] = useState(() => {
    const nextIdx = approvedMats.findIndex((m) => !completed.includes(m.id));
    return nextIdx !== -1 ? nextIdx : 0;
  });

  const [activeMatTab, setActiveMatTab] = useState('article');
  const [modAnswers, setModAnswers] = useState({});
  const [asgModal, setAsgModal] = useState(null);
  const [asgForm, setAsgForm] = useState({ link: '', notes: '' });
  const [showFinalQuiz, setShowFinalQuiz] = useState(false);
  const [finalAnswers, setFinalAnswers] = useState({});

  useEffect(() => {
    if (course && !enrollment && currentUser?.role === 'student') {
      mutateState(`/api/courses/${courseId}/enroll`, { method: 'POST' });
    }
  }, [course, enrollment, currentUser, courseId, mutateState]);

  const curMat = approvedMats[activeMaterialIndex] || approvedMats[0];
  const hasModuleAssessment = Boolean(curMat?.assessment?.questions?.length);

  useEffect(() => {
    if (!curMat) return;
    const hasText = Boolean(curMat.content || curMat.typedContent);
    const hasPdf = Boolean(curMat.pdfData || curMat.pdfLink || (curMat.type === 'pdf' && curMat.link));
    if (hasText) setActiveMatTab('article');
    else if (hasPdf) setActiveMatTab('pdf');
    else setActiveMatTab('video');
    setModAnswers({});
  }, [curMat?.id]);

  // Auto-mark module done on server if it has no module assessment
  useEffect(() => {
    if (!course || !enrollment || !curMat || hasModuleAssessment) return;
    if (!completed.includes(curMat.id)) {
      mutateState(`/api/courses/${courseId}/materials/${curMat.id}/complete`, { method: 'POST' });
    }
  }, [curMat?.id, hasModuleAssessment, course, enrollment, completed, courseId, mutateState]);

  if (!course) return <div className="card">Course not found.</div>;
  if (!enrollment) return <div className="card">Enrolling in course...</div>;

  const allMaterialsDone = approvedMats.length > 0 && approvedMats.every((m) => completed.includes(m.id));
  const completedCount = completed.filter((id) => approvedMats.some((m) => m.id === id)).length;

  const hasTypedContent = Boolean(curMat && (curMat.content || curMat.typedContent));
  const hasPdf = Boolean(curMat && (curMat.pdfData || curMat.pdfLink || (curMat.type === 'pdf' && curMat.link)));
  const hasVideo = Boolean(
    curMat && curMat.link && (curMat.type === 'video' || curMat.type === 'content' || curMat.type === 'both' || curMat.type === 'youtube')
  );

  const videoUrl = curMat?.link || '';
  const pdfUrl = curMat ? curMat.pdfData || curMat.pdfLink || (curMat.type === 'pdf' ? curMat.link : '') : '';
  const pdfName = curMat?.pdfName || 'Module_Document.pdf';
  const pdfSize = curMat?.pdfSize || '';
  const typedContent = curMat ? curMat.content || curMat.typedContent || '' : '';
  const wordCount = typedContent.trim() ? typedContent.trim().split(/\s+/).filter(Boolean).length : 0;
  const readTime = Math.max(1, Math.ceil(wordCount / 180));
  const isCurDone = Boolean(curMat && completed.includes(curMat.id));
  const contentTypesCount = (hasTypedContent ? 1 : 0) + (hasPdf ? 1 : 0) + (hasVideo ? 1 : 0);
  const isMultiContent = contentTypesCount > 1;

  let formatSubtitle = 'Video Lecture';
  if (hasTypedContent && hasPdf) formatSubtitle = 'Written Lesson Notes & PDF Document';
  else if (hasTypedContent) formatSubtitle = 'Written Lesson Notes';
  else if (hasPdf) formatSubtitle = 'PDF Study Document';
  else if (hasVideo && hasPdf) formatSubtitle = 'Video Lecture & PDF Notes';

  const selectMaterialIndex = (idx) => {
    for (let i = 0; i < idx; i++) {
      if (!completed.includes(approvedMats[i].id)) {
        showAlert('Please complete preceding module(s) first before proceeding.', 'warning');
        return;
      }
    }
    setActiveMaterialIndex(idx);
  };

  const handleGradeModuleAssessment = async (e) => {
    e.preventDefault();
    if (!curMat?.assessment?.questions?.length) return;
    const res = await mutateState(`/api/courses/${courseId}/materials/${curMat.id}/submit-quiz`, {
      method: 'POST',
      body: { answers: modAnswers },
    });
    if (res.passed) {
      showAlert(
        `Congratulations! You passed the Module Assessment with ${res.scorePct}% (Pass mark: ${res.passMark}%). Module completed and ticked!`,
        'success'
      );
    } else {
      showAlert(
        `You scored ${res.scorePct}%. The pass mark is ${res.passMark}%. Please review the learning material and try again.`,
        'danger'
      );
    }
  };

  const retakeModuleAssessment = async () => {
    if (!curMat) return;
    await mutateState(
      `/api/courses/${courseId}/materials/${curMat.id}/retake-quiz`,
      { method: 'POST' },
      'Module assessment reset. Select your answers and click Submit to re-test.',
      'info'
    );
    setModAnswers({});
  };

  const openSubmitAssignment = (asg) => {
    const sub = (enrollment.assignmentSubmissions || []).find((s) => s.assignmentId === asg.id);
    setAsgForm({ link: sub?.submissionLink || '', notes: sub?.notes || '' });
    setAsgModal(asg);
  };

  const handleAssignmentSubmit = async (e) => {
    e.preventDefault();
    if (!asgModal) return;
    await mutateState(
      `/api/courses/${courseId}/assignments/${asgModal.id}/submit`,
      {
        method: 'POST',
        body: { submissionLink: asgForm.link.trim(), notes: asgForm.notes.trim() },
      },
      'Assignment submitted for mentor review!'
    );
    setAsgModal(null);
  };

  const openFinalQuiz = () => {
    if (!allMaterialsDone) {
      showAlert('Assessment Locked: You must complete all course modules before the final assessment will open.', 'danger');
      return;
    }
    if (!finalQuestions.length) {
      showAlert('No final assessment questions have been added by the mentor yet.', 'warning');
      return;
    }
    setFinalAnswers({});
    setShowFinalQuiz(true);
  };

  const handleGradeFinalAssessment = async (e) => {
    e.preventDefault();
    const res = await mutateState(`/api/courses/${courseId}/final-assessment`, {
      method: 'POST',
      body: { answers: finalAnswers },
    });
    setShowFinalQuiz(false);
    if (res.passed) {
      showAlert(
        `Congratulations! You scored ${res.scorePct}% (Passed). Your certificate request has been submitted for Faculty Mentor and Admin approval!`,
        'success'
      );
    } else {
      showAlert(
        `You scored ${res.scorePct}%. Pass mark is 50%. You can review the materials and retake the assessment.`,
        'danger'
      );
    }
  };

  const renderVideoBlock = () => {
    const isEmbed = videoUrl.includes('embed') || videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be');
    const embedSrc = videoUrl.includes('watch?v=') ? videoUrl.replace('watch?v=', 'embed/') : videoUrl;
    if (isEmbed) {
      return (
        <iframe
          className="player-video"
          src={embedSrc}
          frameBorder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          style={{ width: '100%', height: 460, borderRadius: 8 }}
          title={curMat?.title || 'Lecture Video'}
        />
      );
    }
    return (
      <video controls style={{ width: '100%', maxHeight: 460, borderRadius: 8, background: '#000' }}>
        <source src={videoUrl} type="video/mp4" />
        Your browser does not support the video tag.
      </video>
    );
  };

  const renderPdfBlock = () => (
    <div className="pdf-viewer-card">
      <div className="pdf-viewer-header">
        <div>
          <span style={{ fontSize: 13.5, fontWeight: 700, color: '#1E293B' }}>{pdfName}</span>
          {pdfSize && (
            <span className="badge badge-purple" style={{ fontSize: 11, marginLeft: 6 }}>
              {pdfSize}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadMaterialPdf(pdfUrl, pdfName)}>
            Download PDF
          </button>
          <a href={pdfUrl} target="_blank" rel="noreferrer" className="btn btn-sm">
            Open in New Tab &#8599;
          </a>
        </div>
      </div>
      <iframe src={pdfUrl} className="pdf-viewer-frame" title={`${curMat?.title || 'Document'} PDF`} />
    </div>
  );

  const renderArticleBlock = () => (
    <div>
      <div style={{ background: '#F8FAFC', border: '1px solid var(--line)', borderRadius: 8, padding: '10px 14px', marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: 'var(--text-muted)' }}>
        <span>
          Reading time: <strong>~{readTime} min read</strong> ({wordCount} words)
        </span>
        <span style={{ fontSize: 11.5, color: '#64748B' }}>Interactive Lesson Article</span>
      </div>
      <div style={{ padding: '10px 4px' }}>
        <LessonContentRenderer text={typedContent} />
      </div>
    </div>
  );

  const finalQuestions = getCourseAssessmentQuestions(course);

  return (
    <>
      <div style={{ marginBottom: 4 }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateTo('My Courses', null, true)}>
          &larr; Back to My Courses
        </button>
      </div>

      <div className="player-layout">
        <div>
          <div className="card" style={{ marginBottom: 22 }}>
            {curMat ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18 }}>{curMat.title}</h2>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
                      {formatSubtitle} &nbsp;&middot;&nbsp; Module {activeMaterialIndex + 1} of {approvedMats.length}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {isCurDone ? (
                      <span className="badge badge-green" style={{ fontSize: 12.5, padding: '6px 12px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <IconCheck /> Module Completed (Auto-Tracked)
                      </span>
                    ) : (
                      <span className="badge badge-amber" style={{ fontSize: 12.5, padding: '6px 12px', fontWeight: 600 }}>
                        Complete Module Assessment Below
                      </span>
                    )}
                    {activeMaterialIndex + 1 < approvedMats.length && isCurDone && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => selectMaterialIndex(activeMaterialIndex + 1)}
                      >
                        Next Module &rarr;
                      </button>
                    )}
                  </div>
                </div>

                {isMultiContent ? (
                  <>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 16, borderBottom: '1px solid var(--line)', paddingBottom: 10, flexWrap: 'wrap' }}>
                      {hasTypedContent && (
                        <button
                          type="button"
                          className={`tab-btn ${activeMatTab === 'article' ? 'active' : ''}`}
                          onClick={() => setActiveMatTab('article')}
                        >
                          Written Lesson Notes
                        </button>
                      )}
                      {hasPdf && (
                        <button
                          type="button"
                          className={`tab-btn ${activeMatTab === 'pdf' ? 'active' : ''}`}
                          onClick={() => setActiveMatTab('pdf')}
                        >
                          PDF Document ({pdfName})
                        </button>
                      )}
                      {hasVideo && (
                        <button
                          type="button"
                          className={`tab-btn ${activeMatTab === 'video' ? 'active' : ''}`}
                          onClick={() => setActiveMatTab('video')}
                        >
                          Lecture Video
                        </button>
                      )}
                    </div>

                    {activeMatTab === 'article' && hasTypedContent && renderArticleBlock()}
                    {activeMatTab === 'pdf' && hasPdf && renderPdfBlock()}
                    {activeMatTab === 'video' && hasVideo && renderVideoBlock()}
                  </>
                ) : hasTypedContent ? (
                  renderArticleBlock()
                ) : hasPdf ? (
                  renderPdfBlock()
                ) : (
                  renderVideoBlock()
                )}
              </>
            ) : (
              <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '40px 0' }}>
                No approved learning materials in this course yet.
              </p>
            )}
          </div>

          {hasModuleAssessment && (
            <div className="card" style={{ marginBottom: 22, border: '1px solid #CBD5E1', background: '#FFFFFF' }}>
              <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0F172A' }}>
                    Module {activeMaterialIndex + 1} Assessment ({curMat.assessment.questions.length} Questions)
                  </h3>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                    Pass mark: <strong>{curMat.assessment.passMark || 50}%</strong>. Required to complete this module and unlock the next module.
                  </div>
                </div>
                {isCurDone ? (
                  <span className="badge badge-green" style={{ fontSize: 12, fontWeight: 600, padding: '4px 10px' }}>
                    Assessment Passed &middot; Module Completed
                  </span>
                ) : (
                  <span className="badge badge-amber" style={{ fontSize: 12, fontWeight: 600, padding: '4px 10px' }}>
                    Assessment Required
                  </span>
                )}
              </div>

              {isCurDone ? (
                <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 8, padding: '14px 16px', color: '#065F46', fontSize: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <strong>Well done!</strong> You have successfully passed the assessment for <strong>{curMat.title}</strong> with score{' '}
                      <strong>{enrollment.moduleScores?.[curMat.id] !== undefined ? enrollment.moduleScores[curMat.id] : 100}%</strong>. This module has been completed and ticked.
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={retakeModuleAssessment}
                      style={{ fontSize: 11.5, padding: '4px 10px' }}
                    >
                      Retake Assessment
                    </button>
                  </div>
                  {activeMaterialIndex + 1 < approvedMats.length && (
                    <div style={{ marginTop: 10 }}>
                      <button type="button" className="btn btn-sm" onClick={() => selectMaterialIndex(activeMaterialIndex + 1)}>
                        Proceed to Module {activeMaterialIndex + 2} &rarr;
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleGradeModuleAssessment} style={{ marginTop: 10 }}>
                  <div className="quiz-box">
                    {curMat.assessment.questions.map((q, qIdx) => (
                      <div key={qIdx} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: 14, marginBottom: 4, background: '#F8FAFC' }}>
                        <strong style={{ fontSize: 13.5, color: '#0F172A' }}>
                          {qIdx + 1}. {q.q}
                        </strong>
                        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {q.options.map((opt, oIdx) => (
                            <label
                              key={oIdx}
                              style={{
                                display: 'flex',
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 8,
                                fontSize: 13,
                                cursor: 'pointer',
                                padding: '6px 10px',
                                borderRadius: 6,
                                background: '#FFFFFF',
                                border: '1px solid #E2E8F0',
                              }}
                            >
                              <input
                                type="radio"
                                name={`mq_${qIdx}`}
                                value={oIdx}
                                checked={String(modAnswers[qIdx]) === String(oIdx)}
                                onChange={() => setModAnswers((p) => ({ ...p, [qIdx]: oIdx }))}
                                required
                              />
                              <span>
                                <strong>{String.fromCharCode(65 + oIdx)}.</strong> {opt}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div style={{ marginTop: 14 }}>
                    <button type="submit" className="btn" style={{ fontWeight: 600, padding: '8px 18px' }}>
                      Submit Module {activeMaterialIndex + 1} Assessment
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          <div className="card" style={{ marginBottom: 22 }}>
            <div className="card-header">
              <h2>Course Assignments</h2>
            </div>
            {(course.assignments || []).length > 0 ? (
              course.assignments.map((asg) => {
                const sub = (enrollment.assignmentSubmissions || []).find((s) => s.assignmentId === asg.id);
                return (
                  <div key={asg.id} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: 14, marginBottom: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <strong>{asg.title}</strong>
                        <p style={{ fontSize: 12.5, color: 'var(--text-muted)', margin: '4px 0' }}>{asg.instructions}</p>
                      </div>
                      <span className="badge badge-purple">Max: {asg.maxPoints} pts</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, borderTop: '1px dashed var(--line)', paddingTop: 8 }}>
                      <div>
                        {sub ? (
                          sub.status === 'graded' ? (
                            <>
                              <span className="badge badge-green">
                                Graded: {sub.grade} / {asg.maxPoints} pts
                              </span>
                              {sub.feedback && (
                                <small style={{ color: 'var(--text-muted)', marginLeft: 6 }}>&quot;{sub.feedback}&quot;</small>
                              )}
                            </>
                          ) : (
                            <span className="badge badge-amber">Submitted (Pending Review)</span>
                          )
                        ) : (
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Not submitted yet</span>
                        )}
                      </div>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => openSubmitAssignment(asg)}>
                        {sub ? 'Update Link' : 'Submit Assignment'}
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No assignments required for this course.</p>
            )}
          </div>

          <div className="card">
            <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 17 }}>Final Assessment (Pass Mark: 50%)</h2>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  Mandatory certification exam. All course modules must be completed sequentially to unlock.
                </div>
              </div>
              {enrollment.finalScore !== null && enrollment.finalScore !== undefined && (
                <span className={`badge ${enrollment.finalPassed ? 'badge-green' : 'badge-red'}`}>
                  Score: {enrollment.finalScore}% ({enrollment.finalPassed ? 'Passed' : 'Failed'})
                </span>
              )}
            </div>

            {!allMaterialsDone ? (
              <div style={{ background: '#FFFBEB', border: '1px dashed #F59E0B', padding: 20, borderRadius: 8, textAlign: 'center', color: '#92400E', marginTop: 10 }}>
                <div style={{ fontWeight: 700, fontSize: 14.5 }}>Assessment Locked: Modules Incomplete</div>
                <p style={{ fontSize: 12.5, margin: '6px 0 0', color: '#B45309' }}>
                  You have completed {completedCount} of {approvedMats.length} modules. All modules must be viewed and completed before the final assessment can be opened.
                </p>
              </div>
            ) : finalQuestions.length === 0 ? (
              <div style={{ background: '#F8FAFC', border: '1px dashed var(--line)', padding: 20, borderRadius: 8, textAlign: 'center', color: 'var(--text-muted)', marginTop: 10 }}>
                <div style={{ fontWeight: 700, fontSize: 14.5, color: '#0F172A' }}>All Modules Completed — Final Assessment Not Configured Yet</div>
                <p style={{ fontSize: 12.5, margin: '6px 0 0' }}>
                  The course mentor has not added any MCQ questions to the final assessment yet.
                </p>
              </div>
            ) : (
              <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', padding: 18, borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <strong style={{ color: '#059669', fontSize: 14.5 }}>All Modules Completed — Final Exam Unlocked!</strong>
                  <p style={{ fontSize: 12.5, color: '#047857', margin: '3px 0 0' }}>
                    Score 50% or higher to submit your certificate request for Mentor and Admin approval.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button type="button" className="btn btn-success" onClick={openFinalQuiz}>
                    {enrollment.finalScore !== null && enrollment.finalScore !== undefined
                      ? 'Retake Final Assessment'
                      : 'Take Final Assessment'}
                  </button>
                  {enrollment.finalPassed && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => navigateTo('Certificates', null, true)}
                    >
                      View Certificate Status &#8599;
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <DiscussionBoard course={course} />
        </div>

        <div className="card" style={{ height: 'fit-content' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 15 }}>
              Modules ({completedCount} / {approvedMats.length})
            </h3>
            <span className={`badge ${allMaterialsDone ? 'badge-green' : 'badge-blue'}`} style={{ fontSize: 11 }}>
              {allMaterialsDone ? 'Completed' : 'In Progress'}
            </span>
          </div>

          <div className="lesson-list">
            {approvedMats.length > 0 ? (
              approvedMats.map((m, idx) => {
                const isDone = completed.includes(m.id);
                const isCur = idx === activeMaterialIndex;
                let isUnlocked = true;
                for (let i = 0; i < idx; i++) {
                  if (!completed.includes(approvedMats[i].id)) {
                    isUnlocked = false;
                    break;
                  }
                }
                const label =
                  m.type === 'type_content' || m.type === 'text'
                    ? 'Typed Notes'
                    : m.type === 'pdf'
                    ? 'PDF Document'
                    : m.type === 'text_pdf'
                    ? 'Content + PDF'
                    : m.type === 'both'
                    ? 'Video + PDF'
                    : 'Video';

                return (
                  <div
                    key={m.id}
                    className={`lesson-item ${isCur ? 'active' : ''} ${!isUnlocked ? 'locked' : ''}`}
                    style={!isUnlocked ? { opacity: 0.6, cursor: 'not-allowed' } : { cursor: 'pointer' }}
                    onClick={() => {
                      if (isUnlocked) selectMaterialIndex(idx);
                      else window.alert(`Module ${idx + 1} is locked. Please complete the preceding modules first.`);
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, overflow: 'hidden' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          fontSize: 11,
                          fontWeight: 700,
                          flexShrink: 0,
                          background: isDone ? '#10B981' : isUnlocked ? '#E2E8F0' : '#F1F5F9',
                          color: isDone ? '#FFFFFF' : isUnlocked ? '#475569' : '#94A3B8',
                        }}
                      >
                        {isDone ? <IconCheck size={12} strokeWidth={3} /> : isUnlocked ? idx + 1 : <IconLock />}
                      </span>
                      <div style={{ overflow: 'hidden' }}>
                        <div style={{ fontSize: 13, fontWeight: isCur ? 700 : 500, textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                          {m.title}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{label}</div>
                      </div>
                    </div>
                    <div>
                      {isDone ? (
                        <span style={{ color: '#10B981', fontWeight: 600, fontSize: 12 }}>Done</span>
                      ) : isUnlocked ? (
                        <span className="badge badge-purple" style={{ fontSize: 10.5 }}>
                          Next
                        </span>
                      ) : (
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Locked</span>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>No approved materials.</p>
            )}
          </div>
        </div>
      </div>

      <Modal
        isOpen={Boolean(asgModal)}
        title="Submit Assignment"
        onClose={() => setAsgModal(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAsgModal(null)}>
              Cancel
            </button>
            <button type="submit" form="asg-sub-form" className="btn btn-sm">
              Submit
            </button>
          </>
        }
      >
        <form id="asg-sub-form" onSubmit={handleAssignmentSubmit}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label>
              Submission Link (Google Drive / GitHub / PDF)
              <input
                type="url"
                value={asgForm.link}
                onChange={(e) => setAsgForm((p) => ({ ...p, link: e.target.value }))}
                required
                placeholder="https://..."
              />
            </label>
            <label>
              Student Remarks / Notes
              <textarea
                value={asgForm.notes}
                onChange={(e) => setAsgForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Notes for mentor..."
              />
            </label>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={showFinalQuiz}
        title={`Final Assessment: ${course.title}`}
        onClose={() => setShowFinalQuiz(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowFinalQuiz(false)}>
              Cancel
            </button>
            <button type="submit" form="mcq-form" className="btn btn-sm">
              Submit Final Assessment
            </button>
          </>
        }
      >
        <form id="mcq-form" onSubmit={handleGradeFinalAssessment}>
          <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 13, color: '#1E40AF' }}>
            Answer the multiple-choice questions below. <strong>Pass mark is 50%</strong>. Achieving &ge; 50% will submit your completion certificate for Mentor and Admin approval.
          </div>
          <div className="quiz-box">
            {finalQuestions.map((q, qIdx) => (
              <div key={qIdx} className="quiz-q" style={{ marginBottom: 4 }}>
                <strong style={{ fontSize: 14 }}>
                  {qIdx + 1}. {q.q}
                </strong>
                <div className="quiz-options">
                  {q.options.map((opt, optIdx) => {
                    const selected = String(finalAnswers[qIdx]) === String(optIdx);
                    return (
                      <label key={optIdx} className={`quiz-option ${selected ? 'selected' : ''}`}>
                        <input
                          type="radio"
                          name={`q_${qIdx}`}
                          value={optIdx}
                          checked={selected}
                          onChange={() => setFinalAnswers((p) => ({ ...p, [qIdx]: optIdx }))}
                          required
                        />
                        <span style={{ fontSize: 13 }}>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </form>
      </Modal>
    </>
  );
}
