import { expect, test, type Locator, type Page } from '@playwright/test';

import { computeBalances, formatAmount, suggestTransfers } from '../src/domain';
import { makeGroup } from '../src/domain/test-utils/fixtures';
import { openTab } from './navigation';
import { enablePayments } from './payments';
import { seedGroups } from './seed';
import { skipViewerSheet } from './viewer';

async function createGroup(page: Page, name: string, members: string[]) {
  await page.goto('/groups/new');
  await page.getByLabel('Nombre del grupo').fill(name);
  const memberInput = page.getByRole('textbox', { name: 'Miembros' });
  for (const member of members) {
    await memberInput.fill(member);
    await memberInput.press('Enter');
  }
  await page.getByRole('button', { name: 'Crear grupo' }).click();
  await skipViewerSheet(page);
  await expect(page).toHaveURL(/\/groups\/[^/]+\/expenses$/);
}

interface NewExpense {
  description: string;
  amount: number;
  payer?: string;
  /** Members to leave out of the split. */
  without?: string[];
}

async function addExpense(page: Page, expense: NewExpense) {
  await page.getByRole('button', { name: 'Agregar gasto' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nuevo gasto' });
  await dialog.getByLabel('Descripción').fill(expense.description);
  await dialog
    .getByLabel('Monto', { exact: true })
    .fill(String(expense.amount));
  if (expense.payer) {
    await dialog.getByLabel('Pagado por').click();
    await page.getByRole('option', { name: expense.payer }).click();
  }
  for (const name of expense.without ?? []) {
    await dialog.getByRole('checkbox', { name }).click();
  }
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
}

/** The "Saldo por miembro" list (the chart above repeats the same words). */
function memberBalances(page: Page) {
  return page
    .getByRole('heading', { name: 'Saldo por miembro' })
    .locator('xpath=ancestor::section[1]');
}

/** Icon tiles and avatar moods are decorative: find them by class / data. */
function icon(scope: Page | Locator, name: string): Locator {
  return scope.locator(`[data-slot="entity-icon"] svg.lucide-${name}`);
}

function moods(scope: Locator) {
  return scope.locator('[data-mood]');
}

test('flujo completo: gastos, saldos exactos, marcar pagos y quedar al día', async ({
  page,
}) => {
  await createGroup(page, 'Viaje a Pucón', ['Ana', 'Beto', 'Carla']);
  await addExpense(page, { description: 'Supermercado', amount: 10000 });
  await addExpense(page, {
    description: 'Taxi',
    amount: 3000,
    payer: 'Beto',
    without: ['Carla'],
  });
  await expect(page.getByText('2 gastos')).toBeVisible();
  await expect(page.getByText('$13.000', { exact: true })).toBeVisible();

  await openTab(page, 'Saldos');

  // The same group computed by the domain: the UI must show those numbers.
  const group = makeGroup({
    members: ['Ana', 'Beto', 'Carla'],
    expenses: [
      {
        amount: 10000,
        payer: 'Ana',
        among: ['Ana', 'Beto', 'Carla'],
      },
      { amount: 3000, payer: 'Beto', among: ['Ana', 'Beto'] },
    ],
  });
  const balances = computeBalances(group);
  expect(balances.map((b) => b.balance)).toEqual([5166, -1833, -3333]);
  await expect(
    memberBalances(page).getByText(
      `Le deben ${formatAmount(balances[0].balance, 'CLP')}`
    )
  ).toBeVisible();
  await expect(
    memberBalances(page).getByText(
      `Debe ${formatAmount(-balances[1].balance, 'CLP')}`
    )
  ).toBeVisible();
  await expect(
    memberBalances(page).getByText(
      `Debe ${formatAmount(-balances[2].balance, 'CLP')}`
    )
  ).toBeVisible();

  const transfers = suggestTransfers(group);
  expect(transfers).toHaveLength(2);
  const list = page
    .getByRole('heading', { name: 'Para quedar al día' })
    .locator('xpath=ancestor::section[1]');
  for (const [i, t] of transfers.entries()) {
    const item = list.getByRole('listitem').nth(i);
    await expect(item).toContainText(`${t.fromId} → ${t.toId}`);
    await expect(item).toContainText(formatAmount(t.amount, 'CLP'));
  }

  // The breakdown lets anyone check Ana's number by hand.
  await page
    .getByRole('button', { name: /^Ana\s*(Le deben|Debe|Al día)/ })
    .click();
  await expect(page.getByText('Lo que gastó en el grupo')).toBeVisible();
  await expect(page.getByText('Su parte $3.334')).toBeVisible();

  // Sad only for whoever owes money; whoever is owed is happy (decision 237).
  const balanceList = page
    .getByRole('heading', { name: 'Saldo por miembro' })
    .locator('xpath=ancestor::section[1]');
  await expect(moods(balanceList)).toHaveCount(3);
  const expected = ['happy', 'sad', 'sad']; // balances 5166, -1833, -3333
  for (const [i, mood] of (await moods(balanceList).all()).entries()) {
    await expect(mood).toHaveAttribute('data-mood', expected[i]);
  }

  // Payments are off by default: turn them on, then mark every transfer as paid.
  await enablePayments(page);
  for (let remaining = transfers.length; remaining > 0; remaining--) {
    await page
      .getByRole('button', { name: /^Marcar como pagado/ })
      .first()
      .click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Sí, registrar pago' })
      .click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
  }
  await expect(page.getByText('¡Están al día! 🎉')).toBeVisible();
  await expect(
    page.getByRole('button', { name: /^Marcar como pagado/ })
  ).toHaveCount(0);
  // Once everything is settled, all the faces are happy.
  await expect(moods(balanceList)).toHaveCount(3);
  for (const mood of await moods(balanceList).all()) {
    await expect(mood).toHaveAttribute('data-mood', 'happy');
  }

  await page.reload();
  await expect(page.getByText('¡Están al día! 🎉')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Pagos registrados' })
  ).toBeVisible();
});

test('el ícono del gasto se deduce de la descripción, en el formulario y en la lista', async ({
  page,
}) => {
  await createGroup(page, 'Íconos', ['Ana', 'Beto']);
  await page.getByRole('button', { name: 'Agregar gasto' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nuevo gasto' });
  await expect(icon(dialog, 'receipt')).toBeVisible();
  await dialog.getByLabel('Descripción').fill('Uber al terminal');
  await expect(icon(dialog, 'car-taxi-front')).toBeVisible();
  await dialog.getByLabel('Monto', { exact: true }).fill('12000');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();

  const row = page.getByRole('button', { name: /Uber al terminal/ });
  await expect(icon(row, 'car-taxi-front')).toBeVisible();
  await expect(row.getByText('Pagó Ana')).toBeVisible();
  await page.reload();
  await expect(
    icon(
      page.getByRole('button', { name: /Uber al terminal/ }),
      'car-taxi-front'
    )
  ).toBeVisible();
});

test('escribir rápido y guardar deja exactamente 1 gasto (hallazgo 2)', async ({
  page,
}) => {
  await createGroup(page, 'Rápido', ['Ana', 'Beto']);
  await page.getByRole('button', { name: 'Agregar gasto' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nuevo gasto' });
  await dialog
    .getByLabel('Descripción')
    .pressSequentially('Supermercado', { delay: 20 });
  await dialog
    .getByLabel('Monto', { exact: true })
    .pressSequentially('12345', { delay: 20 });
  await expect(dialog.getByLabel('Monto', { exact: true })).toHaveValue(
    '12.345'
  );
  await dialog.getByRole('button', { name: 'Guardar' }).dblclick();
  await expect(dialog).toBeHidden();

  await expect(page.getByText('1 gasto', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Supermercado/ })).toHaveCount(
    1
  );
  await page.reload();
  await expect(page.getByRole('button', { name: /Supermercado/ })).toHaveCount(
    1
  );
});

test('al eliminar un gasto y abrir el otro, se muestran sus propios datos (hallazgo 1)', async ({
  page,
}) => {
  await createGroup(page, 'Dos gastos', ['Ana', 'Beto']);
  await addExpense(page, { description: 'Asado', amount: 9000 });
  await addExpense(page, {
    description: 'Bencina',
    amount: 5000,
    payer: 'Beto',
  });

  // Newest first: Bencina is on top.
  await page.getByRole('button', { name: /Bencina/ }).click();
  const edit = page.getByRole('dialog', { name: 'Editar gasto' });
  await edit.getByRole('button', { name: 'Eliminar gasto' }).click();
  // No confirmation: the toast offers to undo.
  await expect(edit).toBeHidden();
  await expect(page.getByRole('button', { name: /Bencina/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByRole('button', { name: /Bencina/ })).toBeVisible();
  await page.getByRole('button', { name: /Bencina/ }).click();
  await edit.getByRole('button', { name: 'Eliminar gasto' }).click();
  await expect(page.getByRole('button', { name: /Bencina/ })).toHaveCount(0);

  await page.getByRole('button', { name: /Asado/ }).click();
  await expect(edit.getByLabel('Descripción')).toHaveValue('Asado');
  await expect(edit.getByLabel('Monto', { exact: true })).toHaveValue('9.000');
  await expect(edit.getByLabel('Pagado por')).toContainText('Ana');
});

test('eliminar al único participante no deja gastos sin participantes (hallazgo 4)', async ({
  page,
}) => {
  await createGroup(page, 'Eliminar', ['Ana', 'Beto', 'Carla']);
  await addExpense(page, {
    description: 'Solo Carla',
    amount: 3000,
    without: ['Ana', 'Beto'],
  });
  await addExpense(page, {
    description: 'Cena',
    amount: 6000,
    without: ['Beto'],
  });

  await openTab(page, 'Miembros');
  await page.getByRole('button', { name: 'Eliminar a Carla' }).click();
  const dialog = page.getByRole('dialog', { name: 'Eliminar a Carla' });
  await dialog.getByRole('button', { name: 'Eliminar a Carla' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('2 miembros')).toBeVisible();

  await openTab(page, 'Gastos');
  await expect(page.getByRole('button', { name: /Solo Carla/ })).toHaveCount(0);
  // "Cena" stays with Ana as the only participant.
  await page.getByRole('button', { name: /Cena/ }).click();
  const edit = page.getByRole('dialog', { name: 'Editar gasto' });
  await expect(edit.getByRole('checkbox', { name: 'Ana' })).toBeChecked();
  await expect(edit.getByRole('checkbox', { name: 'Beto' })).not.toBeChecked();
  await edit.getByRole('button', { name: 'Cancelar' }).click();

  // Ana paid her own dinner: every balance is 0.
  await openTab(page, 'Saldos');
  await expect(page.getByText('¡Están al día! 🎉')).toBeVisible();
  await expect(
    memberBalances(page).getByText('Al día', { exact: true })
  ).toHaveCount(2);
});

test('eliminar a Beto reparte su parte del asado entre Ana y Carla, y se puede deshacer', async ({
  page,
}) => {
  const group = makeGroup({
    name: 'Asado',
    members: ['Ana', 'Beto', 'Carla'],
    expenses: [
      {
        id: 'e1',
        description: 'Asado',
        amount: 30_000,
        payer: 'Ana',
        among: ['Ana', 'Beto', 'Carla'],
      },
    ],
  });
  await seedGroups(page, [group]);
  await page.goto('/groups/g1/balances');
  await expect(
    memberBalances(page).getByText('Le deben $20.000')
  ).toBeVisible();

  await openTab(page, 'Miembros');
  await page.getByRole('button', { name: 'Eliminar a Beto' }).click();
  const dialog = page.getByRole('dialog', { name: 'Eliminar a Beto' });
  await expect(
    dialog.getByText('Su parte en 1 gasto se reparte entre los demás.')
  ).toBeVisible();
  await expect(
    dialog.getByText('Ana: le deben $20.000 → $15.000')
  ).toBeVisible();
  await expect(dialog.getByText('Carla: debe $10.000 → $15.000')).toBeVisible();
  await expect(
    dialog.getByText(
      'Si Beto sí participó en estos gastos, mejor no lo elimines.'
    )
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Eliminar a Beto' }).click();
  await expect(dialog).toBeHidden();

  await openTab(page, 'Saldos');
  const balances = memberBalances(page);
  await expect(balances.getByText('Le deben $15.000')).toBeVisible();
  await expect(balances.getByText('Debe $15.000')).toBeVisible();
  await expect(balances.getByText('Beto')).toHaveCount(0);

  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(balances.getByText('Beto')).toBeVisible();
  await expect(balances.getByText('Le deben $20.000')).toBeVisible();
  await expect(balances.getByText('Debe $10.000')).toHaveCount(2);
});
