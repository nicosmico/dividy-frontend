import { expect, test, type Page } from '@playwright/test';

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

const example = (page: Page) =>
  page.getByRole('heading', { name: 'Así se calcula, con un ejemplo' });

test('la portada cabe en la primera pantalla y «Ver cómo funciona» baja al ejemplo', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Divide gastos sin enredos' })
  ).toBeInViewport();
  await expect(
    page.getByRole('link', { name: 'Crear mi primer grupo' })
  ).toBeInViewport({ ratio: 1 });
  const cue = page.getByRole('button', { name: 'Ver cómo funciona' });
  await expect(cue).toBeInViewport({ ratio: 1 });
  await expect(example(page)).not.toBeInViewport();

  await cue.click();
  await expect(example(page)).toBeInViewport({ ratio: 1 });
  await expect(example(page)).toBeFocused();
  await expect(page).toHaveURL(/\/$/);
});

test('en un teléfono chico (320x568) el botón y la pista se ven sin scroll y no hay scroll horizontal', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await expect(
    page.getByRole('link', { name: 'Crear mi primer grupo' })
  ).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole('button', { name: 'Ver cómo funciona' })
  ).toBeInViewport({ ratio: 1 });
  await expectNoHorizontalScroll(page);
});

test('el ejemplo parte recién cuando entra en pantalla', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(example(page)).not.toBeInViewport();
  const player = page.getByRole('region', { name: /Ejemplo animado/ });
  // Well over one step (4 s): still on step 1 while it is out of view.
  await page.waitForTimeout(4600);
  await expect(player).toHaveAttribute('data-step', '0');
  await page.getByRole('button', { name: 'Ver cómo funciona' }).click();
  await expect(player).toHaveAttribute('data-step', '1', { timeout: 8000 });
});

test('en un iPhone SE (375x667) caben las caritas, el botón y la pista', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/');
  await expect(
    page.getByRole('link', { name: 'Crear mi primer grupo' })
  ).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole('button', { name: 'Ver cómo funciona' })
  ).toBeInViewport({ ratio: 1 });
});
