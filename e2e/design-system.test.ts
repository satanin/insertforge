import { expect, test } from './fixtures';
import { readFileSync } from 'node:fs';
const reference = JSON.parse(readFileSync(new URL('../static/projects/kallax-4x3-vertical-v1.json', import.meta.url), 'utf8'));
test.use({ actionTimeout: 10_000 });

test('complete project previews and downloads unique plates with repeat counts and a packed double shell', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.addInitScript(project => {
    const source = project.shelfModules.find((module: { type: string; params: { manufacturing?: { jointStyle?: string } } }) => module.type === 'card-drawer' && module.params.manufacturing?.jointStyle === 'divider-dovetail');
    project.shelfModules = Array.from({ length: 11 }, (_, index) => ({ ...source, id: `plate-${index}`, name: `Card Drawer ${index + 1}`, placement: undefined,
      params: { ...source.params, columns: index === 10 ? 2 : 1, centerDivider: index === 10, wideHandle: index === 10 } }));
    project.selectedShelfModuleId = 'plate-10';
    localStorage.setItem('counter-tray-project', JSON.stringify(project));
    localStorage.setItem('insertforge-interface', 'modern');
  }, reference);
  await page.goto('/');
  const editor = page.getByRole('complementary', { name: 'Shelf module editor' });
  const start = Date.now();
  await editor.getByRole('button', { name: 'Project', exact: true }).click();
  await editor.getByText('Print plates', { exact: true }).click();
  await editor.getByRole('button', { name: 'Preview plates', exact: true }).click();
  await expect(page.locator('.previewControls output')).toHaveText('Complete project preview · 5 unique plates');
  console.log(`Unique project preview ready in ${Date.now() - start} ms`);
  await editor.getByText('5 unique plates · 23 print runs', { exact: true }).click();
  await expect(editor.getByText(/x10 · 1 × 1 Shell/)).toBeVisible();
  await expect(editor.getByText(/x1 · 2 × 1 Shell/)).toContainText('14 parts');
  await page.locator('.moduleView').getByRole('button', { name: 'Top', exact: true }).click();
  await page.waitForTimeout(900); // Let the camera transition settle for visual inspection.
  await page.screenshot({ path: '/tmp/insertforge-unique-project-plates.png' });
  const download = page.waitForEvent('download', { timeout: 30_000 });
  await editor.getByRole('button', { name: 'Download 3MF', exact: true }).click();
  await (await download).saveAs('/tmp/kallax-unique-project-plates.3mf');
  await expect(editor.getByText(/5 plates|5 unique plates/).filter({ hasText: /Repeat each plate/ })).toContainText('23 print runs');
});

