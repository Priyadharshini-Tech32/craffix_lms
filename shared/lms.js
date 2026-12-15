export function getCourseAssessmentQuestions(course) {
  if (Array.isArray(course?.assessment?.questions)) {
    return course.assessment.questions;
  }
  return [];
}

export function isDeadlineExpired(deadlineStr) {
  if (!deadlineStr) return false;
  const today = new Date().toISOString().split('T')[0];
  return deadlineStr < today;
}
