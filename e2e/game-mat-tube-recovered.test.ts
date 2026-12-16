import { expect, test } from '@playwright/test';
import { TextWriter, Uint8ArrayReader, ZipReader } from '@zip.js/zip.js';
import { readFile } from 'node:fs/promises';

test('upgrades explicitly with saved values and backup, then reloads and exports v4 plates', async ({ page }) => {
  test.setTimeout(240000);
  const errors: string[] = [], openscad: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (/openscad/i.test(r.url())) openscad.push(r.url()); });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Game Mat Tube', exact: true }).click();
  const stl = page.getByRole('button', { name: 'Export part STL', exact: true, includeHidden: true });
  await expect(stl).toBeEnabled({ timeout: 90000 });
  await page.evaluate(() => {
    const project = JSON.parse(localStorage.getItem('counter-tray-project')!);
    project.gameMatTube = { ...project.gameMatTube, matDiameter: 67, matLength: 441.4,
      wall: 4.25, endBevel: 3, surfacePattern: true, labelWidth: 12 };
    localStorage.setItem('counter-tray-project', JSON.stringify(project));
  });
  await page.reload();
  await expect(stl).toBeEnabled({ timeout: 90000 });
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!));
  await page.getByRole('button', { name: 'Use recovered design · Keep dimensions', exact: true }).click();
  await expect(stl).toBeEnabled({ timeout: 90000 });
  const next = await page.evaluate(() => ({ current: JSON.parse(localStorage.getItem('counter-tray-project')!),
    backup: JSON.parse(localStorage.getItem('insertforge-game-mat-tube-v3-backup')!) }));
  expect(next.backup).toEqual(before);
  for (const [key, value] of Object.entries(before.gameMatTube)) {
    if (!['version', 'sourceRevision'].includes(key)) expect(next.current.gameMatTube[key]).toEqual(value);
  }
  expect(next.current.gameMatTube.version).toBe(4);
  await page.getByRole('navigation', { name: 'Inspector sections' }).getByRole('button', { name: 'Project', exact: true }).click();
  const label = page.locator('summary').filter({ hasText: /^Label$/ });
  await label.click();
  await expect(page.getByLabel('Frame protrusion (mm)', { exact: true })).toHaveValue('0.8');
  await expect(page.getByLabel('Label snap lock', { exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Assembled', exact: true }).click();
  await page.screenshot({ path: '/tmp/insertforge-tube-v4-assembled.png', fullPage: true });
  await page.getByRole('button', { name: 'Print bed', exact: true }).click();
  await page.locator('summary').filter({ hasText: /^Project files and exports$/ }).click();
  const exportButton = page.getByRole('button', { name: /3MF.*plates|plates.*3MF/i, includeHidden: true });
  const downloading = page.waitForEvent('download');
  await exportButton.click();
  const download = await downloading;
  const zip = new ZipReader(new Uint8ArrayReader(new Uint8Array(await readFile((await download.path())!))));
  const entries = await zip.getEntries();
  const snapshot = entries.find(e => e.filename.endsWith('insertforge-project.json'));
  expect(snapshot).toBeDefined();
  if (snapshot && !snapshot.directory) expect(JSON.parse(await snapshot.getData(new TextWriter())).gameMatTube).toEqual(next.current.gameMatTube);
  await zip.close();
  await page.reload();
  await expect(stl).toBeEnabled({ timeout: 90000 });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).gameMatTube)).toEqual(next.current.gameMatTube);
  expect(openscad).toEqual([]);
  expect(errors).toEqual([]);
});
