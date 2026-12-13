import { expect, test } from '@playwright/test';
import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js';
import { readFile } from 'node:fs/promises';
import stackedTJunction from '../src/lib/layout/fixtures/stacked-t-junction.json' with { type: 'json' };

test('switches fixed compartments to removable inserts, inspects assembly and preserves them in project JSON', async ({
  page
}) => {
  test.setTimeout(60000);
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  for (const [label, value] of [
    ['Opening width', '120'],
    ['Opening height', '90']
  ]) {
    const input = page.getByRole('spinbutton', { name: label, exact: true });
    await input.fill(value);
    await input.press('Tab');
  }
  const depth = page.getByRole('spinbutton', { name: 'Common depth · mm', exact: true });
  await depth.fill('110');
  await depth.press('Tab');
  await choose('Shell 1');
  await choose('Edit drawers');
  await choose('Drawer 1');
  await choose('Edit compartments');
  await choose('Compartment 1');
  await choose('Split vertically');
  await choose('Split horizontally');
  const type = page.getByRole('combobox', { name: 'Divider type', exact: true });
  await expect(type).toHaveValue('fixed');
  await page.getByRole('combobox', { name: 'Divider height mode', exact: true }).selectOption('custom');
  await type.selectOption('removable');
  await expect(type).toHaveValue('removable');
  await choose('Undo');
  await expect(type).toHaveValue('fixed');
  await choose('Redo');
  await expect(type).toHaveValue('removable');
  await choose('Preview 3D');
  const preview = page.getByRole('region', { name: 'Basic Kallax 3D preview' });
  await expect(preview.getByRole('status', { name: '3D project totals' })).toHaveText(
    '1 shells · 1 drawers · 3 compartments · 2 removable dividers',
    {
      timeout: 20000
    }
  );
  await preview.getByRole('checkbox', { name: 'Show shells', exact: true }).uncheck();
  await preview.getByRole('button', { name: 'Top', exact: true }).click();
  await page.screenshot({ path: '/tmp/insertforge-custom-removable-assembled.png' });
  await preview.getByRole('slider', { name: 'Divider lift · %', exact: true }).focus();
  await preview.getByRole('slider', { name: 'Divider lift · %', exact: true }).press('End');
  await expect(preview.getByRole('slider', { name: 'Drawer extraction · %', exact: true })).toHaveValue('100');
  await preview.getByRole('combobox', { name: 'Divider view', exact: true }).selectOption('x');
  await preview.getByRole('button', { name: 'Perspective', exact: true }).click();
  await page.screenshot({ path: '/tmp/insertforge-custom-removable-lifted.png' });
  await preview.getByRole('combobox', { name: 'Divider view', exact: true }).selectOption('y');
  await preview.getByRole('checkbox', { name: 'Show dividers', exact: true }).uncheck();
  await choose('2D layout');
  await page.reload();
  await exposeProjectControls(page);
  await choose('Shell 1');
  await choose('Edit drawers');
  await choose('Drawer 1');
  await choose('Edit compartments');
  await expect(type).toHaveValue('removable');
  const height = page.getByRole('spinbutton', { name: 'Divider height · mm', exact: true });
  await height.fill('2');
  await height.press('Tab');
  await expect(height).toHaveValue('20');
  await expect(page.getByRole('region', { name: 'Kallax Custom Designer workspace' }).getByRole('alert')).toContainText(
    'height 6'
  );
  await choose('Manufacturing');
  const manufacturing = page.getByRole('region', { name: 'Kallax manufacturing preview' });
  await expect(manufacturing.getByRole('status', { name: 'Manufacturing status' })).toContainText('complete parts', {
    timeout: 20000
  });
  await manufacturing.locator('summary').filter({ hasText: 'Export parts' }).click();
  const download = page.waitForEvent('download');
  await manufacturing.getByRole('button', { name: /^Export .*removable divider 1.*STL$/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toContain('removable-divider');
  await choose('2D layout');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner);
  expect(saved.version).toBe(8);
  expect(saved.interiors.levels.find((l: { kind: string }) => l.kind === 'compartments').dividerMode).toBe('removable');
});

test('configures fixed divider height without changing the layout and restores it on reload', async ({ page }) => {
  test.setTimeout(60000);
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const height = page.getByRole('spinbutton', { name: 'Opening height', exact: true });
  await height.fill('80');
  await height.press('Tab');
  await choose('Shell 1');
  await choose('Edit drawers');
  await choose('Drawer 1');
  await choose('Edit compartments');
  await choose('Compartment 1');
  await choose('Split vertically');
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.interiors?.levels.find(
            (l: { kind: string }) => l.kind === 'compartments'
          )?.layout.regions.length
      )
    )
    .toBe(2);
  const before = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.interiors.levels.find(
        (l: { kind: string }) => l.kind === 'compartments'
      ).layout
  );
  const mode = page.getByRole('combobox', { name: 'Divider height mode', exact: true });
  await expect(mode).toHaveValue('full');
  await mode.selectOption('custom');
  const input = page.getByRole('spinbutton', { name: 'Divider height · mm', exact: true });
  await expect(input).toHaveValue('20');
  await input.fill('15');
  await input.press('Tab');
  await choose('Undo');
  await expect(input).toHaveValue('20');
  await choose('Redo');
  await expect(input).toHaveValue('15');
  await input.fill('999');
  await input.press('Tab');
  await expect(input).toHaveValue('15');
  await expect(page.getByRole('region', { name: 'Kallax Custom Designer workspace' }).getByRole('alert')).toContainText(
    'Divider height must'
  );
  await choose('Preview 3D');
  const preview = page.getByRole('region', { name: 'Basic Kallax 3D preview' });
  await expect(preview.getByRole('status', { name: '3D project totals' })).toHaveText(
    '1 shells · 1 drawers · 2 compartments',
    { timeout: 20000 }
  );
  await preview.getByRole('checkbox', { name: 'Show shells', exact: true }).uncheck();
  await page.screenshot({ path: '/tmp/insertforge-custom-short-dividers.png' });
  await choose('2D layout');
  await page.reload();
  await exposeProjectControls(page);
  await choose('Shell 1');
  await choose('Edit drawers');
  await choose('Drawer 1');
  await choose('Edit compartments');
  await expect(mode).toHaveValue('custom');
  await expect(input).toHaveValue('15');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner);
  expect(saved.version).toBe(7);
  expect(saved.interiors.levels.find((l: { kind: string }) => l.kind === 'compartments').layout).toEqual(before);
});

test('marks Custom Designer as test phase in the module menu and every workspace view', async ({ page }) => {
  await page.goto('/');
  const menu = page.getByRole('dialog', { name: 'Projects', exact: true });
  const open = menu.getByRole('button', { name: 'Open Kallax Custom Designer', exact: true });
  await expect(open).toHaveAccessibleDescription(/Test phase/);
  await open.click();
  const notice = page.getByRole('note', { name: 'Custom Designer test phase', exact: true });
  await expect(notice).toBeVisible();
  await page.getByRole('button', { name: 'Preview 3D', exact: true }).click();
  await expect(notice).toBeVisible();
  await page.getByRole('button', { name: 'Manufacturing', exact: true }).click();
  await expect(notice).toBeVisible();
});

test('production exposes only repository presets and never browser draft authoring', async ({ page }) => {
  test.skip(process.env.PLAYWRIGHT_PRODUCTION !== '1', 'Requires the production build.');
  await openDesigner(page);
  await page.evaluate(() => {
    const project = JSON.parse(localStorage.getItem('counter-tray-project')!);
    localStorage.setItem(
      'insertforge-custom-project-presets-v1',
      JSON.stringify({
        version: 1,
        presets: [{ id: 'hidden-draft', name: 'Private draft', designer: project.customDesigner }]
      })
    );
  });
  await page.reload();
  await exposeProjectControls(page);
  await page.getByText('Project templates', { exact: true }).click();
  for (const name of [
    'Save current as preset',
    'Import preset · JSON',
    'Rename preset',
    'Delete preset',
    'Export preset · JSON'
  ]) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
  }
  await expect(page.getByRole('textbox', { name: 'Preset name', exact: true })).toHaveCount(0);
  const presets = page.getByRole('combobox', { name: 'Project template', exact: true });
  expect(await presets.locator('option').count()).toBeGreaterThanOrEqual(3);
  await expect(presets.locator('option', { hasText: 'Private draft' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Load template', exact: true })).toBeVisible();
});

test('saves, reloads, renames and imports personal presets without changing the open project until loading', async ({
  page
}) => {
  test.setTimeout(60000);
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await page.getByText('Project templates', { exact: true }).click();
  const name = page.getByRole('textbox', { name: 'Preset name', exact: true });
  const presets = page.getByRole('combobox', { name: 'Project template', exact: true });
  await name.fill('My drawer project');
  await choose('Save current as preset');
  await expect(presets.locator('option:checked')).toHaveText('My drawer project');
  await choose('Shell 1');
  await choose('Split vertically');
  const canvas = page.getByRole('group', { name: '2D region layout', exact: true });
  await expect(canvas.getByRole('button')).toHaveCount(2);
  page.once('dialog', (dialog) => dialog.dismiss());
  await choose('Load template');
  await expect(canvas.getByRole('button')).toHaveCount(2);
  page.once('dialog', (dialog) => dialog.accept());
  await choose('Load template');
  await expect(canvas.getByRole('button')).toHaveCount(1);
  await choose('Undo');
  await expect(canvas.getByRole('button')).toHaveCount(2);
  await choose('Redo');
  await expect(canvas.getByRole('button')).toHaveCount(1);
  await name.fill('Renamed drawers');
  await choose('Rename preset');
  await expect(presets.locator('option:checked')).toHaveText('Renamed drawers');
  const exportedPreset = page.waitForEvent('download');
  await choose('Export preset · JSON');
  const presetDownload = await exportedPreset;
  const presetData = JSON.parse(await readFile((await presetDownload.path())!, 'utf8'));
  expect(presetData.name).toBe('Renamed drawers');
  expect(presetData.designer.layout.regions).toHaveLength(1);
  expect(presetDownload.suggestedFilename()).toMatch(/\.preset\.json$/);
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.layout.regions.length
      )
    )
    .toBe(1);
  const before = await page.evaluate(() => localStorage.getItem('counter-tray-project')!);
  const imported = JSON.stringify({ ...JSON.parse(before), name: 'Imported project' });
  await page
    .getByLabel('Import preset from project JSON', { exact: true })
    .setInputFiles({ name: 'saved.json', mimeType: 'application/json', buffer: Buffer.from(imported) });
  await expect(presets.locator('option:checked')).toHaveText('Imported project');
  expect(await page.evaluate(() => localStorage.getItem('counter-tray-project'))).toBe(before);
  page.once('dialog', (dialog) => dialog.accept());
  await choose('Delete preset');
  await expect(presets.locator('option')).not.toContainText(['Imported project']);
  expect(await page.evaluate(() => localStorage.getItem('counter-tray-project'))).toBe(before);
  await page.reload();
  await exposeProjectControls(page);
  await page.getByText('Project templates', { exact: true }).click();
  await presets.selectOption({ label: 'Renamed drawers' });
  await expect(name).toHaveValue('Renamed drawers');
});

