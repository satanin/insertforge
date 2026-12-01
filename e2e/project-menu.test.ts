import { expect, test } from '@playwright/test';

test('shows visual workspace choices on entry and opens the selected workspace', async ({ page }) => {
  await page.goto('/');
  const menu = page.getByRole('dialog', { name: 'Projects', exact: true });
  const box = menu.getByRole('button', { name: 'Continue Box insert', exact: true });
  const kallax = menu.getByRole('button', { name: 'Open KALLAX Modular Drawers', exact: true });
  await expect(menu).toBeVisible();
  await expect(box.locator('canvas')).toBeVisible();
  await expect(kallax.locator('canvas')).toBeVisible();
  await kallax.click();
  await expect(menu).toBeHidden();
  await expect(page.getByRole('heading', { name: 'KALLAX Modular Drawers', exact: true })).toBeVisible();
  await page.reload();
  await expect(menu.getByRole('button', { name: 'Continue KALLAX Modular Drawers', exact: true })).toBeVisible();
  await box.click();
  await expect(menu).toBeHidden();
  await expect(page.getByTitle('Project menu', { exact: true })).toContainText('Box insert');
  await page.getByTitle('Project menu', { exact: true }).click();
  await expect(menu.getByRole('button', { name: 'Continue KALLAX Modular Drawers' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});
