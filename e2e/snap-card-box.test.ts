import { expect, test } from './fixtures';

test('Snap Card Box persists the pocket and exports both halves', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: '+ Add loose tray', exact: true }).first().click();
  await page.getByRole('button', { name: /^Snap Card Box Experimental/ }).click();
  const editor = page.locator('.storageEditor');
  const format = editor.getByRole('combobox', { name: 'Card size', exact: true });
  await format.selectOption({ label: 'Standard American' });
  const pocket = editor.getByRole('combobox', { name: /Magnet pocket/ });
  const font = editor.getByRole('combobox', { name: 'Lid font' });
  await expect(font).toHaveValue('cinzel-black');
  await expect(pocket).toHaveValue('2');
  await pocket.selectOption('1');
  const label = editor.getByLabel('Lid text', { exact: true });
  await label.fill('Stash');
  await label.press('Tab');
  const colour = editor.getByLabel('Label colour', { exact: true });
  await colour.fill('#df4821');
  await colour.press('Tab');
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.values(localStorage).some(
          (value) => value.includes('#df4821') && value.includes('"magnetDepth":1') && value.includes('"lidText":"Stash"')
        )
      )
    )
    .toBe(true);
  await page.reload();
  await page.getByRole('button', { name: /Snap Card Box .* loose$/ }).click();
  await expect(font).toHaveValue('cinzel-black');
  await expect(format).toHaveValue('card-standard-american');
  await expect(label).toHaveValue('Stash');
  await expect(colour).toHaveValue('#df4821');
  await expect(pocket).toHaveValue('1');
  await expect(editor.locator('.error')).toHaveCount(0);
  for (const format of ['3MF', 'STL']) {
    const download = page.waitForEvent('download');
    await editor.getByRole('button', { name: 'Export ' + format, exact: true }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(format === '3MF' ? /all\.3mf$/ : /parts\.zip$/);
    await file.saveAs(test.info().outputPath(file.suggestedFilename()));
  }
  await expect(page.locator('.generatingOverlay')).toHaveCount(0, { timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: test.info().outputPath('snap.png') });
  const headers = page.locator('.editorSectionGroup > summary');
  for (const header of await headers.all()) {
    if (await header.evaluate(el => el.parentElement?.hasAttribute('open'))) await header.click();
  }
  await page.screenshot({ path: test.info().outputPath('collapsed.png') });
  const bounds = await headers.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().width));
  expect(new Set(bounds).size).toBe(1);
  await headers.filter({ hasText: 'Name, location' }).click();
  const identity = page.locator('.storageIdentity');
  await expect(identity.getByRole('textbox', { name: 'Name', exact: true })).toBeVisible();
  await identity.screenshot({ path: test.info().outputPath('identity.png') });
  expect(errors).toEqual([]);
});
