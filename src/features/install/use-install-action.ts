import { useState } from 'react';

import { promptInstall, useInstallPlatform } from './install-store';
import { canInvite, type InstallPlatform } from './platform';

/**
 * What the install buttons do: with a captured prompt, show the browser's
 * dialog; anywhere else, open the guide. `guideOpen` / `setGuideOpen` drive
 * `<InstallGuide>`.
 */
export function useInstallAction(): {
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
      if (platform === 'android-prompt') void promptInstall();
      else setGuideOpen(true);
    },
    guideOpen,
    setGuideOpen,
  };
}
