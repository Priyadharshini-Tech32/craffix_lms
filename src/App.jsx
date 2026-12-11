import React, { lazy, Suspense } from 'react';
import { LmsProvider, useLms } from './context/LmsContext';
import { AuthView } from './components/AuthView';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ProfileModals } from './components/ProfileModals';

// Code-split pages for fast initial load
const DashboardPage = lazy(() => import('./pages/common/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ApprovalsPage = lazy(() => import('./pages/admin/ApprovalsPage').then((m) => ({ default: m.ApprovalsPage })));
const MentorsPage = lazy(() => import('./pages/admin/MentorsPage').then((m) => ({ default: m.MentorsPage })));
const StudentsPage = lazy(() => import('./pages/admin/StudentsPage').then((m) => ({ default: m.StudentsPage })));
const AdminCoursesPage = lazy(() => import('./pages/admin/AdminCoursesPage').then((m) => ({ default: m.AdminCoursesPage })));
const MentorCoursesPage = lazy(() => import('./pages/mentor/MentorCoursesPage').then((m) => ({ default: m.MentorCoursesPage })));
const CourseEditorPage = lazy(() => import('./pages/mentor/CourseEditorPage').then((m) => ({ default: m.CourseEditorPage })));
const GradeSubmissionsPage = lazy(() => import('./pages/mentor/GradeSubmissionsPage').then((m) => ({ default: m.GradeSubmissionsPage })));
const StudentReportsPage = lazy(() => import('./pages/mentor/StudentReportsPage').then((m) => ({ default: m.StudentReportsPage })));
const MentorCertificatesPage = lazy(() => import('./pages/mentor/MentorCertificatesPage').then((m) => ({ default: m.MentorCertificatesPage })));
const BrowseCoursesPage = lazy(() => import('./pages/student/BrowseCoursesPage').then((m) => ({ default: m.BrowseCoursesPage })));
const StudentMyCoursesPage = lazy(() => import('./pages/student/StudentMyCoursesPage').then((m) => ({ default: m.StudentMyCoursesPage })));
const CoursePlayerPage = lazy(() => import('./pages/student/CoursePlayerPage').then((m) => ({ default: m.CoursePlayerPage })));
const WebinarsPage = lazy(() => import('./pages/common/WebinarsPage').then((m) => ({ default: m.WebinarsPage })));
const InternshipsPage = lazy(() => import('./pages/common/InternshipsPage').then((m) => ({ default: m.InternshipsPage })));
const CertificatesPage = lazy(() => import('./pages/student/CertificatesPage').then((m) => ({ default: m.CertificatesPage })));
const NotificationsPage = lazy(() => import('./pages/common/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const SettingsPage = lazy(() => import('./pages/common/SettingsPage').then((m) => ({ default: m.SettingsPage })));

function MainContent() {
  const { currentUser, currentNav, navPayload } = useLms();

  switch (currentNav) {
    case 'Dashboard':
      return <DashboardPage />;
    case 'Approvals':
      return <ApprovalsPage />;
    case 'Mentors':
      return <MentorsPage />;
    case 'Students':
      return <StudentsPage />;
    case 'Courses':
      return <AdminCoursesPage />;
    case 'My Courses':
      return currentUser.role === 'mentor' ? <MentorCoursesPage /> : <StudentMyCoursesPage />;
    case 'course_editor':
      return <CourseEditorPage courseId={navPayload} />;
    case 'Grade Submissions':
      return <GradeSubmissionsPage />;
    case 'Student Reports':
      return <StudentReportsPage />;
    case 'Approve Certificates':
      return <MentorCertificatesPage />;
    case 'Browse Courses':
      return <BrowseCoursesPage />;
    case 'course_player':
      return <CoursePlayerPage courseId={navPayload} />;
    case 'Webinars':
      return <WebinarsPage />;
    case 'Internships':
      return <InternshipsPage />;
    case 'Certificates':
      return <CertificatesPage />;
    case 'Notification':
      return <NotificationsPage />;
    case 'Setting':
      return <SettingsPage />;
    default:
      return <DashboardPage />;
  }
}

function AppShell() {
  const { currentUser, loadingAuth, alertState } = useLms();

  if (loadingAuth) {
    return (
      <div className="auth">
        <div className="card auth-card" style={{ textAlign: 'center', padding: 36 }}>
          <div className="logo-plate">
            <img src="/logo.png" alt="Craffix LMS" />
          </div>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14 }}>Connecting to Craffix LMS server...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthView />;
  }

  return (
    <div className="shell">
      <Sidebar />
      <div className="main">
        <Header />
        {alertState && <div className={`app-alert app-alert-${alertState.type || 'info'}`}>{alertState.msg}</div>}
        <main>
          <Suspense fallback={<div className="card">Loading view...</div>}>
            <MainContent />
          </Suspense>
        </main>
        <Footer />
      </div>
      <ProfileModals />
    </div>
  );
}

export default function App() {
  return (
    <LmsProvider>
      <AppShell />
    </LmsProvider>
  );
}
