import { expect, test } from '@playwright/test';
import { assertNoHorizontalScroll, openApp, watchConsole } from '@x10/shared/e2e';

test('smoke: loads core rack, logs a day in Field Log, sees it reflected, no console errors', async ({ page }) => {
  const consoleWatch = watchConsole(page);
  await openApp(page, '/', 'demo-participant');

  await expect(page.getByRole('heading', { name: 'The Core Rack' })).toBeVisible();
  await assertNoHorizontalScroll(page);

  // Navigate to Field Log and log today's steps for Samir Patel
  await openApp(page, '/log', 'demo-participant');
  await expect(page.getByRole('heading', { name: 'Field Log' })).toBeVisible();
  await page.getByLabel('Steps').fill('9350');
  await page.getByLabel('Active minutes').fill('80');
  await page.getByRole('button', { name: 'Log day' }).click();
  await expect(page.getByText(/Logged 9,350 steps/)).toBeVisible();
  await assertNoHorizontalScroll(page);

  consoleWatch.assertClean();
});

test('AC2: seeded implausible day scores 0 in Referee Desk and scores normally after cleared', async ({ page }) => {
  const consoleWatch = watchConsole(page);
  await openApp(page, '/referee', 'demo-referee');

  await expect(page.getByRole('heading', { name: 'Referee Desk' })).toBeVisible();
  // Gavin Mercer's 71,400-step implausible day is at the top of the queue scoring 0 -> 20.0 pts if cleared
  await expect(page.getByText('Gavin Mercer')).toBeVisible();
  await expect(page.getByText('Implausible (0 pts)')).toBeVisible();
  await expect(page.getByText(/0\.0 → 20\.0 pts if cleared/)).toBeVisible();

  await page.getByLabel(/Ruling note for Gavin Mercer/i).fill('Verified charity ultra trace');
  await page.getByRole('button', { name: 'Clear day' }).first().click();

  await expect(page.getByText('Completed rulings')).toBeVisible();
  await expect(page.getByText('Awarded 20.0 pts')).toBeVisible();

  consoleWatch.assertClean();
});

test('AC5: ?nowebgl renders SVG core columns with layers, flags, lens switch, Today focus, and List view', async ({ page }, info) => {
  const consoleWatch = watchConsole(page);
  const phone = info.project.name === 'phone';
  await openApp(page, '/?nowebgl=1', 'demo-referee');

  const svgHost = page.getByTestId('ice-core-svg');
  await expect(svgHost).toBeVisible();
  // All 18 participant cores render in SVG
  await expect(svgHost.locator('[data-testid^="svg-core-"]')).toHaveCount(18);
  // Seeded flagged core (Gavin Mercer) is marked flagged with dust stratum
  await expect(svgHost.locator('[data-testid="svg-core-u-firn-1"]')).toHaveAttribute('data-flagged', 'true');
  await expect(svgHost.locator('[data-stratum="dust"]').first()).toBeVisible();

  // Switch lens to Flags
  await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Flags' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Flags' })).toHaveAttribute('aria-checked', 'true');

  // Click Today item to focus a core and open the magnified Core Inspector
  if (phone) {
    await page.getByRole('button', { name: /^Today/ }).click();
  }
  await page.getByRole('button', { name: /Gavin Mercer.*implausible/i }).click();
  await expect(page.getByTestId('core-inspector')).toBeVisible();
  await expect(page.getByTestId('core-inspector').getByText('Gavin Mercer')).toBeVisible();

  // Switch to List view and verify same participants appear
  await page.getByRole('radio', { name: 'List' }).click();
  await expect(page.getByRole('cell', { name: 'Gavin Mercer' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Callum Ross' })).toBeVisible();

  consoleWatch.assertClean();
});
