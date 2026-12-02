import { Copy } from 'lucide-react';
import { toast } from 'sonner';

import { ResponsiveDialog } from '@/components/responsive-dialog';
import { Button } from '@/components/ui/button';
import { guideFor } from './guide-steps';
import { useInstallPlatform } from './install-store';

async function copyLink() {
  const url = window.location.href;
  try {
    await navigator.clipboard.writeText(url);
    toast.success('Link copiado');
  } catch {
    toast.error('No pudimos copiar el link', { description: url });
  }
}

/** "Instala Divizy como app": the steps for this browser. */
export function InstallGuide({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const platform = useInstallPlatform();
  const guide = guideFor(platform);
  const steps = guide?.steps ?? [];
  const description =
    platform === 'in-app'
      ? 'Sin tienda de apps: se agrega desde el navegador y se abre como cualquier app.'
      : `Estás en ${guide?.browser ?? 'tu navegador'}: son ${steps.length} pasos, sin tienda de apps.`;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title='Instala Divizy como app'
      description={description}
    >
      <div className='grid grid-cols-[minmax(0,1fr)] gap-4 pb-2'>
        {platform === 'in-app' ? (
          <>
            <p className='text-sm'>
              Desde esta aplicación no se puede instalar. Abre el link en Safari
              o en Chrome y sigue las instrucciones desde ahí.
            </p>
            <Button variant='outline' onClick={() => void copyLink()}>
              <Copy /> Copiar link
            </Button>
          </>
        ) : (
          <ol className='grid gap-4'>
            {steps.map((step, index) => (
              <li key={step.text} className='grid gap-2'>
                <p className='flex gap-3 text-sm'>
                  <span
                    aria-hidden='true'
                    className='flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground'
                  >
                    {index + 1}
                  </span>
                  <span className='pt-0.5'>
                    {step.text}
                    {step.icon && (
                      <step.icon
                        aria-hidden='true'
                        className='ml-1.5 inline size-4 align-[-3px] text-muted-foreground'
                      />
                    )}
                  </span>
                </p>
                {step.image && (
                  <img
                    src={step.image.src}
                    width={step.image.width}
                    height={step.image.height}
                    alt={step.image.alt}
                    loading='lazy'
                    decoding='async'
                    className='h-auto w-full max-w-xs rounded-tile border'
                  />
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </ResponsiveDialog>
  );
}
