import { Button } from '@/components/ui/button';
import { LazyInstallGuide } from './LazyInstallGuide';
import { useInstallAction } from './use-install-action';

/** Answer of the FAQ question "¿Se puede instalar como app?". */
export function FaqInstallAnswer() {
  const { platform, invitable, start, guideOpen, setGuideOpen } =
    useInstallAction('faq');
  return (
    <>
      <p>
        Sí, y no necesitas una tienda de apps. Divizy se agrega a la pantalla de
        inicio desde el navegador y se abre como cualquier app, incluso sin
        internet.
      </p>
      {invitable ? (
        <Button variant='outline' className='w-fit' onClick={start}>
          {platform === 'android-prompt' ? 'Agregar a inicio' : 'Ver cómo'}
        </Button>
      ) : (
        <p>
          En iPhone, toca Compartir y elige «Agregar a inicio». En Android, abre
          el menú ⋮ del navegador y elige «Instalar».
        </p>
      )}
      {guideOpen && <LazyInstallGuide open onOpenChange={setGuideOpen} />}
    </>
  );
}
