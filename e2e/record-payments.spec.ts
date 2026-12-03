import { expect, test } from '@playwright/test';

import { makeGroup } from '../src/domain/test-utils/fixtures';
import { openTab } from './navigation';
import { enablePayments, openEditGroup } from './payments';
import { seedGroups } from './seed';

const CARD = '¿Van a ir pagando de a poco?';

/** An asado: 45.000 paid by Ana, split among three. Payments are off. */
function asado() {
  return makeGroup({
    name: 'Asado',
    members: ['Ana', 'Beto', 'Carla'],
    expenses: [
      {
        id: 'e1',
        description: 'Carne',
        amount: 45000,
        payer: 'Ana',
        among: ['Ana', 'Beto', 'Carla'],
      },
    ],
  });
}

test('con los pagos apagados Saldos solo sugiere, y la tarjeta se ofrece una vez', async ({
  page,
}) => {
  await seedGroups(page, [asado()]);
  await page.goto('/groups/g1/balances');

  const transfers = page
    .getByRole('heading', { name: 'Para quedar al día' })
    .locator('xpath=ancestor::section[1]');
  await expect(transfers.getByRole('listitem')).toHaveCount(2);
  await expect(
    page.getByRole('button', { name: /^Marcar como pagado/ })
  ).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Pagos registrados' })
  ).toHaveCount(0);

  const card = page.getByRole('region', { name: CARD });
  await expect(card).toBeVisible();
  await expect(card).toContainText(
    'Activa «Registrar pagos» para anotar las transferencias que ya se hicieron'
  );

  // "Ahora no" hides it for good, even after a reload.
  await card.getByRole('button', { name: 'Ahora no' }).click();
  await expect(card).toBeHidden();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Para quedar al día' })
  ).toBeVisible();
  await expect(page.getByRole('region', { name: CARD })).toHaveCount(0);
});

test('"Activar" enciende los pagos y aparece "Marcar como pagado"', async ({
  page,
}) => {
  await seedGroups(page, [asado()]);
  await page.goto('/groups/g1/balances');

  const card = page.getByRole('region', { name: CARD });
  await card.getByRole('button', { name: 'Activar' }).click();
  await expect(page.getByText('Registrar pagos activado')).toBeVisible();
  await expect(card).toBeHidden();
  const pay = page.getByRole('button', { name: /^Marcar como pagado/ });
  await expect(pay).toHaveCount(2);

  await pay.first().click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Sí, registrar pago' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Pagos registrados' })
  ).toBeVisible();

  // It stays on after a reload, and the card never comes back.
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Pagos registrados' })
  ).toBeVisible();
  await expect(page.getByRole('region', { name: CARD })).toHaveCount(0);
});

test('el interruptor de "Editar grupo" enciende los pagos y se bloquea con pagos registrados', async ({
  page,
}) => {
  await seedGroups(page, [asado()]);
  await page.goto('/groups/g1/expenses');

  // Off: the switch is free.
  let dialog = await openEditGroup(page);
  const toggle = dialog.getByRole('switch', { name: 'Registrar pagos' });
  await expect(toggle).not.toBeChecked();
  await expect(toggle).toBeEnabled();
  await dialog.getByRole('button', { name: 'Cancelar' }).click();

  await enablePayments(page);
  await openTab(page, 'Saldos');
  await page
    .getByRole('button', { name: /^Marcar como pagado/ })
    .first()
    .click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Sí, registrar pago' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Pagos registrados' })
  ).toBeVisible();

  // With a payment it cannot be turned off, and it says what to do.
  dialog = await openEditGroup(page);
  const locked = dialog.getByRole('switch', { name: 'Registrar pagos' });
  await expect(locked).toBeChecked();
  await expect(locked).toBeDisabled();
  await expect(dialog).toContainText(
    'Para apagarlo, primero elimina los pagos registrados.'
  );
});

test('Mis grupos: apagado dice el total, encendido dice el estado', async ({
  page,
}) => {
  await seedGroups(page, [asado()]);
  await page.goto('/');

  const card = page.getByRole('link', { name: /Asado/ });
  await expect(card.getByText('Total: $45.000')).toBeVisible();
  await expect(card.getByText(/Pendiente|Al día/)).toHaveCount(0);

  await card.click();
  await enablePayments(page);
  await page.goto('/');
  await expect(
    page
      .getByRole('link', { name: /Asado/ })
      .getByText('Pendiente: $30.000 por saldar')
  ).toBeVisible();
});
