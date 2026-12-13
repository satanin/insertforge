import { describe, expect, it } from 'vitest';
import { resolveCustomBasic3d } from './kallaxCustomBasic3d';
import {
  createCustomDesigner,
  parseCustomDesigner,
  resizeCustomDesigner,
  setCustomPrintVolume
} from './kallaxCustomDesigner';
import { CUSTOM_PROJECT_TEMPLATES, applyCustomProjectTemplate } from './kallaxCustomTemplates';
describe('Custom project templates', () => {
  it.each(CUSTOM_PROJECT_TEMPLATES)('creates configured drawers for $label without mutating the source', (template) => {
    const source = setCustomPrintVolume(resizeCustomDesigner(createCustomDesigner(), 320, 300), {
      bedWidth: 250,
      bedDepth: 250,
      buildHeight: 250,
      margin: 3
    });
    const before = JSON.stringify(source);
    const next = applyCustomProjectTemplate(source, template.id);
    const count = template.rows.reduce((sum, columns) => sum + columns, 0);
    expect(next.layout.regions).toHaveLength(count);
    expect(next.interiors!.levels).toHaveLength(count);
    expect(resolveCustomBasic3d(next).filter((part) => part.kind === 'drawer')).toHaveLength(count);
    expect(next.layout.width).toBe(320);
    expect(next.layout.height).toBe(300);
    expect(next.depth).toBe(source.depth);
    expect(next.wallThickness).toBe(source.wallThickness);
    expect(next.manufacturing).toEqual(source.manufacturing);
    expect(next.layout.regions.reduce((sum, region) => sum + region.rect.width * region.rect.height, 0)).toBeCloseTo(
      320 * 300
    );
    expect(parseCustomDesigner(JSON.parse(JSON.stringify(next)))).toEqual(next);
    expect(JSON.stringify(source)).toBe(before);
  });
  it('rejects unknown and undersized templates instead of shrinking walls or content', () => {
    expect(() => applyCustomProjectTemplate(createCustomDesigner(), 'missing')).toThrow('template');
    expect(() => applyCustomProjectTemplate(resizeCustomDesigner(createCustomDesigner(), 20, 20), 'six')).toThrow();
  });
});
