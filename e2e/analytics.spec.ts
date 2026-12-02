import { expect, test } from '@playwright/test';

import { skipViewerSheet } from './viewer';

// The e2e build has a production-looking version (2026.01.01.1) and the real
// project key, so only `navigator.webdriver` keeps it silent here: a test
// that must never fail, or tests would be sending events to the real project.
test('en un flujo normal no sale ninguna petición a PostHog', async ({
  page,
}) => {
  const external: string[] = [];
  page.on('request', (request) => {
    const { hostname } = new URL(request.url());
    if (hostname !== 'localhost') external.push(request.url());
  });

  await page.goto('/groups/new');
  await page.getByLabel('Nombre del grupo').fill('Viaje secreto');
  const members = page.getByRole('textbox', { name: 'Miembros' });
  for (const name of ['Ana', 'Beto']) {
    await members.fill(name);
    await members.press('Enter');
  }
  await page.getByRole('button', { name: 'Crear grupo' }).click();
  await skipViewerSheet(page);
  await expect(page).toHaveURL(/\/groups\/[^/]+\/expenses$/);

  await page.getByRole('button', { name: 'Agregar gasto' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nuevo gasto' });
  await dialog.getByLabel('Descripción').fill('Asado');
  await dialog.getByLabel('Monto', { exact: true }).fill('12000');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();

  await page.goto('/preguntas');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Preguntas frecuentes' })
  ).toBeVisible();
  // Longer than the idle timeout after which posthog-js would be downloaded.
  await page.waitForTimeout(5000);

  expect(external.filter((url) => /posthog/i.test(url))).toEqual([]);
  expect(external).toEqual([]);
  const cookies = await page.context().cookies();
  expect(cookies).toEqual([]);
});
