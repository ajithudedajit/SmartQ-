import { lazy, Suspense, useState } from 'react';
import { useAuth } from './context/AuthContext';
import AuthView from './components/auth/AuthView';
import { LandingScreen, WorkspaceLoading } from './components/LandingScreen';

const Workspace = lazy(() => import('./Workspace'));

export default function App() {
  const { currentUser, userRole, loading: authLoading } = useAuth();
  const [showLanding, setShowLanding] = useState(false);
  const [requestedView, setRequestedView] = useState(null);
  // 1. Session Restoration Loading Gate
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#090808] flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="w-14 h-14 rounded-2xl bg-[#171313] border border-[rgba(210,170,150,0.25)] flex items-center justify-center text-[#EF3445] font-serif font-bold text-2xl shadow-[0_0_30px_rgba(201,31,50,0.25)] animate-pulse mb-4">
          Q
        </div>
        <p className="text-sm font-medium text-[#F1E7D8] tracking-wide">
          Restoring SmartQ Session...
        </p>
        <p className="text-xs text-[#B9B0A8] mt-1 font-mono">
          Verifying credentials and academic role access
        </p>
      </div>
    );
  }

  if (showLanding) {
    return (
      <LandingScreen
        onGetStarted={() => {
          setRequestedView(null);
          setShowLanding(false);
        }}
        onNavigateToSection={section => {
          setRequestedView(section);
          setShowLanding(false);
        }}
      />
    );
  }

  // 3. Unauthenticated Gate: Direct to Unified Auth Portal
  if (!currentUser) {
    return <AuthView onReturnHome={() => setShowLanding(true)} />;
  }

  return (
    <Suspense fallback={<WorkspaceLoading />}>
      <Workspace
        key={currentUser.uid}
        currentUser={currentUser}
        userRole={userRole}
        requestedView={requestedView}
      />
    </Suspense>
  );
}
