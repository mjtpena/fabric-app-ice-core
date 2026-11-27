/**
 * Captures the 6 high-signal redesign screenshots into docs/redesign/.
 * Run: SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts
 */
import { test } from '@playwright/test';
import { openApp } from '@x10/shared/e2e';

const ENABLED = !!process.env.SCREENSHOTS;

async function dismissBanner(page: import('@playwright/test').Page) {
  await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
}

test.describe('light', () => {
  test.use({ colorScheme: 'light' });

  test('stage light', async ({ page }, info) => {
    test.skip(!ENABLED, 'Set SCREENSHOTS=1 to capture screenshots');
    const phone = info.project.name === 'phone';
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/', 'demo-referee');
    await dismissBanner(page);
    await page.waitForTimeout(900);
    await page.screenshot({
      path: `docs/redesign/${phone ? 'phone' : 'desktop'}-light-stage.png`,
    });
  });

  test('lens flags desktop', async ({ page }, info) => {
    test.skip(!ENABLED || info.project.name === 'phone', 'Desktop-only shot');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/', 'demo-referee');
    await dismissBanner(page);
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Flags' }).click();
    await page.getByRole('button', { name: /Gavin Mercer.*implausible/i }).click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'docs/redesign/desktop-lens.png' });
  });

  test('tool referee desk desktop', async ({ page }, info) => {
    test.skip(!ENABLED || info.project.name === 'phone', 'Desktop-only shot');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/referee', 'demo-referee');
    await dismissBanner(page);
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'docs/redesign/desktop-tool.png', fullPage: true });
  });
});

test.describe('dark', () => {
  test.use({ colorScheme: 'dark' });

  test('stage dark', async ({ page }, info) => {
    test.skip(!ENABLED, 'Set SCREENSHOTS=1 to capture screenshots');
    const phone = info.project.name === 'phone';
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/', 'demo-referee');
    await dismissBanner(page);
    await page.waitForTimeout(900);
    await page.screenshot({
      path: `docs/redesign/${phone ? 'phone' : 'desktop'}-dark-stage.png`,
    });
  });
});
