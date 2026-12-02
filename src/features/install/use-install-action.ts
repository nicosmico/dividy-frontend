import { useState } from 'react';

import { track, type InstallSource } from '@/lib/analytics';
import { promptInstall, useInstallPlatform } from './install-store';
import { canInvite, type InstallPlatform } from './platform';

/**
 * What the install buttons do: with a captured prompt, show the browser's
 * dialog; anywhere else, open the guide. `guideOpen` / `setGuideOpen` drive
 * `<InstallGuide>`.
 */
export function useInstallAction(source: InstallSource): {
  platform: InstallPlatform;
  invitable: boolean;
  start: () => void;
  guideOpen: boolean;
  setGuideOpen: (open: boolean) => void;
} {
  const platform = useInstallPlatform();
  const [guideOpen, setGuideOpen] = useState(false);
  return {
    platform,
    invitable: canInvite(platform),
    start: () => {
      track('install_clicked', { platform, source });
      if (platform === 'android-prompt') void promptInstall(source);
      else setGuideOpen(true);
    },
    guideOpen,
    setGuideOpen,
  };
}