test('loads a configured project template with cancel and undo, then previews and saves top finger notches', async ({
  page
}) => {
  test.setTimeout(60000);
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await page.getByText('Project templates', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Project template', exact: true }).selectOption('six');
  const canvas = page.getByRole('group', { name: '2D region layout', exact: true });
  page.once('dialog', (dialog) => dialog.dismiss());
  await choose('Load template');
  await expect(canvas.getByRole('button')).toHaveCount(1);
  page.once('dialog', (dialog) => dialog.accept());
  await choose('Load template');
  await expect(canvas.getByRole('button')).toHaveCount(6);
  await choose('Undo');
  await expect(canvas.getByRole('button')).toHaveCount(1);
  await choose('Redo');
  await expect(canvas.getByRole('button')).toHaveCount(6);
  await page.getByText('Drawer fronts', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Default drawer front', exact: true }).selectOption('top-notch');
  await choose('Preview 3D');
  const preview = page.getByRole('region', { name: 'Basic Kallax 3D preview' });
  await expect(preview.getByRole('status', { name: '3D project totals' })).toHaveText('6 shells · 6 drawers', {
    timeout: 30000
  });
  await choose('Front');
  await page.screenshot({ path: '/tmp/insertforge-top-notch-template.png' });
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.version))
    .toBe(9);
  await page.reload();
  await exposeProjectControls(page);
  await page.getByText('Drawer fronts', { exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Default drawer front', exact: true })).toHaveValue('top-notch');
  await expect(canvas.getByRole('button')).toHaveCount(6);
});

test('selects shells and default drawers directly in 3D and edits without replacing the canvas', async ({ page }) => {
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner);
  await choose('Preview 3D');
  const preview = page.getByRole('region', { name: 'Basic Kallax 3D preview' });
  await expect(preview.getByRole('status', { name: '3D project totals' })).toContainText('1 shells · 1 drawers', {
    timeout: 20000
  });
  const canvas = preview.locator('canvas').first();
  await canvas.evaluate((element) => {
    element.dataset.pickIdentity = 'original';
  });
  await choose('Back');
  await page.waitForTimeout(500);
  await canvas.click();
  await expect(preview.getByRole('button', { name: 'Edit drawers', exact: true })).toBeVisible();
  await choose('Front');
  await page.waitForTimeout(500);
  await canvas.click();
  await expect(preview.getByText('Individual drawer options', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner)).toEqual(
    before
  );
  await preview.getByText('Individual drawer options', { exact: true }).click();
  const front = preview.getByRole('combobox', { name: 'Drawer front', exact: true });
  await front.selectOption('finger-opening');
  await expect(front).toHaveValue('finger-opening');
  await expect(canvas).toHaveAttribute('data-pick-identity', 'original');
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.drawerFronts?.overrides.length
      )
    )
    .toBe(1);
  await choose('Undo');
  await expect(canvas).toHaveAttribute('data-pick-identity', 'original');
  await expect(front).toHaveValue('global');
});

test('picks the correct drawer among neighbouring shells and keeps orbit drags separate from selection', async ({
  page
}) => {
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await choose('Shell 1');
  await choose('Split vertically');
  await choose('Preview 3D');
  const preview = page.getByRole('region', { name: 'Basic Kallax 3D preview' });
  await expect(preview.getByRole('status', { name: '3D project totals' })).toContainText('2 shells · 2 drawers', {
    timeout: 20000
  });
  await choose('Front');
  await page.waitForTimeout(500);
  const canvas = preview.locator('canvas').first();
  const box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width * 0.4, y: box.height * 0.5 } });
  await expect(preview.getByText('Shell 1 / Drawer 1', { exact: true })).toBeVisible();
  await canvas.click({ position: { x: box.width * 0.6, y: box.height * 0.5 } });
  await expect(preview.getByText('Shell 2 / Drawer 1', { exact: true })).toBeVisible();
  await page.screenshot({ path: '/tmp/insertforge-strong-drawer-selection.png' });
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.55, { steps: 8 });
  await page.mouse.up();
  await expect(preview.getByText('Shell 2 / Drawer 1', { exact: true })).toBeVisible();
});

test('confirms discarding nested and undivided interiors when merging, supports cancel and one-step undo', async ({
  page
}) => {
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const root = () =>
    page
      .getByRole('navigation', { name: 'Layout levels' })
      .getByRole('button', { name: 'Kallax', exact: true })
      .click();
  await choose('Shell 1');
  await choose('Split horizontally');
  await choose('Split vertically');
  await choose('Edit drawers');
  await choose('Drawer 1');
  await choose('Split vertically');
  await choose('Edit compartments');
  await choose('Compartment 1');
  await choose('Split vertically');
  await root();
  await choose('Shell 2');
  await choose('Edit drawers');
  await choose('Drawer 1');
  await page.getByText('Individual drawer options', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Drawer front', exact: true }).selectOption('plain');
  await root();
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.interiors?.levels.length
      )
    )
    .toBe(3);
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner);
  await page.getByRole('checkbox', { name: 'Select multiple', exact: true }).check();
  await choose('Shell 1');
  await choose('Shell 2');
  const canvas = page.getByRole('group', { name: '2D region layout', exact: true });
  page.once('dialog', async (dialog) => {
    expect(dialog.message()).toContain('interior layouts');
    await dialog.dismiss();
  });
  await choose('Merge selected');
  await expect(canvas.getByRole('button')).toHaveCount(3);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner)).toEqual(
    before
  );
  page.once('dialog', (dialog) => dialog.accept());
  await choose('Merge selected');
  await expect(canvas.getByRole('button')).toHaveCount(2);
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.interiors.levels.length
      )
    )
    .toBe(0);
  await choose('Undo');
  await expect(canvas.getByRole('button')).toHaveCount(3);
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner))
    .toEqual(before);
  await choose('Redo');
  await expect(canvas.getByRole('button')).toHaveCount(2);
});

test('explains rejected drawer fronts beside the project selector and clears the error after a valid choice', async ({
  page
}) => {
  await openDesigner(page);
  const height = page.getByRole('spinbutton', { name: 'Opening height', exact: true });
  await height.fill('30');
  await height.press('Tab');
  await page.getByText('Drawer fronts', { exact: true }).click();
  const select = page.getByRole('combobox', { name: 'Default drawer front', exact: true });
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner);
  await select.selectOption('finger-opening');
  await expect(select).toHaveValue('plain');
  await expect(select).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#globalFrontError')).toBeVisible();
  await expect(page.locator('#globalFrontError')).toContainText('at least 58 × 26 mm');
  await expect(page.locator('#globalFrontError')).toContainText('Available');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner)).toEqual(
    before
  );
  await select.selectOption('plain');
  await expect(page.locator('#globalFrontError')).toHaveCount(0);
  await height.fill('335');
  await height.press('Tab');
  await select.selectOption('finger-opening');
  await expect(select).toHaveValue('finger-opening');
  await expect(select).toHaveAttribute('aria-invalid', 'false');
});

test('applies finger openings to compatible drawers with one undoable plain exception', async ({ page }) => {
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await choose('Shell 1');
  await choose('Split vertically');
  const width = page.getByRole('spinbutton', { name: 'Useful width', exact: true });
  await width.fill('42.8');
  await width.press('Tab');
  await page.getByText('Drawer fronts', { exact: true }).click();
  const select = page.getByRole('combobox', { name: 'Default drawer front', exact: true });
  await select.selectOption('finger-opening');
  await expect(page.locator('#globalFrontError')).toBeVisible();
  await choose('Apply Finger opening to compatible drawers');
  await expect(select).toHaveValue('finger-opening');
  await expect(page.locator('#globalFrontError')).toHaveCount(0);
  await expect(page.getByText(/Plain front kept for: Shell 1 · Drawer 1/)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.drawerFronts?.defaultMode
      )
    )
    .toBe('finger-opening');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner);
  expect(saved.drawerFronts.overrides).toHaveLength(1);
  expect(saved.drawerFronts.overrides[0].mode).toBe('plain');
  await choose('Undo');
  await expect(select).toHaveValue('plain');
  await choose('Redo');
  await expect(select).toHaveValue('finger-opening');
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.drawerFronts?.defaultMode
      )
    )
    .toBe('finger-opening');
  await page.reload();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner)).toEqual(
    saved
  );
});

