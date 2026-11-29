import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
const reference = JSON.parse(readFileSync(new URL('../static/projects/kallax-4x3-vertical-v1.json', import.meta.url), 'utf8'));
test.use({ actionTimeout: 10_000 });

test('3MF plate process is a project preference and survives reload without changing modules', async ({ page }) => {
  await page.addInitScript(project => {
    if (!localStorage.getItem('counter-tray-project')) localStorage.setItem('counter-tray-project', JSON.stringify(project));
    localStorage.setItem('insertforge-interface', 'modern');
  }, reference);
  await page.goto('/');
  const modules = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).shelfModules);
  const process = page.getByRole('combobox', { name: '3MF plate process', exact: true });
  await expect(process).toHaveValue('standard');
  await process.selectOption('draft');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).shelfExportProcess)).toBe('draft');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).shelfModules)).toEqual(modules);
  await page.reload();
  await expect(process).toHaveValue('draft');
});

test('centred opening offers optional prototype side trims in both views', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.addInitScript(project => {
    const single = project.shelfModules.find((module: { type: string }) => module.type === 'card-drawer');
    project.shelfModules = Array.from({ length: 12 }, (_, index) => ({ ...single, id: `trim-example-${index}`, name: `Card drawer ${index + 1}`, placement: undefined, params: { ...single.params, columns: 1 } }));
    project.selectedShelfModuleId = project.shelfModules[0].id;
    localStorage.setItem('counter-tray-project', JSON.stringify(project));
    localStorage.setItem('insertforge-interface', 'modern');
  }, reference);
  await page.goto('/');
  const opening = page.getByRole('region', { name: 'KALLAX opening layout' });
  const toggle = opening.getByRole('button', { name: 'Side trims · prototype' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(opening.getByText(/Front side space/)).toContainText('7.1 mm each');
  await expect(opening.locator('canvas').first()).toBeVisible();
  await opening.getByRole('button', { name: 'Front', exact: true }).click();
  await page.screenshot({ path: '/tmp/insertforge-side-trims-3d.png' });
  await opening.getByRole('button', { name: '2D layout', exact: true }).click();
  await expect(opening.locator('rect[aria-label$="prototype side trim"]')).toHaveCount(2);
  await page.screenshot({ path: '/tmp/insertforge-side-trims-2d.png' });
  await toggle.click();
  await expect(opening.locator('rect[aria-label$="prototype side trim"]')).toHaveCount(0);
  await opening.getByRole('button', { name: '3D opening', exact: true }).click();
  await expect(opening.locator('canvas').first()).toBeVisible();
  await expect(opening.locator('[role="alert"]')).toHaveCount(0);
  await opening.getByRole('button', { name: 'Inspect / print side trims' }).click();
  const trimDialog = page.getByRole('dialog', { name: 'Side trims · print prototype' });
  await expect(trimDialog.locator('canvas').first()).toBeVisible();
  await expect(trimDialog.getByRole('button', { name: /Download left · section-/ })).toHaveCount(3);
  const completeDownload = page.waitForEvent('download', { timeout: 60_000 });
  await trimDialog.getByRole('button', { name: 'Download all parts · one plate · 3MF', exact: true }).click();
  const completeFile = await completeDownload;
  expect(completeFile.suggestedFilename()).toBe('kallax-side-trims-rounded-hook-v7-one-plate.3mf');
  await completeFile.saveAs('/tmp/kallax-side-trims-rounded-hook-v7-one-plate.3mf');
  await page.screenshot({ path: '/tmp/insertforge-complete-trims.png' });
  const centralDownload = page.waitForEvent('download');
  await trimDialog.getByRole('button', { name: 'Download left · section-2-of-3 · 3MF', exact: true }).click();
  expect((await centralDownload).suggestedFilename()).toContain('section-2-of-3-through-extraction');
  await trimDialog.getByRole('button', { name: 'Extraction hook', exact: true }).click();
  await page.screenshot({ path: '/tmp/insertforge-extraction-hook.png' });
  const hookDownload = page.waitForEvent('download');
  await trimDialog.getByRole('button', { name: 'Download hook · 3MF', exact: true }).click();
  const hookFile = await hookDownload;
  expect(hookFile.suggestedFilename()).toBe('kallax-trim-through-hook-v7-rounded.3mf');
  await hookFile.saveAs('/tmp/kallax-trim-through-hook-v7-rounded.3mf');
  await trimDialog.getByRole('button', { name: '40 mm dovetail sample', exact: true }).click();
  await expect(trimDialog.getByText('Left · male · print dimensions')).toBeVisible();
  const download = page.waitForEvent('download');
  await trimDialog.getByRole('button', { name: 'Download right · 3MF' }).click();
  expect((await download).suggestedFilename()).toContain('dovetail-v6-front-down-right-6.60x40.00mm.3mf');
  await trimDialog.getByRole('button', { name: /One row/ }).click();
  await expect(trimDialog.getByRole('button', { name: /One row/ })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: '/tmp/insertforge-trim-print-preview.png' });
  await trimDialog.getByRole('button', { name: 'Top trims', exact: true }).click();
  await expect(trimDialog.getByText('Top 2 · left to right · print dimensions')).toBeVisible();
  const topDownload = page.waitForEvent('download');
  await trimDialog.getByRole('button', { name: 'Download top trims · one plate · 3MF', exact: true }).click();
  const topFile = await topDownload;
  expect(topFile.suggestedFilename()).toBe('kallax-top-trims-v2-two-halves-plus2mm-one-plate.3mf');
  await topFile.saveAs('/tmp/kallax-top-trims-v2-two-halves-plus2mm-one-plate.3mf');
  await page.screenshot({ path: '/tmp/insertforge-top-trims.png' });
  await trimDialog.getByRole('button', { name: 'Bottom supports', exact: true }).click();
  await expect(trimDialog.getByText('Bottom rear 2 · 5 mm level · print dimensions')).toBeVisible();
  const bottomDownload = page.waitForEvent('download', { timeout: 30_000 });
  await trimDialog.getByRole('button', { name: 'Download bottom supports · one plate · 3MF', exact: true }).click();
  const bottomFile = await bottomDownload;
  expect(bottomFile.suggestedFilename()).toBe('kallax-bottom-supports-v2-thick-walls-one-plate.3mf');
  await bottomFile.saveAs('/tmp/kallax-bottom-supports-v2-thick-walls-one-plate.3mf');
  await page.screenshot({ path: '/tmp/insertforge-bottom-supports.png' });
  await trimDialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(trimDialog).not.toBeVisible();
});

