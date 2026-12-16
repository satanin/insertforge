import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { TextWriter, Uint8ArrayReader, ZipReader } from '@zip.js/zip.js';

async function reveal(page: Page, group: 'Print' | 'Project' | 'Part', section?: string) {
  await page.getByRole('navigation', { name: 'Inspector sections' }).getByRole('button', { name: group, exact: true }).click();
  if (section) {
    const summary = page.locator('summary').filter({ hasText: new RegExp(`^${section}$`) });
    if (!await summary.evaluate(el => (el.parentElement as HTMLDetailsElement).open)) await summary.click();
  }
}

test('shares the KALLAX inspector hierarchy and keeps the canvas stable across views and errors', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Game Mat Tube', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Export part STL', exact: true, includeHidden: true })).toBeEnabled({ timeout: 90000 });
  const inspector = page.getByRole('complementary', { name: 'Tube properties' });
  await expect(inspector.locator(':scope > details')).toHaveCount(3);
  await expect(inspector.locator(':scope > details[open]')).toHaveCount(0);
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).gameMatTube);
  const canvas = page.locator('canvas');
  const bounds = await canvas.boundingBox();
  const sizes = await canvas.evaluate(async el => {
    const sizes: string[] = [];
    for (let frame = 0; frame < 60; frame++) {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      const bounds = el.getBoundingClientRect();
      sizes.push(`${bounds.x},${bounds.y},${bounds.width},${bounds.height}`);
    }
    return [...new Set(sizes.slice(5))];
  });
  expect(sizes).toHaveLength(1);
  await canvas.evaluate(el => el.setAttribute('data-ui-canvas', 'retained'));
  for (const view of ['Assembled', 'Selected part', 'Print bed']) {
    await page.getByRole('button', { name: view, exact: true }).click();
    await expect(canvas).toHaveAttribute('data-ui-canvas', 'retained');
    expect(await canvas.boundingBox()).toEqual(bounds);
  }
  await reveal(page, 'Print');
  const heading = inspector.locator(':scope > details').first().locator('summary').first();
  const asideBounds = await inspector.boundingBox(), headingBounds = await heading.boundingBox();
  expect(Math.abs(asideBounds!.x - headingBounds!.x)).toBeLessThan(2);
  expect(Math.abs(await inspector.evaluate(el => el.clientWidth) - headingBounds!.width)).toBeLessThan(2);
  await expect(page.getByLabel('Bed width (mm)', { exact: true })).toHaveAttribute('min', '120');
  const heightField = await page.getByLabel('Build height (mm)', { exact: true }).boundingBox();
  const marginField = await page.getByLabel('Bed margin / side (mm)', { exact: true }).boundingBox();
  expect(heightField!.y).toBe(marginField!.y);
  await page.screenshot({ path: '/tmp/insertforge-tube-ui-light.png', fullPage: true });
  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click();
  await page.screenshot({ path: '/tmp/insertforge-tube-ui-dark.png', fullPage: true });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).gameMatTube)).toEqual(before);
  await reveal(page, 'Project', 'Dimensions');
  const bore = page.getByLabel('Inner diameter (mm)', { exact: true });
  await bore.fill('250'); await bore.press('Tab');
  await expect(inspector.getByRole('alert')).toHaveCount(1);
  await expect(bore).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('button', { name: 'Export part STL', exact: true, includeHidden: true })).toBeDisabled();
});

test('keeps the legacy tube canvas stable in the tall viewport that exposed the resize loop', async ({ page }) => {
  await page.setViewportSize({ width: 1426, height: 1301 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Game Mat Tube', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Export part STL', includeHidden: true })).toBeEnabled({ timeout: 90000 });
  await page.evaluate(() => {
    const project = JSON.parse(localStorage.getItem('counter-tray-project')!);
    project.gameMatTube = { ...project.gameMatTube, version: 1, diameterClearance: 2, lengthClearance: 4, wall: 4.5, threadLength: 35, patternLanes: 16, labelEnabled: false };
    localStorage.setItem('counter-tray-project', JSON.stringify(project));
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Upgrade to v3 · Keep dimensions', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Export part STL', includeHidden: true })).toBeEnabled({ timeout: 90000 });
  const sizes = await page.locator('canvas').evaluate(async el => {
    const sizes: string[] = [];
    for (let frame = 0; frame < 90; frame++) {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      const bounds = el.getBoundingClientRect();
      sizes.push(`${bounds.x},${bounds.y},${bounds.width},${bounds.height}`);
    }
    return [...new Set(sizes.slice(10))];
  });
  expect(sizes).toHaveLength(1);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).gameMatTube.version)).toBe(1);
  const legacy = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!));
  await page.getByRole('button', { name: 'Upgrade to v3 · Keep dimensions', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Export part STL', includeHidden: true })).toBeEnabled({ timeout: 90000 });
  const converted = await page.evaluate(() => ({
    current: JSON.parse(localStorage.getItem('counter-tray-project')!),
    backup: JSON.parse(localStorage.getItem('insertforge-game-mat-prototype-backup')!)
  }));
  expect(converted.backup.gameMatTube).toEqual(legacy.gameMatTube);
  expect(converted.current.name).toBe(legacy.name);
  expect(converted.current.gameMatTube).toMatchObject({ version: 3, matDiameter: 67, matLength: 441.4, wall: 4.5,
    diameterClearance: 0, lengthClearance: 0, threadLength: 40, labelEnabled: false, patternLanes: 16 });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Export part STL', includeHidden: true })).toBeEnabled({ timeout: 90000 });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).gameMatTube)).toEqual(converted.current.gameMatTube);
});

