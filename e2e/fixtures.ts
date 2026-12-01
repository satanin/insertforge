import { test as base } from '@playwright/test';

export { expect } from '@playwright/test';
export const test = base.extend({
  page: async ({ page }, use) => {
    const projects = page.getByRole('dialog', { name: 'Projects', exact: true });
    await page.addLocatorHandler(projects, async () => {
      await projects.getByRole('button', { name: 'Close project menu' }).click();
    });
    await use(page);
  }
});
