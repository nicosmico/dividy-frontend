import { Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { track } from '@/lib/analytics';
import { LazyInstallGuide } from './LazyInstallGuide';
import {
  dismissInvite,
  isDismissed,
  MIN_VISITS,
  readVisits,
} from './invite-storage';
import { useInstallAction } from './use-install-action';

/**
 * Invitation to install, at the top of "Mis grupos". Strict on purpose: only
 * when the app can be installed here, the person has a group with expenses
 * (it already proved useful), it is not their first session, and they did not
 * say "Ahora no". Inline, never a modal.
 */
export function InstallCard({ hasExpenses }: { hasExpenses: boolean }) {
  const { platform, invitable, start, guideOpen, setGuideOpen } =
    useInstallAction('card');
  const [eligibleByHistory] = useState(
    () => readVisits() >= MIN_VISITS && !isDismissed()
  );
  const [dismissed, setDismissed] = useState(false);

  const visible = invitable && hasExpenses && eligibleByHistory && !dismissed;
  useEffect(() => {
    if (visible) track('install_card_shown');
  }, [visible]);

  if (!visible) return null;

  return (
    <>
      <Card
        role='region'
        aria-labelledby='install-card-title'
        className='gap-3 rounded-card p-[1.125rem]'
      >
        <div className='flex items-start gap-3'>
          <Smartphone
            aria-hidden='true'
            className='mt-0.5 size-5 shrink-0 text-brand'
          />
          <div className='grid gap-1'>
            <h2 id='install-card-title' className='font-semibold'>
              ¿Quieres Divizy como app en tu teléfono?
            </h2>
            <p className='text-sm text-muted-foreground'>
              Buena noticia: no tienes que descargar nada de una tienda.
              Agrégala a tu pantalla de inicio y se abre como cualquier app,
              incluso sin internet.
            </p>
          </div>
        </div>
        <div className='flex flex-wrap justify-end gap-2'>
          <Button
            variant='ghost'
            onClick={() => {
              dismissInvite();
              track('install_card_dismissed');
              setDismissed(true);
            }}
          >
            Ahora no
          </Button>
          <Button onClick={start}>
            {platform === 'android-prompt' ? 'Agregar a inicio' : 'Ver cómo'}
          </Button>
        </div>
      </Card>
      {guideOpen && <LazyInstallGuide open onOpenChange={setGuideOpen} />}
    </>
  );
}