test('merging automatic drawers renumbers their names and retains a customised drawer across reload', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.addInitScript(project => {
    const source = project.shelfModules.find((module: { type: string }) => module.type === 'card-drawer');
    project.shelfModules = Array.from({ length: 12 }, (_, index) => ({ ...source, id: `name-${index}`, name: `Card Drawer ${index + 1}`, placement: undefined, params: { ...source.params, columns: 1 } }));
    project.selectedShelfModuleId = 'name-11';
    if (!localStorage.getItem('counter-tray-project')) localStorage.setItem('counter-tray-project', JSON.stringify(project));
    localStorage.setItem('insertforge-interface', 'modern');
  }, reference);
  await page.goto('/');
  const name = page.getByRole('textbox', { name: 'Name', exact: true });
  const inspector = page.getByRole('navigation', { name: 'Inspector sections' });
  const printSection = page.locator('#shelf-print-setup');
  const projectSection = page.locator('#shelf-project-options');
  const moduleSection = page.locator('#shelf-selected-module');
  for (const section of [printSection, projectSection, moduleSection]) {
    await expect(section).toHaveJSProperty('open', false);
  }
  await inspector.getByRole('button', { name: 'Module', exact: true }).click();
  await name.fill('Cartas Magic');
  await name.press('Tab');
  const views = page.getByRole('navigation', { name: 'Shelf workspace view' });
  await expect(views.getByRole('button', { name: 'Cartas Magic', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await views.getByRole('button', { name: 'KALLAX overview', exact: true }).click();
  const layout = page.getByRole('group', { name: 'Front view of the KALLAX opening' });
  await page.getByRole('button', { name: '2D layout', exact: true }).click();
  await inspector.getByRole('button', { name: 'Print', exact: true }).click();
  const bedWidth = printSection.getByRole('spinbutton', { name: 'Bed width (mm)', exact: true });
  await bedWidth.fill('255');
  await bedWidth.press('Tab');
  await inspector.getByRole('button', { name: 'Project', exact: true }).click();
  await layout.getByRole('button', { name: 'Select Drawer 1 × 1 · 3', exact: true }).click();
  await expect(printSection).toHaveJSProperty('open', false);
  await expect(projectSection).toHaveJSProperty('open', false);
  await expect(moduleSection).toHaveJSProperty('open', true);
  await inspector.getByRole('button', { name: 'Print', exact: true }).click();
  await expect(bedWidth).toHaveValue('255');
  await page.getByRole('button', { name: 'Merge with Drawer 1 × 1 · 4', exact: true }).click();
  await expect(layout.getByRole('button', { name: 'Select Drawer 2 × 1 · 3', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(name).toHaveValue('Drawer 2 × 1 · 3');
  const expected = ['Drawer 1 × 1 · 1', 'Drawer 1 × 1 · 2', 'Drawer 2 × 1 · 3',
    ...Array.from({ length: 7 }, (_, index) => `Drawer 1 × 1 · ${index + 4}`), 'Cartas Magic'];
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).shelfModules.map((module: { name: string }) => module.name))).toEqual(expected);
  await page.reload();
  for (const section of [printSection, projectSection, moduleSection]) {
    await expect(section).toHaveJSProperty('open', false);
  }
  await inspector.getByRole('button', { name: 'Print', exact: true }).click();
  await expect(bedWidth).toHaveValue('255');
  await page.getByRole('button', { name: '2D layout', exact: true }).click();
  await expect(layout.getByRole('button', { name: 'Select Cartas Magic', exact: true })).toBeVisible();
  await expect(layout.getByRole('button', { name: 'Select Drawer 2 × 1 · 3', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('card content preserves a full KALLAX opening and rejects a format that does not fit', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.addInitScript(project => {
    const source = project.shelfModules.find((module: { type: string }) => module.type === 'card-drawer');
    project.shelfModules = Array.from({ length: 11 }, (_, index) => ({ ...source, id: `content-${index}`, name: `Content drawer ${index + 1}`, placement: undefined,
      params: { ...source.params, columns: index === 10 ? 2 : 1 } }));
    project.selectedShelfModuleId = 'content-10';
    project.cardSizes.push({ id: 'fit-mini', name: 'Small test cards', width: 44, length: 66, thickness: 0.3 },
      { id: 'fit-large', name: 'Oversized test cards', width: 110, length: 150, thickness: 0.3 });
    if (!localStorage.getItem('counter-tray-project')) localStorage.setItem('counter-tray-project', JSON.stringify(project));
    localStorage.setItem('insertforge-interface', 'modern');
  }, reference);
  await page.goto('/');
  const editor = page.getByRole('complementary', { name: 'Shelf module editor' });
  const format = editor.getByRole('combobox', { name: 'Card format', exact: true });
  const opening = page.getByRole('region', { name: 'KALLAX opening layout' });
  await expect(opening.getByText(/11 drawers in opening/)).toBeVisible();
  await expect(page.locator('#shelf-project-options').getByText('Advanced system settings', { exact: true })).toHaveCount(0);
  await editor.getByRole('button', { name: 'Module', exact: true }).click();
  await editor.getByText('Preview options', { exact: true }).click();
  await format.selectOption('fit-mini');
  await page.getByRole('button', { name: 'KALLAX overview', exact: true }).click();
  await expect(opening.getByText(/11 drawers in opening/)).toBeVisible();
  await expect(opening.getByText(/Outside the opening/)).toHaveCount(0);
  const accepted = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).shelfModules);
  await format.selectOption('fit-large');
  await expect(format).toHaveValue('fit-mini');
  await expect(editor.getByRole('alert')).toContainText('this drawer allows');
  await expect(opening).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).shelfModules)).toEqual(accepted);
  await page.reload();
  await editor.getByRole('button', { name: 'Module', exact: true }).click();
  await editor.getByText('Preview options', { exact: true }).click();
  await expect(format).toHaveValue('fit-mini');
  await expect(opening.getByText(/11 drawers in opening/)).toBeVisible();
});

test('editing one of several drawers switches the viewer and focuses that drawer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.addInitScript(project => {
    const source = project.shelfModules.find((module: { type: string }) => module.type === 'card-drawer');
    project.shelfModules = [{ ...source, placement: undefined, name: 'Drawer pair',
      params: { ...source.params, columns: 1, rows: 2, stackedDrawers: true, separateDrawerSettings: true } }];
    project.selectedShelfModuleId = source.id;
    localStorage.setItem('counter-tray-project', JSON.stringify(project));
    localStorage.setItem('insertforge-interface', 'modern');
  }, reference);
  await page.goto('/');
  const views = page.locator('main').getByRole('navigation', { name: 'Shelf workspace view' });
  await expect(views.getByRole('button', { name: 'KALLAX overview' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('navigation', { name: 'Inspector sections' }).getByRole('button', { name: 'Module' }).click();
  await page.locator('#shelf-selected-module summary').filter({ hasText: /^Lower drawer$/ }).click();
  await page.locator('#shelf-selected-module summary').filter({ hasText: /^Upper drawer$/ }).click();
  const profiles = page.getByRole('combobox', { name: 'Drawer wall profile' });
  const focus = page.getByRole('combobox', { name: 'Focus drawer' });
  await profiles.nth(1).selectOption('full');
  await expect(views.getByRole('button', { name: 'Drawer pair' })).toHaveAttribute('aria-pressed', 'true');
  await expect(focus).toHaveValue('1');
  await expect(page.getByRole('slider', { name: 'Explode' })).toHaveValue('70');
  await profiles.nth(0).selectOption('full');
  await expect(focus).toHaveValue('0');
  await focus.selectOption({ label: 'All drawers' });
  await expect(focus).toHaveValue('');
});

test('3MF process choices stay hidden even in projects with a saved Draft preference', async ({ page }) => {
  await page.addInitScript(project => {
    project.shelfExportProcess = 'draft';
    if (!localStorage.getItem('counter-tray-project')) localStorage.setItem('counter-tray-project', JSON.stringify(project));
    localStorage.setItem('insertforge-interface', 'modern');
  }, reference);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'KALLAX Modular Drawers', exact: true })).toBeVisible();
  const process = page.getByRole('combobox', { name: '3MF plate process', exact: true });
  await expect(process).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).shelfExportProcess)).toBe('draft');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'KALLAX Modular Drawers', exact: true })).toBeVisible();
  await expect(process).toHaveCount(0);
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
  const toggle = opening.locator('button').filter({ hasText: /^Show trims$/ });
  await expect(toggle).toBeHidden();
  await expect(opening.getByRole('button', { name: 'Rear aligned', exact: true })).toBeHidden();
  await opening.getByText('View options', { exact: true }).click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(opening.getByRole('button', { name: 'Rear aligned', exact: true })).toHaveAttribute('aria-pressed', 'true');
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
    await page.getByRole('navigation', { name: 'Shelf workspace view' }).getByRole('button').nth(1).click();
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
    await expect(editor.getByRole('heading', { name: 'KALLAX Modular Drawers', exact: true })).toBeVisible();
    await expect(page.locator('.appContainer')).toHaveClass(new RegExp(theme));
    await expect(page.locator('.appContainer')).toHaveAttribute('data-density', density);
    await editor.getByRole('button', { name: 'Project', exact: true }).click();
    await editor.getByRole('button', { name: 'Module', exact: true }).click();
    await editor.getByText('Export parts', { exact: true }).click();
    const projectLength = editor.getByLabel('Module length · without handle (mm)', { exact: true });
    const name = editor.getByLabel('Name', { exact: true });
    const depth = editor.getByLabel('Exterior depth (mm)', { exact: true });
    const joint = editor.locator('#shelf-selected-module .jointDesignTrigger');
    const appearances = await Promise.all([projectLength, name, depth, joint].map(field => field.evaluate(element => {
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
    for (const measure of await editor.locator('[data-ui-measure]:visible').all()) {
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
