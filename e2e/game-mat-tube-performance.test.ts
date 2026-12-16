import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

test('updates only changed preview buffers and preserves cached export solids during label edits', async ({ page }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const state = window as Window & { tubeUpdates?: { indices: number[]; full: boolean; buffers: boolean; ms: number }[] };
    state.tubeUpdates = [];
    const OriginalWorker = window.Worker;
    window.Worker = class extends OriginalWorker {
      private tracked: boolean;
      private starts = new Map<number, number>();
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.tracked = String(url).includes('gameMatTube.worker');
        this.addEventListener('message', ({ data }) => {
          if (!this.tracked || data.type !== 'geometry') return;
          const meshes = data.parts ?? data.changedParts.map((part: { geometry: unknown }) => part.geometry);
          state.tubeUpdates!.push({
            indices: data.parts ? data.parts.map((_: unknown, i: number) => i) : data.changedParts.map((part: { index: number }) => part.index),
            full: !!data.parts,
            buffers: meshes.every((mesh: { positions: unknown }) => mesh.positions instanceof Float32Array),
            ms: performance.now() - (this.starts.get(data.id) ?? performance.now())
          });
        });
      }
      postMessage(message: { type?: string; id: number }, options?: StructuredSerializeOptions) {
        if (this.tracked && message.type === 'generate') this.starts.set(message.id, performance.now());
        super.postMessage(message, options);
      }
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Game Mat Tube', exact: true }).click();
  const stl = page.getByRole('button', { name: 'Export part STL', exact: true, includeHidden: true });
  await expect(stl).toBeEnabled({ timeout: 90000 });
  await page.getByLabel('Game mat preset', { exact: true }).selectOption('system:castles-of-burgundy-special-edition-playmat');
  await expect(stl).toBeEnabled({ timeout: 90000 });
  const exportBase = async () => {
    const downloading = page.waitForEvent('download');
    await stl.click({ force: true });
    return createHash('sha256').update(await readFile((await (await downloading).path())!)).digest('hex');
  };
  await page.getByRole('navigation', { name: 'Inspector sections' }).getByRole('button', { name: 'Part', exact: true }).click();
  const originalBase = await exportBase();
  await page.getByRole('navigation', { name: 'Inspector sections' }).getByRole('button', { name: 'Project', exact: true }).click();
  await page.locator('summary').filter({ hasText: /^Label$/ }).click();
  const updates = () => page.evaluate(() => (window as Window & { tubeUpdates: { indices: number[]; full: boolean; buffers: boolean; ms: number }[] }).tubeUpdates);
  const text = page.getByLabel('Label text', { exact: true });
  await text.fill('Deep Space'); await text.press('Tab');
  await expect(stl).toBeEnabled({ timeout: 30000 });
  await page.getByLabel('Automatic label length', { exact: true }).uncheck();
  await expect(stl).toBeEnabled({ timeout: 30000 });
  const last = (await updates()).at(-1)!;
  expect(last.indices).toEqual([1, 2]); expect(last.buffers).toBe(true); expect(last.full).toBe(false);
  await text.fill('Deep Space II'); await text.press('Tab');
  await expect(stl).toBeEnabled({ timeout: 15000 });
  expect((await updates()).at(-1)!.indices).toEqual([2]);
  const font = page.getByLabel('Label font', { exact: true });
  for (const id of ['anton', 'lilita-one', 'audiowide']) await font.selectOption(id);
  await expect(stl).toBeEnabled({ timeout: 30000 });
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('counter-tray-project')!).gameMatTube.labelFont)).toBe('audiowide');
  expect((await updates()).at(-1)!.indices).toEqual([2]);
  await page.getByLabel('Automatic label length', { exact: true }).check();
  await expect(stl).toBeEnabled({ timeout: 30000 });
  expect((await updates()).at(-1)!.indices).toEqual([1, 2]);
  const width = page.getByLabel('Label width (mm)', { exact: true });
  await width.fill('15'); await width.press('Tab');
  await expect(stl).toBeEnabled({ timeout: 30000 });
  expect((await updates()).at(-1)!.indices).toEqual([1, 2]);
  const colour = page.getByRole('textbox', { name: 'Text colour', exact: true });
  await colour.fill('#abcdef'); await colour.press('Tab');
  await expect(stl).toBeEnabled({ timeout: 10000 });
  expect((await updates()).at(-1)!.indices).toEqual([2]);
  await page.getByRole('navigation', { name: 'Inspector sections' }).getByRole('button', { name: 'Part', exact: true }).click();
  expect(await exportBase()).toBe(originalBase);
  console.log('tube preview update timings', JSON.stringify(await updates()));
  expect(errors).toEqual([]);
});