test('configures integrated drawer fronts globally and individually, preserves content and supports undo', async ({
  page
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openDesigner(page);
  for (const [label, value] of [
    ['Opening width', '120'],
    ['Opening height', '90'],
    ['Common depth · mm', '110']
  ]) {
    const input = page.getByRole('spinbutton', { name: label, exact: true });
    await input.fill(value);
    await input.press('Tab');
  }
  await page.getByText('Drawer fronts', { exact: true }).click();
  const global = page.getByRole('combobox', { name: 'Default drawer front', exact: true });
  await expect(global).toHaveValue('plain');
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.version)
  ).toBe(1);
  await global.selectOption('integrated-pull');
  await expect(global).toHaveValue('integrated-pull');
  await page.getByRole('button', { name: 'Preview 3D', exact: true }).click();
  const preview = page.getByRole('region', { name: 'Basic Kallax 3D preview' });
  await expect(preview.getByRole('status', { name: '3D project totals' })).toHaveText('1 shells · 1 drawers', {
    timeout: 20000
  });
  await page.screenshot({ path: '/tmp/insertforge-custom-integrated-pull.png' });
  await page.getByRole('button', { name: '2D layout', exact: true }).click();
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Edit drawers', exact: true }).click();
  await page.getByRole('button', { name: 'Drawer 1', exact: true }).click();
  await page.getByText('Individual drawer options', { exact: true }).click();
  const selected = page.getByRole('combobox', { name: 'Drawer front', exact: true });
  await expect(selected).toHaveValue('global');
  await selected.selectOption('finger-opening');
  await expect(selected).toHaveValue('finger-opening');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(selected).toHaveValue('global');
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(selected).toHaveValue('finger-opening');
  await page.getByRole('button', { name: 'Preview 3D', exact: true }).click();
  await expect(preview.getByRole('status', { name: '3D project totals' })).toHaveText('1 shells · 1 drawers', {
    timeout: 20000
  });
  await preview.getByRole('button', { name: 'Front', exact: true }).click();
  await page.screenshot({ path: '/tmp/insertforge-custom-finger-opening.png' });
  await page.getByRole('button', { name: '2D layout', exact: true }).click();
  await page.reload();
  await exposeProjectControls(page);
  await page.getByText('Drawer fronts', { exact: true }).click();
  await expect(global).toHaveValue('integrated-pull');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner);
  expect(saved.version).toBe(6);
  expect(saved.drawerFronts.overrides[0].mode).toBe('finger-opening');
  const width = page.getByRole('spinbutton', { name: 'Opening width', exact: true });
  await width.fill('50');
  await width.press('Tab');
  await expect(page.getByRole('region', { name: 'Kallax Custom Designer workspace' }).getByRole('alert')).toContainText(
    'at least 58'
  );
  await expect(width).toHaveValue('120');
  expect(errors).toEqual([]);
});

test('downloads manufacturing STL, one plate and the complete 3MF project from the worker', async ({ page }) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openDesigner(page);
  const name = page.getByRole('textbox', { name: 'Project name', exact: true });
  await name.fill('Dados Kallax');
  await name.press('Tab');
  const savedDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save project · JSON', exact: true }).click();
  const json = await savedDownload;
  expect(json.suggestedFilename()).toBe('dados-kallax.json');
  await json.saveAs('/tmp/insertforge-named-project.json');
  expect(JSON.parse(await readFile('/tmp/insertforge-named-project.json', 'utf8')).name).toBe('Dados Kallax');
  await page
    .getByLabel('Open Custom Designer project file', { exact: true })
    .setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{invalid') });
  await expect(page.getByRole('region', { name: 'Kallax Custom Designer workspace' }).getByRole('alert')).toBeVisible();
  await expect(name).toHaveValue('Dados Kallax');
  await name.fill('Temporary name');
  await name.press('Tab');
  await page
    .getByLabel('Open Custom Designer project file', { exact: true })
    .setInputFiles('/tmp/insertforge-named-project.json');
  await expect(page.locator('.projectIdentity')).toContainText('Dados Kallax');
  await exposeProjectControls(page);
  await expect(name).toHaveValue('Dados Kallax');
  for (const [label, value] of [
    ['Opening width', '160'],
    ['Opening height', '117']
  ]) {
    const input = page.getByRole('spinbutton', { name: label, exact: true });
    await input.fill(value);
    await input.press('Tab');
  }
  await page.getByRole('button', { name: 'Manufacturing', exact: true }).click();
  const view = page.getByRole('region', { name: 'Kallax manufacturing preview' });
  await expect(view.getByRole('status', { name: 'Manufacturing status' })).toHaveText(
    'Print volume not configured · complete parts',
    { timeout: 20000 }
  );
  await expect(view.getByRole('button', { name: 'Export project · 3MF', exact: true })).toBeDisabled();
  await view.locator('summary').filter({ hasText: 'Export parts' }).click();
  const unconfiguredDownload = page.waitForEvent('download');
  await view
    .getByRole('button', { name: /^Export .* STL$/ })
    .first()
    .click();
  const stl = await unconfiguredDownload;
  expect(stl.suggestedFilename()).toMatch(/shell.*\.stl$/);
  expect(stl.suggestedFilename()).toMatch(/^dados-kallax-/);
  await stl.saveAs('/tmp/insertforge-custom-shell.stl');
  const bytes = await readFile('/tmp/insertforge-custom-shell.stl');
  expect(bytes.byteLength).toBe(84 + bytes.readUInt32LE(80) * 50);
  await expect(view.getByRole('status', { name: 'Export status' })).toHaveCount(0);
  for (const [label, value] of [
    ['Bed width · mm', '256'],
    ['Bed depth · mm', '256'],
    ['Maximum print height · mm', '250']
  ])
    await view.getByRole('spinbutton', { name: label, exact: true }).fill(value);
  await view.getByRole('button', { name: 'Apply setup', exact: true }).click();
  await expect(view.getByRole('status', { name: 'Manufacturing status' })).toHaveText(
    /\d+ plates · \d+ sections · \d+ section keys/,
    { timeout: 30000 }
  );
  await expect(view.getByRole('button', { name: 'Export plate · 3MF', exact: true })).toBeDisabled();
  await view.getByRole('combobox', { name: 'Print plate', exact: true }).selectOption('0');
  const plateDownload = page.waitForEvent('download');
  await view.getByRole('button', { name: 'Export plate · 3MF', exact: true }).click();
  const plate = await plateDownload;
  expect(plate.suggestedFilename()).toBe('dados-kallax-plate-1.3mf');
  await plate.saveAs('/tmp/insertforge-custom-plate.3mf');
  expect((await readFile('/tmp/insertforge-custom-plate.3mf')).subarray(0, 2).toString()).toBe('PK');
  const projectDownload = page.waitForEvent('download');
  await view.getByRole('button', { name: 'Export project · 3MF', exact: true }).click();
  const project = await projectDownload;
  expect(project.suggestedFilename()).toBe('dados-kallax-all-plates.3mf');
  await project.saveAs('/tmp/insertforge-custom-project.3mf');
  const zip = new ZipReader(
    new BlobReader(new Blob([new Uint8Array(await readFile('/tmp/insertforge-custom-project.3mf'))]))
  );
  try {
    const entries = await zip.getEntries();
    const entry = entries.find((e) => e.filename === 'Metadata/project_settings.config');
    if (!entry || entry.directory) throw new Error('Missing project process');
    const process = JSON.parse(await entry.getData!(new TextWriter()));
    expect(process.print_settings_id).toBe('Insertforge Kallax Custom Designer v0.1');
    expect(process.sparse_infill_density).toBe('5%');
    expect(process.wall_loops).toBe('2');
    const snapshot = entries.find((e) => e.filename === 'Metadata/insertforge-project.json');
    if (!snapshot || snapshot.directory) throw new Error('Missing editable project snapshot');
    const saved = JSON.parse(await snapshot.getData!(new TextWriter()));
    expect(saved.name).toBe('Dados Kallax');
    expect(saved.customDesigner.layout.width).toBe(160);
    expect(saved.customDesigner.layout.height).toBe(117);
  } finally {
    await zip.close();
  }
  await expect(view.getByRole('status', { name: 'Export status' })).toHaveCount(0);
  await expect(view.getByRole('alert')).toHaveCount(0);
  await page.screenshot({ path: '/tmp/insertforge-custom-export-ui.png' });
  await page.getByRole('button', { name: '2D layout', exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: 'Opening width', exact: true })).toHaveValue('160');
  expect(errors).toEqual([]);
});

test('automatically aligns walls when merging the reported Shell 2 and 4 and undoes both changes', async ({ page }) => {
  await openDesigner(page);
  await page.evaluate(() => {
    const project = JSON.parse(localStorage.getItem('counter-tray-project')!);
    const data = project.customDesigner,
      template = data.layout.regions[0];
    data.layout.regions = [
      { id: '1', rect: { x: 0, y: 0, width: 242, height: 78.2 } },
      { id: '2', rect: { x: 242, y: 0, width: 93, height: 78.2 } },
      { id: '3', rect: { x: 0, y: 78.2, width: 242.4, height: 86.5 } },
      { id: '4', rect: { x: 242.4, y: 78.2, width: 92.6, height: 173 } },
      { id: '5', rect: { x: 0, y: 164.7, width: 242.4, height: 86.5 } },
      { id: '6', rect: { x: 0, y: 251.2, width: 335, height: 83.8 } }
    ].map((r) => ({ ...template, ...r }));
    localStorage.setItem('counter-tray-project', JSON.stringify(project));
  });
  await page.reload();
  await exposeProjectControls(page);
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner);
  await page.getByRole('checkbox', { name: 'Select multiple', exact: true }).check();
  await page.getByRole('button', { name: 'Shell 2', exact: true }).click();
  await page.getByRole('button', { name: 'Shell 4', exact: true }).click();
  await page.getByRole('button', { name: 'Merge selected', exact: true }).click();
  const workspace = page.getByRole('region', { name: 'Kallax Custom Designer workspace' });
  const canvas = page.getByRole('group', { name: '2D region layout', exact: true });
  await expect(page.getByRole('button', { name: 'Align and merge', exact: true })).toHaveCount(0);
  await expect(canvas.getByRole('button')).toHaveCount(5);
  await expect(workspace.getByRole('alert')).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.layout.regions.length
      )
    )
    .toBe(5);
  await page.screenshot({ path: '/tmp/insertforge-align-merge-shells.png' });
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(canvas.getByRole('button')).toHaveCount(6);
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner))
    .toEqual(before);
});

