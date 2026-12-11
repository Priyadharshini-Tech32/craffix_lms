export function getCourseAssessmentQuestions(course) {
  if (course?.assessment?.questions?.length > 0) {
    return course.assessment.questions;
  }
  const courseTitle = course?.title || 'this course';
  return [
    {
      q: `What is the primary architectural principle emphasized in ${courseTitle}?`,
      options: [
        'Modular design, clean code standards, and systematic validation',
        'Skipping foundational architecture guidelines and documentation',
        'Directly modifying production databases without backups',
        'Manual repetitive deployment without version control',
      ],
      answer: 0,
    },
    {
      q: 'Which practice ensures high reliability, security, and scalability in engineering projects?',
      options: [
        'Automated testing, error logging, and continuous integration',
        'Hardcoding secret keys and credentials in public repositories',
        'Disabling all runtime security validations',
        'Avoiding peer code reviews and unit tests',
      ],
      answer: 0,
    },
    {
      q: 'What minimum score is required on the Craffix LMS assessment to earn the verified certificate?',
      options: ['25%', '35%', '50%', '75%'],
      answer: 2,
    },
    {
      q: 'What prerequisite must be satisfied before taking this final course certification exam?',
      options: [
        'All course learning modules must be opened and completed sequentially',
        'Only reading the first module is necessary',
        'No modules need to be viewed',
        'Submitting manual offline paperwork',
      ],
      answer: 0,
    },
  ];
}

export function isDeadlineExpired(deadlineStr) {
  if (!deadlineStr) return false;
  const today = new Date().toISOString().split('T')[0];
  return deadlineStr < today;
}
