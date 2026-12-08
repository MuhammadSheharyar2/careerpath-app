import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { Splash, Screen, ErrorState } from './components/ui';
import { Welcome, Login, Register, ChooseRole } from './pages/auth';
import { Home, AcademicRecord, Assessment, ParentQuestionnaire, Done } from './pages/student';
import { Recommendations, CareerDetails, Compare } from './pages/careers';
import { Universities, UniversityDetails, Saved } from './pages/universities';
import { Profile, Settings } from './pages/account';
import { AdminOverview, AdminUsers, AdminUniversities } from './pages/admin';
import { Privacy, Terms } from './pages/legal';
import { CvProfile, TestResults, MockHome, MockRun } from './pages/extras';

// Only for signed-out visitors
function PublicOnly({ children }) {
  const { session } = useAuth();
  return session ? <Navigate to="/home" replace /> : children;
}

// Signed-in users only; optionally limited to some roles
function Private({ children, roles }) {
  const { session, profile, profileReady, profileError, refresh, signOut } = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  if (!profileReady) return <Splash />;
  if (!profile) {
    return (
      <Screen title="CareerPath" back={false}>
        <ErrorState
          title="Account not ready"
          text={profileError || 'Your profile was not found. Make sure supabase/schema.sql was run in Supabase, then try again.'}
          onRetry={refresh}
          secondary="Log out"
          onSecondary={signOut}
        />
      </Screen>
    );
  }
  if (!profile.onboarded) return <Navigate to="/choose-role" replace />;
  if (roles && !roles.includes(profile.role)) return <Navigate to={profile.role === 'admin' ? '/admin' : '/home'} replace />;
  return children;
}

function NeedsRole() {
  const { session, profile, profileReady } = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  if (!profileReady) return <Splash />;
  if (profile?.onboarded) return <Navigate to="/home" replace />;
  return <ChooseRole />;
}

const USER = ['student', 'parent'];

export default function App() {
  const { loading } = useAuth();
  if (loading) return <Splash />;
  return (
    <Routes>
      <Route path="/" element={<PublicOnly><Welcome /></PublicOnly>} />
      <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
      <Route path="/choose-role" element={<NeedsRole />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />

      <Route path="/home" element={<Private><Home /></Private>} />
      <Route path="/academic" element={<Private roles={USER}><AcademicRecord /></Private>} />
      <Route path="/assessment" element={<Private roles={USER}><Assessment /></Private>} />
      <Route path="/parent-questionnaire" element={<Private roles={USER}><ParentQuestionnaire /></Private>} />
      <Route path="/done" element={<Private roles={USER}><Done /></Private>} />
      <Route path="/cv" element={<Private roles={USER}><CvProfile /></Private>} />
      <Route path="/tests" element={<Private roles={USER}><TestResults /></Private>} />
      <Route path="/mock" element={<Private roles={USER}><MockHome /></Private>} />
      <Route path="/mock/:field" element={<Private roles={['student']}><MockRun /></Private>} />
      <Route path="/careers" element={<Private roles={USER}><Recommendations /></Private>} />
      <Route path="/careers/:slug" element={<Private roles={USER}><CareerDetails /></Private>} />
      <Route path="/compare" element={<Private roles={USER}><Compare /></Private>} />
      <Route path="/universities" element={<Private roles={USER}><Universities /></Private>} />
      <Route path="/universities/:id" element={<Private><UniversityDetails /></Private>} />
      <Route path="/saved" element={<Private roles={['student']}><Saved /></Private>} />
      <Route path="/profile" element={<Private><Profile /></Private>} />
      <Route path="/settings" element={<Private><Settings /></Private>} />

      <Route path="/admin" element={<Private roles={['admin']}><AdminOverview /></Private>} />
      <Route path="/admin/users" element={<Private roles={['admin']}><AdminUsers /></Private>} />
      <Route path="/admin/universities" element={<Private roles={['admin']}><AdminUniversities /></Private>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
