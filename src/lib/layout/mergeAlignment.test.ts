import { describe, expect, it } from 'vitest';
import { proposeMergeAlignment } from './mergeAlignment';
import { mergeRegions, usefulRect, validatePartition, type Partition } from './partition';

const insets = { left: 3.6, right: 3.6, top: 3.6, bottom: 3.6 };
function fixture(offset = 0.4): Partition {
  return {
    width: 335,
    height: 335,
    separators: [],
    regions: [
      { id: '1', rect: { x: 0, y: 0, width: 242, height: 78.2 } },
      { id: '2', rect: { x: 242, y: 0, width: 93, height: 78.2 } },
      { id: '3', rect: { x: 0, y: 78.2, width: 242 + offset, height: 86.5 } },
      { id: '4', rect: { x: 242 + offset, y: 78.2, width: 93 - offset, height: 173 } },
      { id: '5', rect: { x: 0, y: 164.7, width: 242 + offset, height: 86.5 } },
      { id: '6', rect: { x: 0, y: 251.2, width: 335, height: 83.8 } }
    ].map((r) => ({ ...r, insets: { ...insets }, constraints: {} }))
  };
}
const replacement = { id: 'merged', insets };
describe('automatic alignment before merging', () => {
  it('repairs the reported Shell 2/4 step with the least displaced boundary area and no overlaps', () => {
    const data = fixture(),
      before = JSON.stringify(data);
    expect(validatePartition(data)).toEqual([]);
    expect(mergeRegions(data, ['2', '4'], replacement).ok).toBe(false);
    const proposal = proposeMergeAlignment(data, ['2', '4'], replacement)!;
    expect(proposal.axis).toBe('x');
    expect(proposal.delta).toBeCloseTo(0.4);
    expect(proposal.affectedIds.sort()).toEqual(['1', '2']);
    expect(validatePartition(proposal.layout)).toEqual([]);
    expect(proposal.layout.regions).toHaveLength(5);
    expect(proposal.layout.regions.find((r) => r.id === 'merged')!.rect.x).toBeCloseTo(242.4);
    for (const id of ['3', '5', '6'])
      expect(proposal.layout.regions.find((r) => r.id === id)).toEqual(data.regions.find((r) => r.id === id));
    expect(JSON.stringify(data)).toBe(before);
  });
  it('does not propose repairs for genuinely nonrectangular selections or already aligned walls', () => {
    expect(proposeMergeAlignment(fixture(5), ['2', '4'], replacement)).toBeNull();
    expect(proposeMergeAlignment(fixture(), ['2', '5'], replacement)).toBeNull();
    expect(proposeMergeAlignment(fixture(0), ['2', '4'], replacement)).toBeNull();
  });
  it.each([0.4, 2, 4.999, -4.999])('aligns a %s mm difference below the 5 mm threshold', (offset) => {
    const proposal = proposeMergeAlignment(fixture(offset), ['2', '4'], replacement);
    expect(proposal).not.toBeNull();
    expect(Math.abs(proposal!.delta)).toBeCloseTo(Math.abs(offset));
    expect(validatePartition(proposal!.layout)).toEqual([]);
  });
  it.each([5, 5.001, -5, -5.001])('rejects a %s mm difference at or beyond the threshold', (offset) => {
    expect(proposeMergeAlignment(fixture(offset), ['2', '4'], replacement)).toBeNull();
  });
  it('respects selected and neighbouring useful locks and tries a different boundary when possible', () => {
    const data = fixture();
    data.regions[0].constraints.lockedUsefulWidth = usefulRect(data.regions[0]).width;
    const proposal = proposeMergeAlignment(data, ['2', '4'], replacement)!;
    expect(proposal.affectedIds).not.toContain('1');
    expect(validatePartition(proposal.layout)).toEqual([]);
    data.regions.find((r) => r.id === '4')!.constraints.lockedUsefulWidth = usefulRect(
      data.regions.find((r) => r.id === '4')!
    ).width;
    expect(proposeMergeAlignment(data, ['2', '4'], replacement)).toBeNull();
  });
});
