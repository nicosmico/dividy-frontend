import { Check, Download, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';

import {
  ResponsiveDialog,
  ResponsiveDialogFooter,
} from '@/components/responsive-dialog';
import { Button } from '@/components/ui/button';
import { decideSnapshotSave, type Snapshot } from '@/domain';
import { formatDateTime } from '@/lib/dates';
import { restoreFocusIfLost } from '@/lib/focus';
import { useSaveSnapshot, useSnapshot } from '../data/snapshot-queries';

/**
 * "Guardar en mi celular" for a snapshot opened from a link. What it offers
 * depends on what is already saved for the same group (`decideSnapshotSave`):
 * save it, update an older capture, a "Ya está guardada en Mis grupos" note
 * for the same one, or a
 * warning with a way to the newer capture that is already saved. Saving and
 * updating ask first, explaining what is kept: a read-only capture that does
 * not update by itself (unlike "Hacer una copia editable").
 */
export function SaveSnapshotControls({ snapshot }: { snapshot: Snapshot }) {
  const saved = useSnapshot(snapshot.sourceGroupId);
  const { save, isPending } = useSaveSnapshot();
  const [open, setOpen] = useState(false);

  if (saved.isPending) {
    return (
      <Button disabled>
        <Download aria-hidden='true' /> Guardar en mi celular
      </Button>
    );
  }
  const existing = saved.data ?? null;
  const decision = decideSnapshotSave(existing, snapshot);

  if (decision === 'older' && existing) {
    return (
      <div
        role='status'
        className='grid gap-2 rounded-card border bg-card p-3 text-sm'
      >
        <p>
          Ya tienes guardada una captura más nueva (del{' '}
          <time dateTime={existing.takenAt}>
            {formatDateTime(existing.takenAt)}
          </time>
          ).
        </p>
        <Button asChild variant='outline'>
          <Link to={`/shared/${existing.sourceGroupId}/expenses`}>
            Ver la más nueva
          </Link>
        </Button>
      </div>
    );
  }

  if (decision === 'same') {
    return (
      <p
        role='status'
        className='flex items-center justify-center gap-2 rounded-card border bg-card px-3 py-2.5 text-sm font-medium'
      >
        <Check aria-hidden='true' className='size-4 text-positive' />
        Ya está guardada en Mis grupos
      </p>
    );
  }

  async function saveNow() {
    const outcome = await save(snapshot);
    if (outcome.status === 'failed') return;
    setOpen(false);
    if (outcome.status === 'save')
      toast.success('Captura guardada en Mis grupos');
    else if (outcome.status === 'replace') toast.success('Captura actualizada');
    // The button that had focus changed into another one.
    restoreFocusIfLost();
  }

  const replacing = decision === 'replace' && existing !== null;
  const Icon = replacing ? RefreshCw : Download;
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Icon aria-hidden='true' />
        {replacing ? 'Actualizar captura guardada' : 'Guardar en mi celular'}
      </Button>
      <ResponsiveDialog
        open={open}
        onOpenChange={setOpen}
        title={
          replacing
            ? '¿Actualizar la captura guardada?'
            : '¿Guardar esta captura en tu celular?'
        }
        description={
          replacing
            ? `Reemplaza la que tienes guardada, del ${formatDateTime(existing.takenAt)}, por esta, del ${formatDateTime(snapshot.takenAt)}. Sigue siendo solo para ver.`
            : 'Queda en Mis grupos, en «Compartidos conmigo», para verla sin el link.'
        }
      >
        {!replacing && (
          <ul className='grid list-disc gap-1.5 pl-5 text-sm text-muted-foreground'>
            <li>Es solo para ver: no se puede editar.</li>
            <li>
              No se actualiza sola. Si te comparten un link más nuevo de este
              grupo, puedes reemplazarla.
            </li>
            <li>Para anotar gastos tú, usa «Hacer una copia editable».</li>
          </ul>
        )}
        <ResponsiveDialogFooter>
          <Button
            type='button'
            variant='outline'
            onClick={() => setOpen(false)}
          >
            Cancelar
          </Button>
          <Button
            type='button'
            disabled={isPending}
            onClick={() => void saveNow()}
          >
            {replacing ? 'Actualizar' : 'Guardar'}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialog>
    </>
  );
}
