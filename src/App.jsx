import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { Splash, Screen, ErrorState, EmptyState } from './components/ui';
import { Landing } from './pages/landing';
import { Login, Register, ChooseRole, ForgotPassword, ResetPassword } from './pages/auth';
import { Home } from './pages/dashboard';
import { AcademicRecord, Assessment, ParentQuestionnaire, Done } from './pages/student';
import { Recommendations, CareerDetails, Compare } from './pages/careers';
import { Universities, UniversityDetails, Saved } from './pages/universities';
import { Skills } from './pages/skills';
import { Profile, Settings } from './pages/account';
import { Privacy, Terms, Methodology } from './pages/legal';

// Loaded only when opened (OCR engine and admin screens are large)
const Extras = () => import('./pages/extras');
const CvProfile = lazy(() => Extras().then((m) => ({ default: m.CvProfile })));
const TestResults = lazy(() => Extras().then((m) => ({ default: m.TestResults })));
const MockHome = lazy(() => Extras().then((m) => ({ default: m.MockHome })));
const MockRun = lazy(() => Extras().then((m) => ({ default: m.MockRun })));
const Admin = () => import('./pages/admin');
const AdminOverview = lazy(() => Admin().then((m) => ({ default: m.AdminOverview })));
const AdminUsers = lazy(() => Admin().then((m) => ({ default: m.AdminUsers })));
const AdminUniversities = lazy(() => Admin().then((m) => ({ default: m.AdminUniversities })));
const AdminCareers = lazy(() => Admin().then((m) => ({ default: m.AdminCareers })));
const AdminAssessment = lazy(() => Admin().then((m) => ({ default: m.AdminAssessment })));

// Only for signed-out visitors
function PublicOnly({ children }) {
  const { session, profile } = useAuth();
  if (!session) return children;
  return <Navigate to={profile?.role === 'admin' ? '/admin' : '/home'} replace />;
}

// Signed-in users only; optionally limited to some roles
function Private({ children, roles, denied }) {
  const { session, profile, profileReady, profileError, refresh, signOut } = useAuth();
  const location = useLocation();
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!profileReady) return <Splash />;
  if (!profile) {
    return (
      <Screen title="CareerPath" back={false}>
        <ErrorState
          title="Account not ready"
          text={profileError || 'Your profile was not found. Make sure the database setup (supabase/schema.sql) was run, then try again.'}
          onRetry={refresh}
          secondary="Log out"
          onSecondary={signOut}
        />
      </Screen>
    );
  }
  if (!profile.onboarded) return <Navigate to="/choose-role" replace />;
  if (roles && !roles.includes(profile.role)) {
    // Pages with a `denied` message explain the refusal instead of silently redirecting.
    if (denied) return <Screen title={denied.title}><EmptyState icon="lock" title={denied.heading} text={denied.text} action="Go to dashboard" onAction={() => window.location.assign(profile.role === 'admin' ? '/admin' : '/home')} /></Screen>;
    return <Navigate to={profile.role === 'admin' ? '/admin' : '/home'} replace />;
  }
  return <Suspense fallback={<Splash />}>{children}</Suspense>;
}

function NeedsRole() {
  const { session, profile, profileReady } = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  if (!profileReady) return <Splash />;
  if (profile?.onboarded) return <Navigate to="/home" replace />;
  return <ChooseRole />;
}

const USER = ['student', 'parent'];
const STUDENT = ['student'];
const ADMIN = ['admin'];
const PARENT_ONLY = ['parent'];
const PARENTS_ONLY_MSG = { title: 'Parent questionnaire', heading: 'Only parents can open this page', text: 'The parent questionnaire is filled by a parent from their own CareerPath account after linking to you. Share your link code (Profile) with your parent so they can answer it.' };

export default function App() {
  const { loading, recovering } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <Splash />;
  if (recovering && pathname !== '/reset-password') return <Navigate to="/reset-password" replace />;
  return (
    <Routes>
      <Route path="/" element={<PublicOnly><Landing /></PublicOnly>} />
      <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/choose-role" element={<NeedsRole />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/methodology" element={<Methodology />} />

      <Route path="/home" element={<Private><Home /></Private>} />
      <Route path="/academic" element={<Private roles={USER}><AcademicRecord /></Private>} />
      <Route path="/assessment" element={<Private roles={USER}><Assessment /></Private>} />
      <Route path="/parent-questionnaire" element={<Private roles={PARENT_ONLY} denied={PARENTS_ONLY_MSG}><ParentQuestionnaire /></Private>} />
      <Route path="/done" element={<Private roles={USER}><Done /></Private>} />
      <Route path="/cv" element={<Private roles={USER}><CvProfile /></Private>} />
      <Route path="/tests" element={<Private roles={USER}><TestResults /></Private>} />
      <Route path="/mock" element={<Private roles={USER}><MockHome /></Private>} />
      <Route path="/mock/:field" element={<Private roles={STUDENT}><MockRun /></Private>} />
      <Route path="/careers" element={<Private roles={USER}><Recommendations /></Private>} />
      <Route path="/careers/:slug" element={<Private roles={USER}><CareerDetails /></Private>} />
      <Route path="/compare" element={<Private roles={USER}><Compare /></Private>} />
      <Route path="/skills" element={<Private roles={USER}><Skills /></Private>} />
      <Route path="/universities" element={<Private roles={USER}><Universities /></Private>} />
      <Route path="/universities/:id" element={<Private><UniversityDetails /></Private>} />
      <Route path="/saved" element={<Private roles={STUDENT}><Saved /></Private>} />
      <Route path="/profile" element={<Private><Profile /></Private>} />
      <Route path="/settings" element={<Private><Settings /></Private>} />

      <Route path="/admin" element={<Private roles={ADMIN}><AdminOverview /></Private>} />
      <Route path="/admin/users" element={<Private roles={ADMIN}><AdminUsers /></Private>} />
      <Route path="/admin/universities" element={<Private roles={ADMIN}><AdminUniversities /></Private>} />
      <Route path="/admin/careers" element={<Private roles={ADMIN}><AdminCareers /></Private>} />
      <Route path="/admin/assessment" element={<Private roles={ADMIN}><AdminAssessment /></Private>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