test('extends both lower neighbours into the removed top strip from the reported layout', async ({ page }) => {
  await openDesigner(page);
  await page.evaluate(() => {
    const project = JSON.parse(localStorage.getItem('counter-tray-project')!);
    const data = project.customDesigner;
    const template = data.layout.regions[0];
    data.version = 5;
    data.overrides = { shells: [], drawers: [] };
    data.interiors = {
      options: { shelfThickness: 3.6, drawerWall: 2, drawerFloor: 2, clearance: 0.5, dividerThickness: 2 },
      levels: []
    };
    data.emptyShellIds = ['left-upper', 'right', 'left-lower', 'bottom'];
    data.layout.regions = [
      { ...template, id: 'top', rect: { x: 0, y: 0, width: 335, height: 43 } },
      { ...template, id: 'left-upper', rect: { x: 0, y: 43, width: 238.3, height: 121.2 } },
      { ...template, id: 'right', rect: { x: 238.3, y: 43, width: 96.7, height: 225.4 } },
      { ...template, id: 'left-lower', rect: { x: 0, y: 164.2, width: 238.3, height: 104.2 } },
      { ...template, id: 'bottom', rect: { x: 0, y: 268.4, width: 335, height: 66.6 } }
    ];
    localStorage.setItem('counter-tray-project', JSON.stringify(project));
  });
  await page.reload();
  await exposeProjectControls(page);
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Delete shell', exact: true }).click();
  const canvas = page.getByRole('group', { name: '2D region layout', exact: true });
  await expect(canvas.getByRole('button')).toHaveCount(4);
  await expect(canvas.getByRole('button', { name: 'Select Shell 1 in layout', exact: true })).toBeVisible();
  await expect(canvas.getByRole('button', { name: 'Select Shell 2 in layout', exact: true })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.layout.regions.length
      )
    )
    .toBe(4);
  const data = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner);
  expect(data.layout.regions.find((r: { id: string }) => r.id === 'left-upper').rect).toEqual({
    x: 0,
    y: 0,
    width: 238.3,
    height: 164.2
  });
  expect(data.layout.regions.find((r: { id: string }) => r.id === 'right').rect.y).toBe(0);
  expect(data.emptyShellIds).toEqual(['left-lower', 'bottom']);
  await page.screenshot({ path: '/tmp/insertforge-delete-top-shell.png' });
  await page.getByRole('button', { name: 'Preview 3D', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'Basic Kallax 3D preview' }).getByRole('status', { name: '3D project totals' })
  ).toHaveText('2 shells · 2 drawers', { timeout: 20000 });
});

test('deletes a shell and expands neighbours, undoes and persists the new layout', async ({ page }) => {
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await choose('Shell 1');
  await choose('Split vertically');
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.layout.regions.length
      )
    )
    .toBe(2);
  const before = await page.evaluate(
    () => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.layout
  );
  await choose('Delete shell');
  const canvas = page.getByRole('group', { name: '2D region layout', exact: true });
  await expect(canvas.getByRole('button')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Delete shell', exact: true })).toBeDisabled();
  await choose('Preview 3D');
  const preview = page.getByRole('region', { name: 'Basic Kallax 3D preview' });
  await expect(preview.getByRole('status', { name: '3D project totals' })).toHaveText('1 shells · 1 drawers', {
    timeout: 20000
  });
  await expect(preview.getByRole('combobox', { name: 'Shell view' }).locator('option')).toHaveCount(2);
  await choose('2D layout');
  await choose('Undo');
  await expect(canvas.getByRole('button')).toHaveCount(2);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.emptyShellIds)
  ).toBeUndefined();
  await choose('Redo');
  await expect(canvas.getByRole('button')).toHaveCount(1);
  await page.reload();
  await exposeProjectControls(page);
  await expect(canvas.getByRole('button')).toHaveCount(1);
  const after = await page.evaluate(
    () => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.layout
  );
  expect(after.regions).toHaveLength(1);
  expect(after.regions[0].rect).toEqual({ x: 0, y: 0, width: before.width, height: before.height });
  await choose('Shell 1');
  await choose('Split horizontally');
  await choose('Preview 3D');
  await expect(preview.getByRole('status', { name: '3D project totals' })).toHaveText('2 shells · 2 drawers', {
    timeout: 20000
  });
});

test('prepares optional manufacturing plates and persists printer limits without resizing the design', async ({
  page
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openDesigner(page);
  await page.getByRole('button', { name: 'Manufacturing', exact: true }).click();
  const view = page.getByRole('region', { name: 'Kallax manufacturing preview' });
  const status = view.getByRole('status', { name: 'Manufacturing status' });
  await expect(status).toHaveText('Print volume not configured · complete parts', { timeout: 20000 });
  const width = view.getByRole('spinbutton', { name: 'Bed width · mm', exact: true });
  await expect(width).toHaveValue('');
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.version)
  ).toBe(1);
  await width.fill('256');
  await view.getByRole('spinbutton', { name: 'Bed depth · mm', exact: true }).fill('256');
  await view.getByRole('spinbutton', { name: 'Maximum print height · mm', exact: true }).fill('250');
  await view.getByRole('button', { name: 'Apply setup', exact: true }).click();
  await expect(status).toHaveText(/\d+ plates · \d+ sections · \d+ section keys/, { timeout: 30000 });
  await expect(view.getByRole('list', { name: 'Manufacturing warnings' })).not.toContainText('Some pieces do not fit');
  await expect(view.locator('.plateOverview')).toBeVisible();
  await expect(view.getByRole('combobox', { name: 'Print plate', exact: true })).toHaveValue('-1');
  await expect(view.getByRole('status', { name: 'Visible print plates' })).toHaveText(/Showing all \d+ plates/);
  await view.getByRole('button', { name: 'Next plate', exact: true }).click();
  await expect(view.getByRole('status', { name: 'Visible print plates' })).toHaveText(/Showing plate 1 of \d+/);
  await view.getByRole('button', { name: 'Next plate', exact: true }).click();
  await expect(view.getByRole('combobox', { name: 'Print plate', exact: true })).toHaveValue('1');
  await view.getByRole('button', { name: 'Previous plate', exact: true }).click();
  await expect(view.getByRole('combobox', { name: 'Print plate', exact: true })).toHaveValue('0');
  await view.getByRole('combobox', { name: 'Print plate', exact: true }).selectOption('1');
  await page.screenshot({ path: '/tmp/insertforge-kallax-manufacturing-plate.png' });
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.manufacturing)
    )
    .toEqual({ bedWidth: 256, bedDepth: 256, buildHeight: 250, margin: 5 });
  await page.reload();
  await exposeProjectControls(page);
  await page.getByRole('button', { name: 'Manufacturing', exact: true }).click();
  await expect(status).toHaveText(/\d+ plates/, { timeout: 30000 });
  await expect(width).toHaveValue('256');
  await expect(view.getByRole('combobox', { name: 'Print plate', exact: true })).toHaveValue('-1');
  const margin = view.getByRole('spinbutton', { name: 'Bed margin · mm', exact: true });
  await margin.fill('200');
  const canvas = await view.locator('.plateOverview').elementHandle();
  await view.getByRole('button', { name: 'Apply setup', exact: true }).click();
  await expect(view.getByRole('alert')).toBeVisible();
  expect(await canvas!.evaluate((node) => node.isConnected)).toBe(true);
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.manufacturing.margin
    )
  ).toBe(5);
  await view.getByRole('button', { name: 'Remove limits', exact: true }).click();
  await expect(status).toHaveText('Print volume not configured · complete parts', { timeout: 20000 });
  await page.getByRole('button', { name: '2D layout', exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: 'Opening width', exact: true })).toHaveValue('335');
  await expect(page.getByRole('spinbutton', { name: 'Opening height', exact: true })).toHaveValue('335');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await page.getByRole('button', { name: 'Manufacturing', exact: true }).click();
  await expect(status).toHaveText(/\d+ plates/, { timeout: 30000 });
  await expect(width).toHaveValue('256');
  expect(errors).toEqual([]);
});

test('warns for small shell contacts and an impossible drawer without resizing or thinning them', async ({ page }) => {
  await openDesigner(page);
  const height = page.getByRole('spinbutton', { name: 'Opening height', exact: true });
  const setHeight = async (value: string) => {
    await height.fill(value);
    await height.press('Tab');
  };
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await setHeight('30');
  await choose('Shell 1');
  await choose('Split vertically');
  await choose('Preview 3D');
  const preview = page.getByRole('region', { name: 'Basic Kallax 3D preview' });
  await expect(preview.getByRole('status', { name: '3D project totals' })).toHaveText('2 shells · 2 drawers', {
    timeout: 20000
  });
  await expect(preview.getByText('Dovetail positions · 0 applied', { exact: true })).toBeVisible();
  const warnings = preview.getByRole('list', { name: 'Dovetail placement limitations' });
  await expect(warnings).toContainText('shared edge too short');
  await warnings.getByRole('button', { name: 'Technical details for warning 1', exact: true }).click();
  await expect(warnings).toContainText('Contact 30.00 mm');
  await expect(warnings).toContainText('2 separate shell groups');
  await page.screenshot({ path: '/tmp/insertforge-kallax-small-shell-warning.png' });
  await choose('2D layout');
  await expect(height).toHaveValue('30');
  await expect(page.getByRole('spinbutton', { name: 'Wall thickness · mm', exact: true })).toHaveValue('3.6');
  await setHeight('60');
  await choose('Preview 3D');
  await expect(preview.getByText('Dovetail positions · 1 applied', { exact: true })).toBeVisible();
  await expect(warnings).toHaveCount(0);
  await choose('2D layout');
  await setHeight('10');
  const before = await page.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'));
    return localStorage.getItem('counter-tray-project');
  });
  await choose('Preview 3D');
  await expect(preview.getByRole('alert')).toContainText('Shell 1: the default drawer cannot fit');
  await expect(preview.getByRole('status', { name: '3D project totals' })).toHaveText('Preview unavailable');
  await choose('2D layout');
  await expect(height).toHaveValue('10');
  expect(await page.evaluate(() => localStorage.getItem('counter-tray-project'))).toBe(before);
});

