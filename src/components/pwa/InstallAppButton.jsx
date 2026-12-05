import { useState, useEffect } from 'react';
import { Download } from 'lucide-react';
import {
  getPwaInstallState,
  subscribePwaInstallState,
  triggerPwaInstall,
} from '../../lib/pwa';

/**
 * InstallAppButton.jsx
 * Renders an "Install App" button strictly when the browser emits
 * `beforeinstallprompt` and the app is not yet installed in standalone mode.
 * Automatically hides after installation (`appinstalled` or prompt accepted).
 */
export default function InstallAppButton() {
  const [installState, setInstallState] = useState(() => getPwaInstallState());

  useEffect(() => {
    return subscribePwaInstallState(setInstallState);
  }, []);

  if (!installState.canInstall || installState.isInstalled) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={triggerPwaInstall}
      className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-[#240B10] hover:bg-[#3A1019] border border-[rgba(239,52,69,0.6)] text-[11px] sm:text-[12px] font-medium text-[#F1E7D8] hover:text-white transition-colors cursor-pointer shrink-0"
      title="Install SmartQ as an app on your device"
    >
      <Download className="w-3.5 h-3.5 text-[#EF3445] shrink-0" />
      <span>Install App</span>
    </button>
  );
}
