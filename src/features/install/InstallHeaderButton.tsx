import { Download } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { LazyInstallGuide } from './LazyInstallGuide';
import { useInstallAction } from './use-install-action';

/** Header icon: install now (prompt) or open the guide. Nothing when it does not apply. */
export function InstallHeaderButton() {
  const { invitable, start, guideOpen, setGuideOpen } =
    useInstallAction('header');
  if (!invitable) return null;
  return (
    <>
      <Button
        variant='ghost'
        size='icon'
        aria-label='Instalar app'
        onClick={start}
      >
        <Download aria-hidden='true' />
      </Button>
      {guideOpen && <LazyInstallGuide open onOpenChange={setGuideOpen} />}
    </>
  );
}
