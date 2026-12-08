import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import stackedTJunction from '../src/lib/layout/fixtures/stacked-t-junction.json' with { type: 'json' };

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
  await expect(preview.getByRole('status')).toHaveText('2 shells · 2 drawers', { timeout: 20000 });
  await expect(preview.getByText('Dovetail positions · 0 applied', { exact: true })).toBeVisible();
  const warnings = preview.getByRole('list', { name: 'Dovetail placement limitations' });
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
  await expect(preview.getByRole('status')).toHaveText('Preview unavailable');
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
  await expect(preview.getByRole('status')).toHaveText('3 shells · 3 drawers', { timeout: 20000 });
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
  await expect(preview.getByRole('status')).toHaveText('1 shells · 1 drawers · 3 compartments', { timeout: 20000 });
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
  const count = page.getByRole('region', { name: 'Basic Kallax 3D preview' }).getByRole('status');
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
  await expect(preview.getByRole('status')).toHaveText('1 shells · 2 drawers', { timeout: 20000 });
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
  await expect(page.getByText('Compartment layout · Top view · X / Y', { exact: true })).toBeVisible();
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
  expect(json.customDesigner.interiors.levels).toHaveLength(3);
  page.once('dialog', (dialog) => dialog.accept());
  await page
    .getByRole('dialog', { name: 'Projects', exact: true })
    .locator('input[type="file"]')
    .setInputFiles({ name: 'nested.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(json)) });
  await page.reload();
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
  await page.getByRole('button', { name: 'Remove interior layout', exact: true }).click();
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
}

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