test('maps matching dovetail positions for one large shell against two smaller shells', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openDesigner(page);
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  await page.getByRole('button', { name: 'Shell 2', exact: true }).click();
  await page.getByRole('button', { name: 'Split horizontally', exact: true }).click();
  const before = await page.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'));
    return JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner;
  });
  await page.getByRole('button', { name: 'Preview 3D', exact: true }).click();
  const preview = page.getByRole('region', { name: 'Basic Kallax 3D preview' });
  await expect(preview.getByRole('status', { name: '3D project totals' })).toHaveText('3 shells · 3 drawers', {
    timeout: 20000
  });
  await expect(preview.getByRole('checkbox', { name: 'Show rear Keys', exact: true })).toHaveCount(0);
  await preview.getByText('Dovetail positions · 3 applied', { exact: true }).click();
  await expect(preview.getByRole('img', { name: 'Dovetail contact position map' }).locator('circle')).toHaveCount(3);
  await expect(preview.getByRole('list', { name: 'Dovetail contact pairs' }).getByText(/^Shell 1 male/)).toHaveCount(2);
  await page.screenshot({ path: '/tmp/insertforge-kallax-dovetail-positions.png' });
  await expect(preview.getByLabel('Rear insertion order', { exact: true })).toContainText(
    'Shell 2 → Shell 3 → Shell 1'
  );
  await preview.getByText('Dovetail positions · 3 applied', { exact: true }).click();
  await preview.getByRole('combobox', { name: 'Shell view', exact: true }).selectOption({ label: 'Shell 1' });
  await preview.getByRole('checkbox', { name: 'Show drawers', exact: true }).uncheck();
  await page.getByRole('button', { name: 'Right', exact: true }).click();
  await page.screenshot({ path: '/tmp/insertforge-kallax-male-dovetails-3d.png' });
  await preview.getByRole('combobox', { name: 'Shell view', exact: true }).selectOption({ label: 'Shell 2' });
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.screenshot({ path: '/tmp/insertforge-kallax-female-dovetails-3d.png' });
  await preview.getByRole('combobox', { name: 'Shell view', exact: true }).selectOption('');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('button', { name: '2D layout', exact: true }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner)).toEqual(
    before
  );
  expect(errors).toEqual([]);
});

test('previews fixed T-junction compartments as part of the drawer without changing its layout', async ({ page }) => {
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await choose('Shell 1');
  await choose('Edit drawers');
  await choose('Drawer 1');
  await choose('Edit compartments');
  await choose('Compartment 1');
  await choose('Split vertically');
  await choose('Split horizontally');
  const before = await page.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'));
    return JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner;
  });
  await choose('Preview 3D');
  const preview = page.getByRole('region', { name: 'Basic Kallax 3D preview' });
  await expect(preview.getByRole('status', { name: '3D project totals' })).toHaveText(
    '1 shells · 1 drawers · 3 compartments',
    { timeout: 20000 }
  );
  await preview.getByRole('checkbox', { name: 'Show shells', exact: true }).uncheck();
  await preview.getByRole('slider', { name: 'Drawer extraction · %', exact: true }).press('End');
  await expect(preview.getByRole('slider')).toHaveValue('100');
  await choose('Top');
  await page.screenshot({ path: '/tmp/insertforge-kallax-compartments-3d.png' });
  await choose('2D layout');
  await expect(page.getByRole('button', { name: 'Compartment 1', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner)).toEqual(
    before
  );
});

test('shows six default drawers before editing and leaves empty only explicit open spaces', async ({ page }) => {
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await choose('Shell 1');
  await choose('Split horizontally');
  await choose('Shell 2');
  await choose('Split horizontally');
  for (const index of [3, 2, 1]) {
    await choose(`Shell ${index}`);
    await choose('Split vertically');
  }
  await choose('Preview 3D');
  const count = page
    .getByRole('region', { name: 'Basic Kallax 3D preview' })
    .getByRole('status', { name: '3D project totals' });
  await expect(count).toHaveText('6 shells · 6 drawers', { timeout: 20000 });
  await choose('2D layout');
  await choose('Shell 2');
  await choose('Edit drawers');
  await choose('Preview 3D');
  await expect(count).toHaveText('6 shells · 6 drawers');
  await choose('2D layout');
  await choose('Drawer 1');
  await page.getByRole('checkbox', { name: 'Open space · no drawer', exact: true }).check();
  await choose('Preview 3D');
  await expect(count).toHaveText('6 shells · 5 drawers');
  await choose('2D layout');
  await choose('Undo');
  await choose('Preview 3D');
  await expect(count).toHaveText('6 shells · 6 drawers');
});

test('previews basic shells and drawers on demand without changing the saved layout', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openDesigner(page);
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Edit drawers', exact: true }).click();
  await page.getByRole('button', { name: 'Drawer 1', exact: true }).click();
  await page.getByRole('button', { name: 'Split horizontally', exact: true }).click();
  const before = await page.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'));
    return JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner;
  });
  await expect(page.locator('.trayViewer canvas')).toHaveCount(0);
  await page.getByRole('button', { name: 'Preview 3D', exact: true }).click();
  const preview = page.getByRole('region', { name: 'Basic Kallax 3D preview', exact: true });
  await expect(preview.getByRole('status', { name: '3D project totals' })).toHaveText('1 shells · 2 drawers', {
    timeout: 20000
  });
  await expect(preview.locator('canvas').first()).toBeVisible();
  const extraction = preview.getByRole('slider', { name: 'Drawer extraction · %', exact: true });
  for (let i = 0; i < 10; i++) await extraction.press('ArrowRight');
  await expect(extraction).toHaveValue('50');
  await page.screenshot({ path: '/tmp/insertforge-kallax-basic-3d.png' });
  await preview.getByRole('checkbox', { name: 'Show shells', exact: true }).uncheck();
  await preview.getByRole('checkbox', { name: 'Show drawers', exact: true }).uncheck();
  await preview.getByRole('checkbox', { name: 'Show drawers', exact: true }).check();
  await page.getByRole('button', { name: '2D layout', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Drawer 1', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner);
  expect(after).toEqual(before);
  expect(errors).toEqual([]);
});

test('builds the asymmetric reference design with independent drawer and compartment layouts', async ({ page }) => {
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const resize = async (label: string, value: string) => {
    const field = page.getByRole('spinbutton', { name: label, exact: true });
    await field.fill(value);
    await field.press('Tab');
    await expect(field).toHaveValue(value);
  };
  await choose('Shell 1');
  await choose('Split horizontally');
  await choose('Split vertically');
  await resize('Useful width', '200');
  // Left: three unequal drawers; right: two unequal drawers; bottom: two unequal widths.
  for (const [shell, axis, size, count] of [
    [1, 'height', '40', 3],
    [2, 'height', '60', 2],
    [3, 'width', '100', 2]
  ] as const) {
    await choose(`Shell ${shell}`);
    await choose('Edit drawers');
    await choose('Drawer 1');
    await choose(axis === 'width' ? 'Split vertically' : 'Split horizontally');
    await resize(`Useful ${axis}`, size);
    if (count === 3) {
      await choose('Drawer 2');
      await choose('Split horizontally');
      await resize('Useful height', '45');
    }
    await page
      .getByRole('navigation', { name: 'Layout levels' })
      .getByRole('button', { name: 'Kallax', exact: true })
      .click();
  }
  await choose('Shell 1');
  await choose('Edit drawers');
  await choose('Drawer 1');
  await choose('Edit compartments');
  await choose('Compartment 1');
  await choose('Split vertically');
  await choose('Split horizontally');
  await expect(page.getByRole('group', { name: '2D region layout', exact: true }).getByRole('button')).toHaveCount(3);
  await page.getByTitle('Project menu', { exact: true }).click();
  const download = page.waitForEvent('download');
  await choose('Export current JSON');
  const data = JSON.parse(await readFile((await (await download).path())!, 'utf8')).customDesigner;
  expect(data.layout.regions).toHaveLength(3);
  expect(
    data.interiors.levels
      .filter((l: { kind: string }) => l.kind === 'drawers')
      .map((l: { layout: { regions: unknown[] } }) => l.layout.regions.length)
  ).toEqual([3, 2, 2]);
  expect(data.interiors.levels.find((l: { kind: string }) => l.kind === 'compartments').layout.regions).toHaveLength(3);
});

test('flushes completed edits on page exit and preserves them through immediate reload', async ({ page }) => {
  await openDesigner(page);
  const opening = page.getByRole('spinbutton', { name: 'Opening width', exact: true });
  // Commit and leave in the same browser task, before the autosave timeout can run.
  for (const event of ['beforeunload', 'pagehide']) {
    const savedWidth = await opening.evaluate((input, exitEvent) => {
      const field = input as HTMLInputElement;
      field.value = exitEvent === 'beforeunload' ? '350' : '360';
      field.dispatchEvent(new Event('change', { bubbles: true }));
      window.dispatchEvent(new Event(exitEvent));
      return JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.layout.width;
    }, event);
    expect(savedWidth).toBe(event === 'beforeunload' ? 350 : 360);
  }
  await opening.fill('370');
  await opening.press('Tab');
  await page.reload();
  await exposeProjectControls(page);
  await expect(opening).toHaveValue('370');
});

