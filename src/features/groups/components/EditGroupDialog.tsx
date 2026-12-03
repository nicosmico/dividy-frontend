import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import { FormField } from '@/components/form-field';
import {
  ResponsiveDialog,
  ResponsiveDialogFooter,
} from '@/components/responsive-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { EntityIcon } from '@/features/icons';
import {
  canChangeCurrency,
  canDisableRecordPayments,
  isRecordingPayments,
  RECORD_PAYMENTS_LOCKED_MESSAGE,
  setRecordPayments,
  changeCurrency,
  MAX_GROUP_NAME_LENGTH,
  renameGroup,
  validateGroupName,
  type CurrencyCode,
  type Group,
} from '@/domain';
import { track } from '@/lib/analytics';
import { isInfrastructureError, useGroupOperation } from '../data';
import { CurrencyField } from './CurrencyField';

interface EditGroupDialogProps {
  group: Group;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditGroupDialog({
  group,
  open,
  onOpenChange,
}: EditGroupDialogProps) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title='Editar grupo'
    >
      <EditGroupForm group={group} onDone={() => onOpenChange(false)} />
    </ResponsiveDialog>
  );
}

function EditGroupForm({
  group,
  onDone,
}: {
  group: Group;
  onDone: () => void;
}) {
  const operation = useGroupOperation(group.id);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<{
    name: string;
    currency: CurrencyCode;
    recordPayments: boolean;
  }>({
    defaultValues: {
      name: group.name,
      currency: group.currency,
      recordPayments: isRecordingPayments(group),
    },
  });
  const draftName = useWatch({ control, name: 'name' });

  const locked = !canChangeCurrency(group);
  const paymentsLocked = !canDisableRecordPayments(group);

  const onSubmit = handleSubmit(async ({ name, currency, recordPayments }) => {
    const result = await operation.run((g) => {
      const renamed = renameGroup(g, name);
      if (!renamed.ok) return renamed;
      const changed = changeCurrency(renamed.value, currency);
      return changed.ok
        ? setRecordPayments(changed.value, recordPayments)
        : changed;
    });
    if (result.ok) {
      if (!isRecordingPayments(result.previous) && recordPayments) {
        track('payments_enabled', { source: 'group_settings' });
      }
      toast.success('Grupo actualizado');
      onDone();
    } else if (!isInfrastructureError(result.error)) {
      setError(result.error.code === 'currency_locked' ? 'currency' : 'name', {
        message: result.error.message,
      });
    }
  });

  return (
    <form
      onSubmit={onSubmit}
      className='grid grid-cols-[minmax(0,1fr)] gap-4'
      noValidate
    >
      <FormField
        label='Nombre del grupo'
        error={errors.name?.message}
        counter={{ length: draftName.length, max: MAX_GROUP_NAME_LENGTH }}
      >
        {(control) => (
          <div className='flex items-center gap-2.5'>
            <EntityIcon text={draftName} kind='group' size='header' />
            <Input
              {...control}
              autoComplete='off'
              {...register('name', {
                validate: (value) => {
                  const result = validateGroupName(value);
                  return result.ok || result.error.message;
                },
              })}
            />
          </div>
        )}
      </FormField>
      <Controller
        control={control}
        name='currency'
        render={({ field }) => (
          <CurrencyField
            value={field.value}
            onValueChange={field.onChange}
            locked={locked}
            error={errors.currency?.message}
          />
        )}
      />
      <Controller
        control={control}
        name='recordPayments'
        render={({ field }) => (
          <div className='grid gap-1.5'>
            <div className='flex items-center justify-between gap-3'>
              <Label htmlFor='group-record-payments'>Registrar pagos</Label>
              {/* Radix adds a hidden checkbox inside a form and shifts it left by
                  its own width: `relative` keeps it inside the row, not off the sheet. */}
              <span className='relative inline-flex'>
                <Switch
                  id='group-record-payments'
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={paymentsLocked}
                  aria-describedby='group-record-payments-hint'
                />
              </span>
            </div>
            <p
              id='group-record-payments-hint'
              className='text-sm text-muted-foreground'
            >
              Anota las transferencias que ya se hicieron para que los saldos
              queden al día. Útil en viajes largos o en la casa.
              {paymentsLocked && ` ${RECORD_PAYMENTS_LOCKED_MESSAGE}`}
            </p>
          </div>
        )}
      />
      <ResponsiveDialogFooter>
        <Button type='button' variant='outline' onClick={onDone}>
          Cancelar
        </Button>
        <Button type='submit' disabled={operation.isPending}>
          Guardar
        </Button>
      </ResponsiveDialogFooter>
    </form>
  );
}
