import { expect, test } from '@playwright/test';

import { sampleGroups, seedGroups } from './seed';
import { snapshotPath } from './snapshot-link';
import { skipViewerSheet } from './viewer';

const TAKEN = '2026-11-24T13:42:00.000Z';

test.describe('Preguntas frecuentes', () => {
  test('desde la bienvenida se llega a todas las preguntas', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Ver todas las preguntas' }).click();
    await expect(page).toHaveURL(/\/preguntas$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Preguntas frecuentes' })
    ).toBeVisible();
    await expect(page.locator('main details')).toHaveCount(10);
  });

  test('«¿Divizy mide algo?» explica la medición anónima', async ({ page }) => {
    await page.goto('/preguntas#medicion');
    const item = page.locator('details#medicion');
    await expect(item).toHaveAttribute('open', '');
    await expect(
      item.getByText('Nunca enviamos nombres, montos')
    ).toBeVisible();
    await expect(item.getByText('No usamos cookies')).toBeVisible();
  });

  test('el ícono del encabezado abre las preguntas', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Preguntas frecuentes' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Preguntas frecuentes' })
    ).toBeVisible();
  });

  test('desde Saldos, las preguntas y "Volver" regresan a Saldos', async ({
    page,
  }) => {
    await seedGroups(page, sampleGroups());
    await page.goto('/groups/g1/balances');
    // The help links left Saldos (decision 242): the answers live in the FAQ.
    await expect(
      page.getByRole('link', { name: '¿Por qué estas transferencias?' })
    ).toHaveCount(0);
    await page.getByRole('link', { name: 'Preguntas frecuentes' }).click();
    const item = page.locator('details#transferencias');
    await item.locator('summary').click();
    await expect(
      item.getByText('Busca la menor cantidad posible de transferencias')
    ).toBeVisible();

    // "Volver" goes back to Saldos, not to the start.
    await page.getByRole('link', { name: 'Volver' }).click();
    await expect(page).toHaveURL(/\/groups\/g1\/balances$/);
    await expect(
      page.getByRole('heading', { name: 'Para quedar al día' })
    ).toBeVisible();
  });

  test('un link con # abre su pregunta al cargar', async ({ page }) => {
    await page.goto('/preguntas#datos');
    await expect(page.locator('details#datos')).toHaveAttribute('open', '');
    await expect(page.locator('main details[open]')).toHaveCount(1);
  });

  test('desde una captura, "¿Qué es Divizy?" y volver conserva la captura', async ({
    page,
  }) => {
    const path = snapshotPath(sampleGroups()[0], TAKEN);
    await page.goto(path);
    await skipViewerSheet(page);
    const banner = page.getByRole('region', {
      name: 'Captura de solo lectura',
    });
    await expect(page.getByText('Supermercado')).toBeVisible();
    const before = new URL(page.url());
    expect(before.hash).toMatch(/^#v3\./);

    await banner.getByRole('link', { name: '¿Qué es Divizy?' }).click();
    await expect(page).toHaveURL(/\/preguntas$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Preguntas frecuentes' })
    ).toBeVisible();

    await page.goBack();
    await expect(page.getByText('Supermercado')).toBeVisible();
    await expect(banner).toBeVisible();
    expect(new URL(page.url()).hash).toBe(before.hash);

    // The page's own "Volver" does the same as the browser's back.
    await banner.getByRole('link', { name: '¿Qué es Divizy?' }).click();
    await expect(page).toHaveURL(/\/preguntas$/);
    await page.getByRole('link', { name: 'Volver' }).click();
    await expect(page.getByText('Supermercado')).toBeVisible();
    expect(new URL(page.url()).hash).toBe(before.hash);
  });

  test('abierta directamente, "Volver" lleva al inicio', async ({ page }) => {
    await page.goto('/preguntas');
    await page.getByRole('link', { name: 'Volver' }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