for (const width of [1280, 1920]) {
  test(`Selected module camera controls do not overlap the orientation cube or KALLAX reference at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.addInitScript(project => {
      localStorage.setItem('counter-tray-project', JSON.stringify(project));
      localStorage.setItem('insertforge-interface', 'modern');
    }, reference);
    await page.goto('/');
    await page.getByRole('button', { name: 'Selected module', exact: true }).click();
    const view = page.locator('.moduleView');
    expect((await view.boundingBox())!.y).toBeLessThan(60);
    const toolbar = view.locator('.viewerCameraToolbar');
    await expect(toolbar).toBeVisible();
    const cube = await view.locator('.viewCube').boundingBox();
    const controls = await toolbar.boundingBox();
    const referenceBox = await page.locator('.shelfReference').boundingBox();
    const overlaps = (a: NonNullable<typeof cube>, b: NonNullable<typeof cube>) =>
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    expect(overlaps(controls!, cube!)).toBe(false);
    expect(overlaps(controls!, referenceBox!)).toBe(false);
    expect(overlaps(cube!, referenceBox!)).toBe(false);
    await toolbar.getByRole('button', { name: 'Front', exact: true }).click();
    await page.screenshot({ path: `/tmp/insertforge-camera-controls-${width}.png` });
  });
}

for (const theme of ['light', 'dark']) for (const density of ['balanced', 'compact']) {
  test(`${theme} ${density}: shared fields, equal actions, theme and density retain project and canvas`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.addInitScript(({ project, theme, density }) => {
      localStorage.setItem('counter-tray-project', JSON.stringify(project));
      localStorage.setItem('insertforge-interface', 'modern');
      localStorage.setItem('insertforge-density', density);
      localStorage.setItem('mode-watcher-mode', theme);
    }, { project: reference, theme, density });
    await page.goto('/');
    const editor = page.getByRole('complementary', { name: 'Shelf module editor' });
    await expect(editor.getByRole('heading', { name: 'Drawer · Dovetail · 380 mm', exact: true })).toBeVisible();
    await expect(page.locator('.appContainer')).toHaveClass(new RegExp(theme));
    await expect(page.locator('.appContainer')).toHaveAttribute('data-density', density);
    const projectLength = editor.getByLabel('Drawer length (mm)', { exact: true });
    const name = editor.getByLabel('Name', { exact: true });
    const depth = editor.getByLabel('Exterior depth (mm)', { exact: true });
    const joint = editor.getByRole('combobox', { name: 'Drawer joint design', exact: true });
    const selectedDrawer = page.getByRole('combobox', { name: 'Selected drawer', exact: true });
    const appearances = await Promise.all([projectLength, name, depth, joint, selectedDrawer].map(field => field.evaluate(element => {
      const style = getComputedStyle(element);
      return { background: style.backgroundColor, height: element.getBoundingClientRect().height, width: element.getBoundingClientRect().width };
    })));
    expect(new Set(appearances.map(field => field.background)).size).toBe(1);
    expect(new Set(appearances.map(field => field.height)).size).toBe(1);
    expect(appearances[0].height).toBeCloseTo(density === 'balanced' ? 36 : 32, 0);
    expect(Math.max(...appearances.slice(0, 4).map(field => field.width)) - Math.min(...appearances.slice(0, 4).map(field => field.width))).toBeLessThan(2);
    const part = editor.locator('.part').first();
    const actions = part.locator('[data-ui-actions]');
    await expect(actions).toHaveAttribute('data-ui-actions', '');
    const first = await actions.getByRole('button').nth(0).boundingBox();
    const second = await actions.getByRole('button').nth(1).boundingBox();
    expect(Math.abs(first!.width - second!.width)).toBeLessThan(1);
    expect(Math.abs(first!.height - second!.height)).toBeLessThan(1);
    for (const measure of await editor.locator('[data-ui-measure]').all()) {
      expect(await measure.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    }
    const sample = editor.getByRole('button', { name: 'Closed front fit test · 3MF', exact: true });
    await sample.scrollIntoViewIfNeeded();
    await sample.hover();
    await expect(page.getByRole('tooltip').filter({ hasText: 'Exports the front' })).toHaveCount(0);
    await expect(page.getByRole('tooltip').filter({ hasText: 'Exports the closed front' })).toBeVisible();
    await expect(editor.getByRole('button', { name: 'About the front fit test', exact: true })).toBeHidden();
    await page.mouse.move(0, 0);
    await expect(page.getByRole('tooltip').filter({ hasText: 'Exports the closed front' })).toBeHidden();
    await editor.evaluate(element => element.scrollTop = 0);
    await page.screenshot({ path: `/tmp/insertforge-design-${theme}-${density}.png`, fullPage: true });
    const canvasCount = await page.locator('canvas').count();
    const next = density === 'balanced' ? 'compact' : 'balanced';
    await page.getByLabel('Interface density', { exact: true }).selectOption(next);
    await expect(page.locator('.appContainer')).toHaveAttribute('data-density', next);
    expect(await page.locator('canvas').count()).toBe(canvasCount);
    await expect(depth).toHaveValue('380');
    expect(await page.evaluate(() => localStorage.getItem('insertforge-density'))).toBe(next);
  });
}
