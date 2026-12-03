import { expect, test } from '@playwright/test';

import { expectNoSeriousViolations } from './axe';
import { openTab } from './navigation';
import { sampleGroups } from './seed';
import { snapshotPath } from './snapshot-link';
import { seedViewers } from './viewer';

const TAKEN = '2026-11-24T13:42:00.000Z';

const TITLE = '¿Hacer una copia editable?';
const BODY =
  'Se crea un grupo nuevo en tu teléfono con los gastos y pagos de esta captura. Es una copia aparte: lo que cambies no le llega a quien te compartió el link, y lo que cambie esa persona no aparece en tu copia.';
const TOAST = 'Copia creada. Los cambios que hagas aquí son solo tuyos.';

test.describe('Copia editable de una captura', () => {
  test('el diálogo avisa que es una copia aparte y Cancelar no crea nada', async ({
    page,
  }) => {
    await seedViewers(page, { 'snapshot:g1': { none: true } });
    await page.goto(snapshotPath(sampleGroups()[0], TAKEN));
    await page
      .getByRole('button', { name: 'Hacer una copia editable' })
      .click();

    const dialog = page.getByRole('dialog', { name: TITLE });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(BODY)).toBeVisible();
    await expectNoSeriousViolations(page);

    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/shared\//);

    await page.goto('/');
    await expect(page.getByText('Viaje a Pucón (copia)')).toHaveCount(0);
  });

  test('hacer la copia crea un grupo propio, editable, y la captura no cambia', async ({
    page,
  }) => {
    const link = snapshotPath(sampleGroups()[0], TAKEN);
    // Beto is "you" in the snapshot: the copy remembers it.
    await seedViewers(page, { 'snapshot:g1': { memberId: 'm1' } });
    await page.goto(link);
    await page
      .getByRole('button', { name: 'Hacer una copia editable' })
      .click();
    await page
      .getByRole('dialog', { name: TITLE })
      .getByRole('button', { name: 'Hacer copia' })
      .click();

    await expect(page).toHaveURL(/\/groups\/[^/]+\/expenses$/);
    await expect(page.getByText(TOAST)).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Viaje a Pucón (copia)' })
    ).toBeVisible();
    // The choice of who you are came along: nobody is asked again.
    await expect(
      page.getByRole('dialog', { name: '¿Quién eres?' })
    ).toBeHidden();

    // It is editable: change "Supermercado" in the copy.
    await page.getByRole('button', { name: /Supermercado/ }).click();
    const edit = page.getByRole('dialog', { name: 'Editar gasto' });
    await edit.getByLabel('Descripción').fill('Supermercado grande');
    await edit.getByRole('button', { name: 'Guardar' }).click();
    await expect(edit).toBeHidden();
    await expect(page.getByText('Supermercado grande')).toBeVisible();

    // The members tab shows the viewer carried over (Beto).
    await openTab(page, 'Miembros');
    await expect(page.getByText('(tú)').first()).toBeVisible();

    // The snapshot is exactly as it was.
    await page.goto(link);
    await expect(
      page.getByRole('region', { name: 'Captura de solo lectura' })
    ).toBeVisible();
    await expect(page.getByText('Supermercado grande')).toHaveCount(0);
    await expect(page.getByText('Supermercado', { exact: true })).toBeVisible();
    // Read-only: its rows are not buttons that open an editor.
    await expect(
      page.getByRole('button', { name: /Supermercado/ })
    ).toHaveCount(0);

    // A second copy is another group.
    await page
      .getByRole('button', { name: 'Hacer una copia editable' })
      .click();
    await page
      .getByRole('dialog', { name: TITLE })
      .getByRole('button', { name: 'Hacer copia' })
      .click();
    await expect(page).toHaveURL(/\/groups\/[^/]+\/expenses$/);
    await expect(page.getByText('Supermercado grande')).toHaveCount(0);
    await page.goto('/');
    await expect(page.getByText('Viaje a Pucón (copia)')).toHaveCount(2);
  });

  test('también está en una captura guardada, y esta queda guardada', async ({
    page,
  }) => {
    await seedViewers(page, { 'snapshot:g1': { none: true } });
    await page.goto(snapshotPath(sampleGroups()[0], TAKEN));
    await page.getByRole('button', { name: 'Guardar en mi celular' }).click();
    await page
      .getByRole('dialog', { name: '¿Guardar esta captura en tu celular?' })
      .getByRole('button', { name: 'Guardar', exact: true })
      .click();
    await expect(
      page.getByText('Ya está guardada en Mis grupos')
    ).toBeVisible();
    await page.goto('/shared/g1/expenses');
    await page
      .getByRole('button', { name: 'Hacer una copia editable' })
      .click();
    await page
      .getByRole('dialog', { name: TITLE })
      .getByRole('button', { name: 'Hacer copia' })
      .click();
    await expect(page).toHaveURL(/\/groups\/[^/]+\/expenses$/);

    await page.goto('/shared/g1/expenses');
    await expect(
      page.getByRole('button', { name: 'Eliminar captura' })
    ).toBeVisible();
  });

  test('la pregunta frecuente explica la copia', async ({ page }) => {
    await page.goto('/preguntas#editar-compartido');
    const item = page.locator('details#editar-compartido');
    await expect(item).toHaveAttribute('open', '');
    await expect(
      item.getByText('Es una copia aparte, sin sincronización')
    ).toBeVisible();
  });
});