test('moves a previous OpenSCAD document to JSCAD explicitly without changing its parameters', async ({ page }) => {
  const openscad: string[] = [];
  page.on('request', request => { if (/openscad/i.test(request.url())) openscad.push(request.url()); });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Game Mat Tube', exact: true }).click();
  const stl = page.getByRole('button', { name: 'Export part STL', exact: true, includeHidden: true });
  await expect(stl).toBeEnabled({ timeout: 90000 });
  const previous = await page.evaluate(() => {
    const project = JSON.parse(localStorage.getItem('counter-tray-project')!);
    project.name = 'Existing printed tube';
    project.gameMatTube = { ...project.gameMatTube, version: 2, matLength: 650, matDiameter: 70 };
    localStorage.setItem('counter-tray-project', JSON.stringify(project));
    localStorage.setItem('counter-tray-project:game-mat-tube', JSON.stringify(project));
    return project;
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Use JSCAD with these parameters', exact: true })).toBeVisible();
  await expect(stl).toBeDisabled();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).gameMatTube.version)).toBe(2);
  await page.getByRole('button', { name: 'Use JSCAD with these parameters', exact: true }).click();
  await expect(stl).toBeEnabled({ timeout: 90000 });
  await expect(page.getByLabel('Tube length (mm)', { exact: true })).toHaveValue('650');
  await expect(page.getByLabel('Inner diameter (mm)', { exact: true })).toHaveValue('70');
  const saved = await page.evaluate(() => ({
    current: JSON.parse(localStorage.getItem('counter-tray-project')!),
    backup: JSON.parse(localStorage.getItem('insertforge-game-mat-prototype-backup')!)
  }));
  expect(saved.backup).toMatchObject(previous);
  expect(saved.backup.gameMatTube).toEqual(previous.gameMatTube);
  expect(saved.current.gameMatTube).toEqual({ ...previous.gameMatTube, version: 3 });
  expect(saved.current.name).toBe(previous.name);
  expect(openscad).toEqual([]);
});

test('uses the original defaults and exports cached original parts with all preview plates', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Game Mat Tube', exact: true }).click();
  const stl = page.getByRole('button', { name: 'Export part STL', exact: true, includeHidden: true });
  await expect(page.getByRole('heading', { name: 'Game Mat Tube', exact: true })).toBeVisible();
  await expect(stl).toBeEnabled({ timeout: 90000 });
  await expect(page.getByLabel('Inner diameter (mm)', { exact: true })).toHaveValue('65');
  await expect(page.getByLabel('Tube length (mm)', { exact: true })).toHaveValue('430');
  await expect(page.getByLabel('Interchangeable label', { exact: true })).toBeChecked();
  await expect(page.getByRole('combobox', { name: 'Part', exact: true }).locator('option')).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Print bed', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Bed width (mm)', { exact: true })).toHaveAttribute('min', '120');
  await reveal(page, 'Project', 'Label');
  await page.getByLabel('Interchangeable label', { exact: true }).uncheck();
  await expect(stl).toBeEnabled({ timeout: 90000 });
  await reveal(page, 'Project', 'Dimensions');
  await page.getByLabel('Tube length (mm)', { exact: true }).fill('900');
  await page.getByLabel('Tube length (mm)', { exact: true }).press('Tab');
  await expect(stl).toBeEnabled({ timeout: 90000 });
  await expect(page.getByRole('combobox', { name: 'Part', exact: true }).locator('option')).toHaveCount(5);
  await page.getByRole('button', { name: 'Selected part', exact: true }).click();
  await page.getByRole('combobox', { name: 'Part', exact: true }).selectOption({ value: '4' });
  const download = page.waitForEvent('download');
  await stl.click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/-5\.stl$/);
  const bytes = await readFile((await file.path())!);
  expect(bytes.length).toBe(84 + 50 * bytes.readUInt32LE(80));
  await reveal(page, 'Project', 'Project files and exports');
  const zipDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export all parts · STL ZIP', exact: true }).click();
  const zipFile = await zipDownload;
  const zip = new ZipReader(new Uint8ArrayReader(await readFile((await zipFile.path())!)));
  expect((await zip.getEntries()).map(entry => entry.filename)).toEqual(['1-base.stl', '2-section-2.stl', '3-section-3.stl', '4-section-4.stl', '5-cap.stl']);
  await zip.close();
  await reveal(page, 'Print');
  await page.getByLabel('Bed width (mm)', { exact: true }).fill('120');
  await page.getByLabel('Bed width (mm)', { exact: true }).press('Tab');
  await expect(stl).toBeEnabled({ timeout: 90000 });
  await page.getByRole('button', { name: 'Print bed', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Plate', exact: true }).locator('option')).toHaveCount(2);
  await page.getByRole('combobox', { name: 'Plate', exact: true }).selectOption({ value: '1' });
  await reveal(page, 'Project', 'Project files and exports');
  const allDownload = page.waitForEvent('download', { timeout: 90000 });
  await page.getByRole('button', { name: 'Export all plates · 3MF', exact: true }).click();
  const allFile = await allDownload;
  const reader = new ZipReader(new Uint8ArrayReader(await readFile((await allFile.path())!)));
  const entries = await reader.getEntries();
  const config = await entries.find(entry => entry.filename === 'Metadata/model_settings.config')!.getData!(new TextWriter());
  expect([...config.matchAll(/<plate>/g)]).toHaveLength(2);
  expect([...config.matchAll(/<model_instance>/g)]).toHaveLength(5);
  const snapshot = JSON.parse(await entries.find(entry => entry.filename === 'Metadata/insertforge-project.json')!.getData!(new TextWriter()));
  expect(snapshot.gameMatTube).toMatchObject({ version: 3, sourceRevision: 'bf43f5c5ad77cf2b3454c75552f8ccace90b0673', threadLength: 40, wall: 4 });
  await reader.close();
  await reveal(page, 'Project', 'Dimensions');
  await page.getByLabel('Inner diameter (mm)', { exact: true }).fill('150');
  await page.getByLabel('Inner diameter (mm)', { exact: true }).press('Tab');
  await expect(page.getByRole('complementary').getByRole('alert')).toContainText('usable bed');
  await expect(stl).toBeDisabled();
  await page.reload();
  await expect(page.getByLabel('Inner diameter (mm)', { exact: true })).toHaveValue('65');
  await expect(page.getByLabel('Tube length (mm)', { exact: true })).toHaveValue('900');
  await expect(stl).toBeEnabled({ timeout: 90000 });
  expect(errors).toEqual([]);
});

