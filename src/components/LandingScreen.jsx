import { lazy, Suspense } from 'react';
import { LoaderCircle } from 'lucide-react';

const MasterLandingView = lazy(() => import('./MasterLandingView'));

export function WorkspaceLoading() {
  return (
    <div role="status" className="flex items-center justify-center gap-2 p-8 text-sm text-[#F1E7D8]">
      <LoaderCircle className="size-4 animate-spin" /> Loading workspace...
    </div>
  );
}

export function LandingScreen({ onGetStarted, onNavigateToSection }) {
  return (
    <Suspense fallback={<WorkspaceLoading />}>
      <MasterLandingView onGetStarted={onGetStarted} onNavigateToSection={onNavigateToSection} />
    </Suspense>
  );
}
