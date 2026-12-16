import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const development = process.env.TUBE_PRESET_AUTHORING === '1';
test('loads only curated presets in production and gates draft authoring to development', async ({ page }) => {
  test.setTimeout(150000);
  await page.addInitScript(() => localStorage.setItem('insertforge-game-mat-preset-drafts-v1', JSON.stringify([{ name: 'Private unpublished draft' }])));
  await page.goto('/');
  // Corrupt local data must neither become a public option nor prevent loading.
  await page.getByRole('button', { name: 'Open Game Mat Tube', exact: true }).click();
  const stl = page.getByRole('button', { name: 'Export part STL', exact: true, includeHidden: true });
  await expect(stl).toBeEnabled({ timeout: 90000 });
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!));
  const presets = page.getByRole('combobox', { name: 'Game mat preset', exact: true });
  await expect(presets).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Tube properties' }).locator(':scope > details[open]')).toHaveCount(0);
  expect(await presets.locator('option').allTextContents()).not.toContain('Private unpublished draft');
  if (!development) {
    await expect(page.getByText('Preset authoring · Local development', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Save current as tube preset', includeHidden: true })).toHaveCount(0);
  }
  await presets.selectOption('system:deep-rock-galactic-official-playmat');
  await expect(stl).toBeEnabled({ timeout: 90000 });
  const next = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!));
  expect(next.name).toBe('Deep Rock Galactic · Official playmat');
  await expect(page.getByRole('heading', { name: next.name, exact: true })).toBeVisible();
  expect(next.gameMatTube).toMatchObject({ version: 4, matDiameter: 62, matLength: 610, labelText: 'Deep Rock Galactic' });
  for (const key of ['bedWidth', 'bedDepth', 'buildHeight', 'margin']) expect(next.gameMatTube[key]).toBe(before.gameMatTube[key]);
  await expect(presets).toHaveValue('system:deep-rock-galactic-official-playmat');
  for (const [id, title] of [
    ['castles-of-burgundy-special-edition-playmat', 'Castles of Burgundy · Special Edition'],
    ['harakiri-blades-of-honor-playmat', 'Harakiri · Blades of Honor']
  ]) {
    await presets.selectOption(`system:${id}`);
    await expect(stl).toBeEnabled({ timeout: 90000 });
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!));
    expect(saved.name).toBe(title);
    expect(saved.gameMatTube).toMatchObject({ matDiameter: 62, matLength: 431.4 });
  }
  await page.reload();
  await expect(stl).toBeEnabled({ timeout: 90000 });
  await expect(page.getByRole('heading', { name: 'Harakiri · Blades of Honor', exact: true })).toBeVisible();
  await expect(presets).toBeVisible();
  await page.screenshot({ path: '/tmp/insertforge-tube-visible-presets.png', fullPage: true });
});

test('creates and exports a browser-only draft in development', async ({ page }) => {
  test.skip(!development);
  test.setTimeout(150000);
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Game Mat Tube', exact: true }).click();
  const stl = page.getByRole('button', { name: 'Export part STL', exact: true, includeHidden: true });
  await expect(stl).toBeEnabled({ timeout: 90000 });
  await page.getByRole('combobox', { name: 'Game mat preset', exact: true }).selectOption('system:deep-rock-galactic-official-playmat');
  await expect(stl).toBeEnabled({ timeout: 90000 });
  const before = await page.evaluate(() => localStorage.getItem('counter-tray-project'));
  await page.locator('summary').filter({ hasText: /^Preset authoring · Local development$/ }).click();
  await page.getByRole('textbox', { name: 'Tube preset name', exact: true }).fill('My measured playmat');
  await page.getByRole('textbox', { name: 'Tube preset reference', exact: true }).fill('Owner measured sample');
  await page.getByRole('button', { name: 'Save current as tube preset', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Draft saved in this browser' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('counter-tray-project'))).toBe(before);
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export tube preset · JSON', exact: true }).click();
  const preset = JSON.parse(await readFile((await (await downloading).path())!, 'utf8'));
  expect(preset).toMatchObject({ name: 'My measured playmat', reference: 'Owner measured sample', tube: { version: 4, matDiameter: 62, matLength: 610 } });
  expect(preset.tube).not.toHaveProperty('bedWidth');
  await page.screenshot({ path: '/tmp/insertforge-tube-preset-authoring.png', fullPage: true });
});
