import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { TextWriter, Uint8ArrayReader, ZipReader } from '@zip.js/zip.js';

async function readArchive(download: import('@playwright/test').Download, filename: string) {
  const zip = new ZipReader(new Uint8ArrayReader(new Uint8Array(await readFile((await download.path())!))));
  try {
    const entry = (await zip.getEntries()).find(entry => entry.filename === filename);
    if (!entry || entry.directory) throw new Error(`Missing ${filename}`);
    return await entry.getData(new TextWriter());
  } finally { await zip.close(); }
}

test('tube fonts keep classic by default, update cached labels and persist in plated 3MF', async ({ page }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Game Mat Tube', exact: true }).click();
  const stl = page.getByRole('button', { name: 'Export part STL', exact: true, includeHidden: true });
  await expect(stl).toBeEnabled({ timeout: 90000 });
  await page.getByLabel('Game mat preset', { exact: true }).selectOption('system:castles-of-burgundy-special-edition-playmat');
  await expect(stl).toBeEnabled({ timeout: 90000 });
  await page.getByRole('navigation', { name: 'Inspector sections' }).getByRole('button', { name: 'Project', exact: true }).click();
  await page.locator('summary').filter({ hasText: /^Label$/ }).click();
  const picker = page.getByLabel('Label font', { exact: true });
  await expect(picker).toHaveValue('legacy');
  const input = page.getByLabel('Label text', { exact: true });
  await input.fill('Álvaro'); await input.press('Tab');
  await expect(stl).toBeEnabled({ timeout: 30000 });
  for (const id of ['anton', 'lilita-one', 'almendra-bold']) {
    await picker.selectOption(id);
    await expect(stl).toBeEnabled({ timeout: 30000 });
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).gameMatTube.labelFont)).toBe(id);
  }
  await page.getByRole('button', { name: 'Preview label text', exact: true }).click();
  await page.screenshot({ path: '/tmp/insertforge-tube-font-catalogue.png', fullPage: true });
  await page.locator('summary').filter({ hasText: /^Project files and exports$/ }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export all plates · 3MF', exact: true }).click();
  const download = await downloading;
  const snapshot = JSON.parse(await readArchive(download, 'Metadata/insertforge-project.json'));
  expect(snapshot.gameMatTube.labelFont).toBe('almendra-bold');
  const model = await readArchive(download, '3D/3dmodel.model');
  expect([...model.matchAll(/<mesh>/g)]).toHaveLength(4);
  expect(model).toContain('<components>');
  await page.reload();
  await expect(stl).toBeEnabled({ timeout: 90000 });
  await page.getByRole('navigation', { name: 'Inspector sections' }).getByRole('button', { name: 'Project', exact: true }).click();
  await page.locator('summary').filter({ hasText: /^Label$/ }).click();
  await expect(picker).toHaveValue('almendra-bold');
  await picker.selectOption('legacy');
  await expect(stl).toBeEnabled({ timeout: 30000 });
  expect(errors).toEqual([]);
});

test('each card divider shares the font selector, exports bicolour and reopens its font', async ({ page }) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('insertforge-project-welcome-seen', '1'));
  await page.goto('/');
  await page.getByRole('button', { name: '+ Add loose tray', exact: true }).first().click();
  await page.getByRole('button', { name: 'Card Storage One cavity with removable, labelled dividers' }).click();
  const editor = page.locator('.storageEditor');
  const label = editor.getByLabel('Label', { exact: true });
  await label.fill('Acción'); await label.press('Tab');
  const picker = editor.getByLabel('Divider 1 font', { exact: true });
  await expect(picker).toHaveValue('legacy');
  await picker.selectOption('audiowide');
  await editor.getByRole('button', { name: 'Add divider', exact: true }).click();
  await expect(editor.getByLabel('Divider 2 font', { exact: true })).toHaveValue('legacy');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('counter-tray-project'))).toContain('"font":"audiowide"');
  await expect(page.locator('.generatingOverlay')).toHaveCount(0, { timeout: 30000 });
  await page.screenshot({ path: '/tmp/insertforge-divider-font-catalogue.png', fullPage: true });
  await editor.getByRole('combobox', { name: 'Parts', exact: true }).selectOption({ label: 'Divider 1: Acción' });
  const downloading = page.waitForEvent('download');
  await editor.getByRole('button', { name: 'Export 3MF', exact: true }).click();
  const xml = await readArchive(await downloading, '3D/3dmodel.model');
  expect([...xml.matchAll(/<mesh>/g)]).toHaveLength(2);
  expect(xml).toContain('<components>');
  await page.reload();
  await page.getByRole('button', { name: /Card Storage .* loose$/ }).click();
  await expect(picker).toHaveValue('audiowide');
  await expect(editor.getByLabel('Divider 2 font', { exact: true })).toHaveValue('legacy');
  expect(errors).toEqual([]);
});
