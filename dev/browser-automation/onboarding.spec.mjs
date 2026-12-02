import { test, expect } from '@playwright/test';
import { launchExtension } from './harness.mjs';

test('isolated extension opens Import, accepts dummy input and returns without creating a wallet', async ({}, testInfo) => {
  const session = await launchExtension({ headless: testInfo.project.use.headless !== false });
  const { page } = session;
  async function capture(name) {
    await testInfo.attach(name, {
      path: await session.screenshot(name),
      contentType: 'image/png',
    });
  }
  try {
    await expect(
      page.getByRole('heading', { name: 'Arkade Wallet', exact: true }),
    ).toBeVisible();
    await capture('welcome');
    await page.getByRole('button', { name: 'Import an existing wallet', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Import a wallet', exact: true }),
    ).toBeVisible();
    await page.getByLabel('Recovery phrase').fill('not a seed');
    await expect(page.getByText('3 words — expected 12 or 24.')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Import wallet', exact: true }),
    ).toBeDisabled();
    await capture('import-invalid');
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Arkade Wallet', exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Arkade Wallet', exact: true }),
    ).toBeVisible();
    await capture('welcome-after-reload');
    expect(session.pageErrors).toEqual([]);
  } catch (error) {
    await capture('failure').catch(() => {});
    throw error;
  } finally {
    await session.context.close();
    await testInfo.attach('diagnostic-events', {
      path: session.log,
      contentType: 'application/x-ndjson',
    });
    console.log(`Browser artifacts: ${session.artifacts}`);
  }
});
