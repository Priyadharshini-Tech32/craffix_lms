export { getCourseAssessmentQuestions, isDeadlineExpired } from '../../shared/lms.js';

export const NAV_BY_ROLE = {
  admin: ['Dashboard', 'Approvals', 'Mentors', 'Students', 'Courses', 'Webinars', 'Internships', 'Certificates'],
  mentor: ['Dashboard', 'My Courses', 'Grade Submissions', 'Student Reports', 'Approve Certificates', 'Webinars'],
  student: ['Dashboard', 'Browse Courses', 'My Courses', 'Webinars', 'Internships', 'Certificates'],
};

export function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