test('keeps the original 4 mm wall with its tested label, pattern parameters and exports', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Game Mat Tube', exact: true }).click();
  const exportAll = page.getByRole('button', { name: 'Export all plates · 3MF', exact: true, includeHidden: true });
  await expect(exportAll).toBeEnabled({ timeout: 90000 });
  await reveal(page, 'Project', 'Dimensions');
  await page.getByLabel('Tube length (mm)', { exact: true }).fill('200');
  await page.getByLabel('Tube length (mm)', { exact: true }).press('Tab');
  await expect(exportAll).toBeEnabled({ timeout: 90000 });
  await reveal(page, 'Project', 'Manufacturing');
  await expect(page.getByLabel('Wall thickness (mm)', { exact: true })).toHaveValue('4');
  await expect(page.getByLabel('Female thread length (mm)', { exact: true })).toHaveValue('40');
  await reveal(page, 'Project', 'Surface pattern');
  await page.getByLabel('Surface pattern', { exact: true }).check();
  await expect(exportAll).toBeEnabled({ timeout: 120000 });
  await expect(page.getByLabel('Pattern depth parameter (mm)', { exact: true })).toHaveAttribute('max', '0.8');
  await expect(page.getByLabel('Pattern lanes', { exact: true })).toHaveValue('10');
  await expect(page.getByLabel('Pattern angle (°)', { exact: true })).toHaveValue('45');
  await expect(page.getByRole('combobox', { name: 'Part', exact: true }).locator('option')).toHaveCount(3);
  await page.getByRole('combobox', { name: 'Part', exact: true }).selectOption({ value: '2' });
  const labelDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export part STL', exact: true }).click();
  const labelFile = await labelDownload;
  expect(labelFile.suggestedFilename()).toMatch(/-3\.stl$/);
  await page.screenshot({ path: '/tmp/insertforge-original-tube-pattern-bed.png', fullPage: true });
  await page.getByRole('button', { name: 'Assembled', exact: true }).click();
  await page.screenshot({ path: '/tmp/insertforge-original-tube-pattern-assembled.png', fullPage: true });
  await reveal(page, 'Project', 'Project files and exports');
  const download = page.waitForEvent('download', { timeout: 120000 });
  await exportAll.click();
  const file = await download;
  const reader = new ZipReader(new Uint8ArrayReader(await readFile((await file.path())!)));
  const entries = await reader.getEntries();
  const model = await entries.find(entry => entry.filename === '3D/3dmodel.model')!.getData!(new TextWriter());
  expect([...model.matchAll(/<mesh>/g)]).toHaveLength(3);
  const snapshot = JSON.parse(await entries.find(entry => entry.filename === 'Metadata/insertforge-project.json')!.getData!(new TextWriter()));
  expect(snapshot.gameMatTube).toMatchObject({ version: 3, surfacePattern: true, labelEnabled: true, wall: 4, patternAngle: 45, patternTwistGain: 1 });
  await reader.close();
  await page.reload();
  await expect(page.getByLabel('Interchangeable label', { exact: true })).toBeChecked();
  await expect(exportAll).toBeEnabled({ timeout: 120000 });
  expect(errors).toEqual([]);
});
