import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function openDesigner(page: import('@playwright/test').Page) {
  await page.goto('/');
  const menu = page.getByRole('dialog', { name: 'Projects', exact: true });
  await expect(menu).toBeVisible();
  await menu.getByRole('button', { name: 'Open Kallax Custom Designer', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kallax Custom Designer', exact: true })).toBeVisible();
}

test('opens, splits recursively, merges non-siblings, undoes, exports and resumes a shell layout', async ({ page }) => {
  await openDesigner(page);
  const canvas = page.getByRole('group', { name: '2D region layout', exact: true });
  await expect(canvas.getByRole('button')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await canvas.getByRole('button', { name: 'Region 1', exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  await expect(canvas.getByRole('button')).toHaveCount(2);
  await page.getByRole('button', { name: 'Split horizontally', exact: true }).click();
  await canvas.getByRole('button', { name: 'Region 2', exact: true }).click();
  await page.getByRole('button', { name: 'Split horizontally', exact: true }).click();
  await expect(canvas.getByRole('button')).toHaveCount(4);
  await page.getByRole('checkbox', { name: 'Select multiple', exact: true }).check();
  // Select exactly the two top regions, created in different branches.
  const topLeft = canvas.getByRole('button', { name: 'Region 1', exact: true });
  const topRight = canvas.getByRole('button', { name: 'Region 2', exact: true });
  if ((await topLeft.getAttribute('aria-pressed')) !== 'true') await topLeft.click();
  if ((await topRight.getAttribute('aria-pressed')) !== 'true') await topRight.click();
  // Split selects its first result: topRight was selected before adding topLeft.
  await page.getByRole('button', { name: 'Merge selected', exact: true }).click();
  await expect(canvas.getByRole('button')).toHaveCount(3);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(canvas.getByRole('button')).toHaveCount(4);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(canvas.getByRole('button')).toHaveCount(3);
  await page.getByTitle('Project menu', { exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export current JSON', exact: true }).click();
  expect((await download).suggestedFilename()).toContain('.json');
  await page
    .getByRole('dialog', { name: 'Projects', exact: true })
    .getByRole('button', { name: 'Continue Box insert', exact: true })
    .click();
  await page.getByTitle('Project menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Continue Kallax Custom Designer', exact: true }).click();
  await expect(canvas.getByRole('button')).toHaveCount(3);
  await page.reload();
  await expect(canvas.getByRole('button')).toHaveCount(3);
});

test('preserves useful locks and rejects wall changes without growing shells', async ({ page }) => {
  await openDesigner(page);
  await page.getByRole('button', { name: 'Region 1', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Lock width', exact: true }).check();
  const wall = page.getByRole('spinbutton', { name: 'Wall thickness · mm', exact: true });
  await wall.fill('4');
  await wall.press('Tab');
  await expect(page.getByRole('complementary', { name: 'Layout properties' }).getByRole('alert')).toContainText(
    'locked'
  );
  await expect(wall).toHaveValue('3.6');
  await expect(page.getByRole('spinbutton', { name: 'Opening width', exact: true })).toHaveValue('335');
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Layout properties' }).getByRole('alert')).toContainText(
    'Unlock'
  );
  await page.getByRole('checkbox', { name: 'Lock width', exact: true }).uncheck();
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  await expect(page.getByRole('group', { name: '2D region layout', exact: true }).getByRole('button')).toHaveCount(2);
});

test.describe('narrow touch screen', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('keeps canvas and controls reachable', async ({ page }) => {
    await openDesigner(page);
    await page.getByRole('button', { name: 'Shell 1', exact: true }).tap();
    await page.getByRole('button', { name: 'Split horizontally', exact: true }).tap();
    await expect(page.getByRole('button', { name: 'Shell 2', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});

test('roundtrips project JSON and rejects a malformed layout without replacing the open design', async ({ page }) => {
  await openDesigner(page);
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  await page.getByTitle('Project menu', { exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Projects', exact: true });
  const waiting = page.waitForEvent('download');
  await menu.getByRole('button', { name: 'Export current JSON', exact: true }).click();
  const downloaded = await waiting;
  const json = await readFile((await downloaded.path())!, 'utf8');
  const invalid = JSON.parse(json);
  invalid.customDesigner.layout.regions[0].rect.width = -10;
  await menu
    .locator('input[type="file"]')
    .setInputFiles({
      name: 'invalid.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(invalid))
    });
  await expect(menu.getByRole('alert')).toBeVisible();
  await expect(menu).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await menu
    .locator('input[type="file"]')
    .setInputFiles({ name: 'roundtrip.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await expect(menu).toBeHidden();
  await expect(page.getByRole('group', { name: '2D region layout', exact: true }).getByRole('button')).toHaveCount(2);
});

test('keeps the document and canvas through theme, density and Classic changes', async ({ page }) => {
  await openDesigner(page);
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  await page.getByRole('combobox', { name: 'Interface density', exact: true }).selectOption('compact');
  await page.getByRole('button', { name: /Switch to .* theme/ }).click();
  await page.getByRole('combobox', { name: 'Interface', exact: true }).selectOption('classic');
  await expect(page.getByRole('button', { name: 'Shell 2', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Lock width', exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Interface', exact: true }).selectOption('modern');
  await expect(page.getByRole('group', { name: '2D region layout', exact: true }).getByRole('button')).toHaveCount(2);
});