test('preserves editable useful minima across resizing, split, undo and reload', async ({ page }) => {
  await openDesigner(page);
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  const minimum = page.getByRole('spinbutton', { name: 'Minimum useful width', exact: true });
  const width = page.getByRole('spinbutton', { name: 'Useful width', exact: true });
  await minimum.fill('120');
  await minimum.press('Tab');
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  await expect(minimum).toHaveValue('120');
  await page.getByRole('slider', { name: 'Vertical separator 1', exact: true }).press('Home');
  await expect(width).toHaveValue('120');
  await width.fill('100');
  await width.press('Tab');
  await expect(width).toHaveValue('120');
  await minimum.fill('200');
  await minimum.press('Tab');
  await expect(minimum).toHaveValue('120');
  await expect(page.getByRole('complementary', { name: 'Layout properties' }).getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Shell 3', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(width).not.toHaveValue('120');
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(width).toHaveValue('120');
  await expect
    .poll(() =>
      page.evaluate(() => {
        const saved = JSON.parse(localStorage.getItem('counter-tray-project')!);
        return saved.customDesigner.layout.regions.filter(
          (r: { constraints: { minUsefulWidth?: number } }) => r.constraints.minUsefulWidth === 120
        ).length;
      })
    )
    .toBe(2);
  await page.reload();
  await exposeProjectControls(page);
  await page.getByRole('button', { name: 'Shell 2', exact: true }).click();
  await expect(minimum).toHaveValue('120');
  await minimum.fill('140');
  await minimum.press('Tab');
  await page.getByRole('checkbox', { name: 'Select multiple', exact: true }).check();
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Merge selected', exact: true }).click();
  await expect(minimum).toHaveValue('140');
  await page.getByRole('checkbox', { name: 'Select multiple', exact: true }).uncheck();
  await page.getByRole('button', { name: 'Edit drawers', exact: true }).click();
  await page.getByRole('button', { name: 'Drawer 1', exact: true }).click();
  await page.getByRole('button', { name: 'Edit compartments', exact: true }).click();
  await page.getByRole('button', { name: 'Compartment 1', exact: true }).click();
  const depthMinimum = page.getByRole('spinbutton', { name: 'Minimum useful depth', exact: true });
  await depthMinimum.fill('300');
  await depthMinimum.press('Tab');
  const depth = page.getByRole('spinbutton', { name: 'Common depth · mm', exact: true });
  await depth.fill('300');
  await depth.press('Tab');
  await expect(depth).toHaveValue('390');
  await expect(depthMinimum).toHaveValue('300');
  await expect(page.getByRole('complementary', { name: 'Layout properties' }).getByRole('alert')).toContainText(
    'minimum'
  );
});

test('preserves individual shell values through globals, split, undo and JSON reload', async ({ page }) => {
  await openDesigner(page);
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  await page.getByText('Individual shell options', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Customize Shell wall', exact: true }).check();
  const wall = page.getByRole('spinbutton', { name: 'Selected Shell wall', exact: true });
  await wall.fill('4');
  await wall.press('Tab');
  const global = page.getByRole('spinbutton', { name: 'Wall thickness · mm', exact: true });
  await global.fill('5');
  await global.press('Tab');
  await expect(wall).toHaveValue('4');
  await page.getByRole('button', { name: 'Shell 2', exact: true }).click();
  await expect(wall).toHaveValue('5');
  await expect(wall).toBeDisabled();
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Split horizontally', exact: true }).click();
  await expect(wall).toHaveValue('4');
  await page.getByRole('button', { name: 'Shell 3', exact: true }).click();
  await expect(wall).toHaveValue('4');
  await page.getByRole('button', { name: 'Use global · Shell wall', exact: true }).click();
  await expect(wall).toHaveValue('5');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(wall).toHaveValue('4');
  await page.getByTitle('Project menu', { exact: true }).click();
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export current JSON', exact: true }).click();
  const json = JSON.parse(await readFile((await (await waiting).path())!, 'utf8'));
  expect(json.customDesigner.version).toBe(3);
  expect(json.customDesigner.overrides.shells).toHaveLength(2);
  page.once('dialog', (dialog) => dialog.accept());
  await page
    .getByRole('dialog', { name: 'Projects', exact: true })
    .locator('input[type="file"]')
    .setInputFiles({ name: 'overrides.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(json)) });
  await page.reload();
  await exposeProjectControls(page);
  await page.getByRole('button', { name: 'Shell 3', exact: true }).click();
  await page.getByText('Individual shell options', { exact: true }).click();
  await expect(wall).toHaveValue('4');
  await expect(global).toHaveValue('5');
});

test('keeps drawer parameters independent and refuses a reset that breaks nested locks', async ({ page }) => {
  await openDesigner(page);
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Edit drawers', exact: true }).click();
  await page.getByRole('button', { name: 'Drawer 1', exact: true }).click();
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  await page.getByText('Individual drawer options', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Customize Drawer wall', exact: true }).check();
  const wall = page.getByRole('spinbutton', { name: 'Selected Drawer wall', exact: true });
  await wall.fill('3');
  await wall.press('Tab');
  await page.getByText('Global interior options', { exact: true }).click();
  const global = page.getByRole('spinbutton', { name: 'Drawer wall', exact: true });
  await global.fill('4');
  await global.press('Tab');
  await expect(wall).toHaveValue('3');
  await expect(page.getByRole('spinbutton', { name: 'Selected Drawer clearance', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Drawer 2', exact: true }).click();
  await expect(wall).toHaveValue('4');
  await expect(wall).toBeDisabled();
  await page.getByRole('button', { name: 'Drawer 1', exact: true }).click();
  await page.getByRole('button', { name: 'Edit compartments', exact: true }).click();
  await page.getByRole('button', { name: 'Compartment 1', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Lock width', exact: true }).check();
  await page
    .getByRole('navigation', { name: 'Layout levels' })
    .getByRole('button', { name: 'Shell 1', exact: true })
    .click();
  await page.getByRole('button', { name: 'Drawer 1', exact: true }).click();
  await page.getByText('Individual drawer options', { exact: true }).click();
  await page.getByRole('button', { name: 'Use global · Drawer wall', exact: true }).click();
  await expect(wall).toHaveValue('3');
  await expect(page.getByRole('checkbox', { name: 'Customize Drawer wall', exact: true })).toBeChecked();
  await expect(page.getByRole('complementary', { name: 'Layout properties' }).getByRole('alert')).toContainText(
    'locked'
  );
});

test('keeps independent drawer interiors through breadcrumbs, reload and JSON', async ({ page }) => {
  await openDesigner(page);
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Edit drawers', exact: true }).click();
  await page.getByRole('button', { name: 'Drawer 1', exact: true }).click();
  await page.getByRole('button', { name: 'Split horizontally', exact: true }).click();
  await page.getByRole('button', { name: 'Edit compartments', exact: true }).click();
  await page.getByRole('button', { name: 'Compartment 1', exact: true }).click();
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  await dragSeparator(page, 10);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  const innerWidth = page.getByRole('spinbutton', { name: 'Useful width', exact: true });
  await innerWidth.fill('100');
  await innerWidth.press('Tab');
  await expect(innerWidth).toHaveValue('100');
  await expect(page.getByText('Top view · width × depth', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Shell 1 / Drawer 1 · Compartments', exact: true })).toBeVisible();
  await expect(
    page.getByRole('img', { name: 'Location in Kallax: Shell 1 / Drawer 1 · Compartments', exact: true })
  ).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Layout levels' })
    .getByRole('button', { name: 'Shell 1', exact: true })
    .click();
  await page.getByRole('button', { name: 'Drawer 2', exact: true }).click();
  await page.getByRole('button', { name: 'Edit compartments', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Compartment 2', exact: true })).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Layout levels' })
    .getByRole('button', { name: 'Kallax', exact: true })
    .click();
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Layout properties' }).getByRole('alert')).toContainText(
    'interior'
  );
  await page.getByTitle('Project menu', { exact: true }).click();
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export current JSON', exact: true }).click();
  const json = JSON.parse(await readFile((await (await waiting).path())!, 'utf8'));
  expect(json.customDesigner.version).toBe(2);
  // Merely visiting Drawer 2 does not persist an empty compartment layout.
  expect(json.customDesigner.interiors.levels).toHaveLength(2);
  page.once('dialog', (dialog) => dialog.accept());
  await page
    .getByRole('dialog', { name: 'Projects', exact: true })
    .locator('input[type="file"]')
    .setInputFiles({ name: 'nested.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(json)) });
  await page.reload();
  await exposeProjectControls(page);
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Edit drawers', exact: true }).click();
  await page.getByRole('button', { name: 'Drawer 1', exact: true }).click();
  await page.getByRole('button', { name: 'Edit compartments', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Compartment 2', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Compartment 1', exact: true }).click();
  await expect(innerWidth).toHaveValue('100');
});

test('protects nested locks and requires removal before turning a drawer into an open space', async ({ page }) => {
  await openDesigner(page);
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Edit drawers', exact: true }).click();
  await page.getByRole('button', { name: 'Drawer 1', exact: true }).click();
  await page.getByRole('button', { name: 'Edit compartments', exact: true }).click();
  await page.getByRole('button', { name: 'Compartment 1', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Lock width', exact: true }).check();
  const opening = page.getByRole('spinbutton', { name: 'Opening width', exact: true });
  await opening.fill('400');
  await opening.press('Tab');
  await expect(opening).toHaveValue('335');
  await expect(page.getByRole('complementary', { name: 'Layout properties' }).getByRole('alert')).toContainText(
    'locked'
  );
  await page
    .getByRole('navigation', { name: 'Layout levels' })
    .getByRole('button', { name: 'Shell 1', exact: true })
    .click();
  await page.getByRole('button', { name: 'Drawer 1', exact: true }).click();
  const open = page.getByRole('checkbox', { name: 'Open space · no drawer', exact: true });
  await open.click();
  await expect(open).not.toBeChecked();
  await page.getByRole('button', { name: 'Reset compartments', exact: true }).click();
  await open.check();
  await expect(page.getByRole('button', { name: 'Edit compartments', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Split horizontally', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Open space 2', exact: true })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Select multiple', exact: true }).check();
  await page.getByRole('button', { name: 'Open space 2', exact: true }).click();
  await page.getByRole('button', { name: 'Merge selected', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Open space 2', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Select multiple', exact: true }).uncheck();
  await page.getByRole('button', { name: 'Drawer 1', exact: true }).click();
  await expect(open).not.toBeChecked();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await page.getByRole('button', { name: 'Edit compartments', exact: true }).click();
  await page.getByRole('button', { name: 'Compartment 1', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Lock width', exact: true })).toBeChecked();
});

async function openDesigner(page: import('@playwright/test').Page) {
  await page.goto('/');
  const menu = page.getByRole('dialog', { name: 'Projects', exact: true });
  await expect(menu).toBeVisible();
  await menu.getByRole('button', { name: 'Open Kallax Custom Designer', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kallax Custom Designer', exact: true })).toBeVisible();
  await exposeProjectControls(page);
}

async function exposeProjectControls(page: import('@playwright/test').Page) {
  const summary = (name: string) => page.locator('summary').getByText(name, { exact: true });
  if (!(await summary('Project files').isVisible())) await summary('Project').click();
  if (!(await page.getByRole('textbox', { name: 'Project name', exact: true }).isVisible()))
    await summary('Project files').click();
  if (!(await summary('Opening dimensions').isVisible())) await summary('Options').click();
  if (!(await page.getByRole('spinbutton', { name: 'Opening width', exact: true }).isVisible()))
    await summary('Opening dimensions').click();
  if (!(await page.getByRole('spinbutton', { name: 'Wall thickness · mm', exact: true }).isVisible()))
    await summary('Global shell options').click();
}

test('shares the Modular inspector groups and opening interiors does not save or add undo steps', async ({ page }) => {
  await openDesigner(page);
  await page.locator('summary').getByText('Project', { exact: true }).click();
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('counter-tray-project'))).not.toBeNull();
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner);
  await choose('Shell 1');
  await expect(
    page.getByRole('complementary', { name: 'Layout properties' }).locator('.shelfModuleHeading')
  ).toHaveText('Selected Shell 1');
  await page.screenshot({ path: '/tmp/insertforge-custom-ui-selection.png' });
  await choose('Edit drawers');
  await choose('Drawer 1');
  await choose('Edit compartments');
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Shell 1 / Drawer 1 · Compartments', exact: true })).toBeVisible();
  await choose('Preview 3D');
  await expect(
    page.getByRole('region', { name: 'Basic Kallax 3D preview' }).getByRole('status', { name: '3D project totals' })
  ).toHaveText('1 shells · 1 drawers', { timeout: 20000 });
  await choose('2D layout');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner)).toEqual(
    before
  );
  await choose('Compartment 1');
  await page.screenshot({ path: '/tmp/insertforge-custom-ui-compartments.png' });
  await choose('Split vertically');
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeEnabled();
  await choose('Undo');
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
  await choose('Redo');
  await expect(page.getByRole('group', { name: '2D region layout', exact: true }).getByRole('button')).toHaveCount(2);
});

test('marks equal halves and uses the optional magnet to restore a single separator to its center', async ({
  page
}) => {
  await page.setViewportSize({ width: 1500, height: 1100 });
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await choose('Shell 1');
  await choose('Split vertically');
  const status = page.getByRole('status', { name: 'Alignment status', exact: true });
  await expect(status).toContainText('50% X · Centered');
  const width = page.getByRole('spinbutton', { name: 'Useful width', exact: true });
  await width.fill('180.3');
  await width.press('Tab');
  const centerCaption = page.locator('.alignmentCaption').filter({ hasText: '50%' });
  await expect(centerCaption).toHaveCount(0);
  const separator = page.getByRole('slider', { name: 'Vertical separator 1', exact: true });
  await separator.focus();
  await expect(centerCaption).toHaveText('50% target · 20.00 mm away');
  await expect(page.locator('.centerDistanceLine')).toHaveCount(1);
  expect(
    await page.locator('.centerDistanceLine').evaluate((line) => (line as SVGLineElement).getTotalLength())
  ).toBeCloseTo(20);
  await width.focus();
  await expect(centerCaption).toHaveCount(0);
  await width.fill('162.3');
  await width.press('Tab');
  await expect(status).toContainText('2.00 mm from center');
  await page.screenshot({ path: '/tmp/insertforge-center-offset.png' });
  await page.getByRole('checkbox', { name: 'Alignment magnet · 3 mm', exact: true }).check();
  await dragSeparator(page, -1.7);
  await expect(status).toContainText('50% X · Centered');
  await expect(width).toHaveValue('160.3');
  await page.screenshot({ path: '/tmp/insertforge-center-restored.png' });
  await choose('Undo');
  await expect(status).toContainText('2.00 mm from center');
  await page.getByRole('checkbox', { name: 'Alignment magnet · 3 mm', exact: true }).uncheck();
  const slider = page.getByRole('slider', { name: 'Vertical separator 1', exact: true });
  await slider.press('ArrowLeft');
  await expect(status).toContainText('1.00 mm from center');
  await slider.press('ArrowLeft');
  await expect(status).toContainText('50% X · Centered');
});

test('keeps the diagram and toolbar size stable when shell-specific options appear or disappear', async ({ page }) => {
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await choose('Shell 1');
  await choose('Split horizontally');
  await choose('Split vertically');
  await choose('Shell 3');
  await choose('Split vertically');
  await choose('Shell 4');
  await choose('Split horizontally');
  await choose('Shell 4');
  const options = page.getByRole('region', { name: 'Layout actions', exact: true });
  const fill = options.getByRole('combobox', { name: 'Fill space from', exact: true });
  await expect(fill).toBeVisible();
  const domain = page.getByRole('group', { name: '2D region layout', exact: true }).locator('.domain');
  const baseline = (await domain.boundingBox())!;
  const barHeight = (await options.boundingBox())!.height;
  const verifySize = async () => {
    const box = (await domain.boundingBox())!;
    expect(box.x).toBeCloseTo(baseline.x, 1);
    expect(box.y).toBeCloseTo(baseline.y, 1);
    expect(box.width).toBeCloseTo(baseline.width, 1);
    expect(box.height).toBeCloseTo(baseline.height, 1);
    expect((await options.boundingBox())!.height).toBeCloseTo(barHeight, 1);
    expect(
      await domain.evaluate((node) => {
        const pane = node.closest('.canvas')!;
        return pane.scrollHeight <= pane.clientHeight + 1;
      })
    ).toBe(true);
  };
  await choose('Shell 5');
  await expect(fill).toHaveCount(0);
  await verifySize();
  await page.screenshot({ path: '/tmp/insertforge-fixed-options-hidden.png' });
  await choose('Shell 4');
  await expect(fill).toBeVisible();
  await verifySize();
  await page.screenshot({ path: '/tmp/insertforge-fixed-options-visible.png' });
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.layout.regions.length
      )
    )
    .toBe(5);
  const project = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!));
  project.customDesigner.version = 5;
  project.customDesigner.overrides ??= { shells: [], drawers: [] };
  project.customDesigner.interiors ??= {
    options: { shelfThickness: 3.6, drawerWall: 2, drawerFloor: 2, clearance: 0.5, dividerThickness: 2 },
    levels: []
  };
  const ordered = [...(project.customDesigner.layout.regions as { id: string; rect: { x: number; y: number } }[])].sort(
    (a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x
  );
  project.customDesigner.emptyShellIds = [ordered[4].id];
  await page.getByLabel('Open Custom Designer project file', { exact: true }).setInputFiles({
    name: 'legacy-empty-shell.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(project))
  });
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.version))
    .toBe(5);
  await choose('Empty space 5');
  await expect(options.getByRole('button', { name: 'Restore shell', exact: true })).toBeVisible();
  await verifySize();
  await options.getByRole('button', { name: 'Restore shell', exact: true }).click();
  await expect(options.getByRole('button', { name: 'Restore shell', exact: true })).toHaveCount(0);
  await verifySize();
});

test('marks continuing separators and optionally snaps within 3 mm without changing editor preferences into project data', async ({
  page
}) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1500, height: 1100 });
  await openDesigner(page);
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const status = page.getByRole('status', { name: 'Alignment status', exact: true });
  const magnet = page.getByRole('checkbox', { name: 'Alignment magnet · 3 mm', exact: true });
  await expect(magnet).not.toBeChecked();
  await choose('Shell 1');
  await choose('Split vertically');
  await page.getByRole('button', { name: 'Delete shell', exact: true }).hover();
  await choose('Split horizontally');
  await choose('Shell 2');
  await choose('Split horizontally');
  await expect(status).toContainText('X · Aligned');
  await choose('Shell 1');
  const width = page.getByRole('spinbutton', { name: 'Useful width', exact: true });
  await width.fill('162.3');
  await width.press('Tab');
  await expect(status).toContainText('2.00 mm offset');
  await page.screenshot({ path: '/tmp/insertforge-alignment-offset.png' });
  const difference = () =>
    page.evaluate(() => {
      const layout = JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.layout;
      const right = layout.regions
        .filter((r: { rect: { x: number } }) => r.rect.x > 0)
        .sort((a: { rect: { y: number } }, b: { rect: { y: number } }) => a.rect.y - b.rect.y);
      return right.length === 2 ? right[0].rect.x - right[1].rect.x : NaN;
    });
  await expect.poll(difference).toBeCloseTo(2, 5);
  const before = await page.evaluate(() => localStorage.getItem('counter-tray-project'));
  await magnet.check();
  expect(await page.evaluate(() => localStorage.getItem('counter-tray-project'))).toBe(before);
  const upper = page.getByRole('slider', { name: 'Vertical separator 2', exact: true });
  const box = (await upper.boundingBox())!;
  const scale = await page
    .getByRole('group', { name: '2D region layout', exact: true })
    .evaluate((node) => (node as SVGSVGElement).getScreenCTM()!.a);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.4);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 1.7 * scale, box.y + box.height * 0.4, { steps: 10 });
  await page.mouse.up();
  await expect(status).toContainText('X · Aligned');
  await expect.poll(difference).toBeCloseTo(0, 5);
  await page.screenshot({ path: '/tmp/insertforge-alignment-snapped.png' });
  await choose('Undo');
  await expect(status).toContainText('2.00 mm offset');
  await choose('Redo');
  await expect(status).toContainText('X · Aligned');
  await page.reload();
  await expect(magnet).toBeChecked();
  await magnet.uncheck();
  await choose('Shell 1');
  await width.fill('160.8');
  await width.press('Tab');
  await expect(status).toContainText('0.50 mm offset');
  await expect.poll(difference).toBeCloseTo(0.5, 5);
  await page.reload();
  await expect(magnet).not.toBeChecked();
  await expect(status).toContainText('0.50 mm offset');
});

test('shares Modular inspector shortcuts and resizable panes across design and preview', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openDesigner(page);
  const inspector = page.getByRole('complementary', { name: 'Layout properties', exact: true });
  const canvas = page.getByRole('group', { name: '2D region layout', exact: true });
  const navigationBounds = (await page.getByRole('navigation', { name: 'Designer view', exact: true }).boundingBox())!;
  const inspectorBounds = (await inspector.boundingBox())!;
  expect(inspectorBounds.y).toBeLessThanOrEqual(navigationBounds.y);
  expect(navigationBounds.y - inspectorBounds.y).toBeLessThan(20);
  await expect(page.getByRole('navigation', { name: 'Layout levels', exact: true })).toHaveCount(0);
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner);
  const actions = page.getByRole('region', { name: 'Layout actions', exact: true });
  await expect(actions.getByRole('button', { name: 'Split vertically', exact: true })).toBeVisible();
  await expect(actions.getByRole('button', { name: 'Delete shell', exact: true })).toBeDisabled();
  await expect(inspector.getByRole('button', { name: 'Split vertically', exact: true })).toHaveCount(0);
  await expect(inspector.getByRole('button', { name: 'Delete shell', exact: true })).toHaveCount(0);
  const drawingBounds = (await canvas.boundingBox())!;
  expect((await actions.boundingBox())!.y).toBeGreaterThanOrEqual(drawingBounds.y + drawingBounds.height - 1);
  await expect(inspector.locator(':scope > details > summary')).toHaveText([
    'Print setup Entire project',
    'Project',
    'Selected Shell layout · 0 selected'
  ]);
  await inspector.getByRole('button', { name: 'Print', exact: true }).click();
  await expect(inspector.getByRole('spinbutton', { name: 'Bed width · mm', exact: true })).toBeVisible();
  await inspector.getByRole('button', { name: 'Project', exact: true }).click();
  await expect(inspector.getByRole('textbox', { name: 'Project name', exact: true })).toBeVisible();
  const handle = page.getByRole('separator').first();
  const box = (await handle.boundingBox())!;
  const original = (await canvas.boundingBox())!.width;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x - 100, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
  expect((await canvas.boundingBox())!.width).toBeLessThan(original - 50);
  const element = await canvas.elementHandle();
  await page.getByRole('button', { name: /Switch to .* theme/ }).click();
  await page.getByRole('combobox', { name: 'Interface density', exact: true }).selectOption('compact');
  expect(await element!.evaluate((node) => node.isConnected)).toBe(true);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner)).toEqual(
    before
  );
  await page.screenshot({ path: '/tmp/insertforge-custom-modular-layout.png' });
  await page.getByRole('button', { name: 'Preview 3D', exact: true }).click();
  const preview = page.getByRole('region', { name: 'Basic Kallax 3D preview' });
  await expect(preview.getByRole('status', { name: '3D project totals' })).toHaveText('1 shells · 1 drawers', {
    timeout: 20000
  });
  const properties = page.getByRole('complementary', { name: 'Preview properties', exact: true });
  await properties.getByRole('button', { name: 'Print', exact: true }).click();
  await expect(properties.getByRole('spinbutton', { name: 'Bed width · mm', exact: true })).toBeVisible();
  const previewCanvas = await preview.locator('canvas').first().elementHandle();
  await page.getByRole('button', { name: /Switch to .* theme/ }).click();
  expect(await previewCanvas!.evaluate((node) => node.isConnected)).toBe(true);
  await page.screenshot({ path: '/tmp/insertforge-custom-modular-preview.png' });
  expect(errors).toEqual([]);
});

test('shows numbered plate overview and filters and inspects manufactured parts', async ({ page }) => {
  test.setTimeout(60000);
  await openDesigner(page);
  await page.getByRole('button', { name: 'Manufacturing', exact: true }).click();
  const view = page.getByRole('region', { name: 'Kallax manufacturing preview' });
  for (const label of ['Bed width · mm', 'Bed depth · mm', 'Maximum print height · mm'])
    await view.getByRole('spinbutton', { name: label, exact: true }).fill('256');
  await view.getByRole('button', { name: 'Apply setup', exact: true }).click();
  await expect(view.locator('.plateOverview')).toBeVisible({ timeout: 30000 });
  await expect(view.locator('.plateCard').first()).toContainText('Plate 1');
  await view.locator('summary').filter({ hasText: 'Export parts' }).click();
  await view.getByRole('combobox', { name: 'Part type', exact: true }).selectOption('drawer');
  await expect(view.getByRole('button', { name: /^Export .*section key .*STL$/ })).toHaveCount(0);
  await view
    .getByRole('button', { name: /^Inspect on plate/ })
    .first()
    .click();
  await expect(view.locator('.plateOverview')).toHaveCount(0);
  await expect(view.getByRole('button', { name: 'Export plate · 3MF', exact: true })).toBeEnabled();
  await page.screenshot({ path: '/tmp/insertforge-custom-ui-plate.png' });
  await view.getByRole('combobox', { name: 'Print plate', exact: true }).selectOption('-1');
  await expect(view.locator('.plateOverview')).toBeVisible();
  await page.screenshot({ path: '/tmp/insertforge-custom-ui-overview.png' });
});

test('opens, splits recursively, merges non-siblings, undoes, exports and resumes a shell layout', async ({ page }) => {
  await openDesigner(page);
  const canvas = page.getByRole('group', { name: '2D region layout', exact: true });
  await expect(canvas.getByRole('button')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await canvas.getByRole('button', { name: 'Select Shell 1 in layout', exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  await expect(canvas.getByRole('button')).toHaveCount(2);
  await page.getByRole('button', { name: 'Split horizontally', exact: true }).click();
  await canvas.getByRole('button', { name: 'Select Shell 2 in layout', exact: true }).click();
  await page.getByRole('button', { name: 'Split horizontally', exact: true }).click();
  await expect(canvas.getByRole('button')).toHaveCount(4);
  await page.getByRole('checkbox', { name: 'Select multiple', exact: true }).check();
  // Select exactly the two top regions, created in different branches.
  const topLeft = canvas.getByRole('button', { name: 'Select Shell 1 in layout', exact: true });
  const topRight = canvas.getByRole('button', { name: 'Select Shell 2 in layout', exact: true });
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
  await exposeProjectControls(page);
  await expect(canvas.getByRole('button')).toHaveCount(3);
});

test('preserves useful locks and rejects wall changes without growing shells', async ({ page }) => {
  await openDesigner(page);
  await page.getByRole('button', { name: 'Select Shell 1 in layout', exact: true }).click();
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
  await menu.locator('input[type="file"]').setInputFiles({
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

async function dragSeparator(
  page: import('@playwright/test').Page,
  deltaMm: number,
  release = true,
  verticalFraction = 0.5
) {
  const slider = page.getByRole('slider', { name: 'Vertical separator 1', exact: true });
  const box = (await slider.boundingBox())!;
  const scale = await page
    .getByRole('group', { name: '2D region layout', exact: true })
    .evaluate((element) => (element as SVGSVGElement).getScreenCTM()!.a);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * verticalFraction);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + deltaMm * scale, box.y + box.height * verticalFraction, { steps: 15 });
  if (release) await page.mouse.up();
}

for (const fraction of [0.35, 0.5]) {
  for (const delta of [20, -20]) {
    test(`keeps capture when the middle wall crosses an aligned lower wall (${delta} mm, ${fraction})`, async ({
      page
    }) => {
      await openDesigner(page);
      const project = await page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!));
      project.customDesigner.layout = stackedTJunction;
      await page.getByTitle('Project menu', { exact: true }).click();
      const menu = page.getByRole('dialog', { name: 'Projects', exact: true });
      page.once('dialog', (dialog) => dialog.accept());
      await menu.locator('input[type="file"]').setInputFiles({
        name: 'stacked-t-junction.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(project))
      });
      await expect(menu).toBeHidden();
      await page.getByRole('button', { name: 'Shell 3', exact: true }).click();
      await dragSeparator(page, delta, true, fraction);
      const width = page.getByRole('spinbutton', { name: 'Useful width', exact: true });
      expect(Math.abs(Number(await width.inputValue()) - (160.3 - delta))).toBeLessThan(0.6);
      await page.getByRole('button', { name: 'Undo', exact: true }).click();
      await expect(width).toHaveValue('160.3');
    });
  }
}

test('edits exact useful sizes and records a whole multi-move drag as one action', async ({ page }) => {
  await openDesigner(page);
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  const width = page.getByRole('spinbutton', { name: 'Useful width', exact: true });
  await width.fill('120.25');
  await width.press('Tab');
  await expect(width).toHaveValue('120.25');
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.layout.regions[0].rect.width
      )
    )
    .toBeCloseTo(127.45, 6);
  const before = await page.evaluate(() => localStorage.getItem('counter-tray-project'));
  await dragSeparator(page, 20, false);
  await expect(width).toBeDisabled();
  expect(Math.abs(Number(await width.inputValue()) - 140.25)).toBeLessThan(0.6);
  expect(await page.evaluate(() => localStorage.getItem('counter-tray-project'))).toBe(before);
  await page.mouse.up();
  const final = await width.inputValue();
  await expect(width).toBeEnabled();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(width).toHaveValue('120.25');
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(width).toHaveValue(final);
  await expect(page.getByRole('spinbutton', { name: 'Opening width', exact: true })).toHaveValue('335');
  await page.getByTitle('Project menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Export current JSON', exact: true }).click();
  await page.getByRole('button', { name: 'Close project menu', exact: true }).click();
  await page.reload();
  await exposeProjectControls(page);
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await expect(width).toHaveValue(final);
});

test('cancels a draft with Escape and keeps keyboard resizing and useful locks coherent', async ({ page }) => {
  await openDesigner(page);
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await page.getByRole('button', { name: 'Split vertically', exact: true }).click();
  const width = page.getByRole('spinbutton', { name: 'Useful width', exact: true });
  const baseline = await width.inputValue();
  await dragSeparator(page, 40, false);
  const savedUsefulWidth = await page.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'));
    const region = JSON.parse(localStorage.getItem('counter-tray-project')!).customDesigner.layout.regions[0];
    return region.rect.width - region.insets.left - region.insets.right;
  });
  expect(savedUsefulWidth).toBeCloseTo(Number(baseline), 4);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(width).toHaveValue(baseline);
  const slider = page.getByRole('slider', { name: 'Vertical separator 1', exact: true });
  await slider.press('ArrowRight');
  await expect(width).toHaveValue('161.3');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(width).toHaveValue(baseline);
  await page.getByRole('button', { name: 'Shell 2', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Lock width', exact: true }).check();
  await page.getByRole('button', { name: 'Shell 1', exact: true }).click();
  await width.fill('120');
  await width.press('Tab');
  await expect(page.getByRole('complementary', { name: 'Layout properties' }).getByRole('alert')).toContainText(
    'locked'
  );
  await expect(width).toHaveValue(baseline);
  await dragSeparator(page, 20);
  await expect(width).toHaveValue(baseline);
  // The rejected/no-op edits must not consume the last undo entry (the lock).
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(slider).toHaveAttribute('aria-disabled', 'false');
});
