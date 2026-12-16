// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { defaultGameMatTube, parseGameMatTube, planGameMatTube } from './gameMatTube';
import { originalTubeArguments, ORIGINAL_TUBE_RANGES } from './gameMatTubeOriginal';
import { originalTubeSource, originalTubeThreads, originalStlGeometry, renderOriginalTubeModule } from './gameMatTubeOpenScad';
import reference from './gameMatTube/original/reference-fixtures.json';
import jscad from '@jscad/modeling';

let wasm: Uint8Array<ArrayBuffer>;
beforeAll(async () => {
  const require = createRequire(import.meta.url);
  wasm = new Uint8Array(await readFile(join(dirname(require.resolve('@lofcz/openscad-wasm/package.json')), 'openscad.wasm')));
});
const initOptions = { instantiateWasm(imports: WebAssembly.Imports, receive: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void) {
  WebAssembly.instantiate(wasm, imports).then(result => receive(result.instance, result.module)); return {};
} };

describe('canonical printed OpenSCAD tube', () => {
  it('pins both files byte-for-byte and adopts their exact defaults and Customizer limits', () => {
    const hash = (value: string) => createHash('sha256').update(value).digest('hex');
    expect(hash(originalTubeSource)).toBe('e2493127b98ac65b4ec7cc5cfbef3e612b8dbc0e8fd88b70f353b12fa51f1f1b');
    expect(hash(originalTubeThreads)).toBe('43ad776c3a2775ef4594812fe40f724af58be5b76c2331191dfa0d139dbe5ba4');
    for (const [name, value] of Object.entries(originalTubeArguments(defaultGameMatTube))) {
      const literal = originalTubeSource.match(new RegExp(`^${name} = ([^;]+);`, 'm'))?.[1];
      expect(literal, name).toBeDefined();
      expect(JSON.parse(literal!), name).toEqual(value);
    }
    expect(ORIGINAL_TUBE_RANGES.wall).toEqual([2, 20]);
    expect(ORIGINAL_TUBE_RANGES.threadClearance).toEqual([0, 2]);
    expect(ORIGINAL_TUBE_RANGES.patternDepth).toEqual([0.01, 0.8]);
  });
  it('uses the original dependent rules, without the added 4.5 mm label restriction', () => {
    const plan = planGameMatTube(defaultGameMatTube);
    expect(plan).toMatchObject({ bore: 65, length: 430, count: 2, height: 232.5, overlap: 35 });
    expect(plan.label).toMatchObject({ slotLength: 120, tagLength: 118 });
    expect(planGameMatTube({ ...defaultGameMatTube, matLength: 200, wall: 5.5 }).label!.slotLength)
      .toBeGreaterThan(planGameMatTube({ ...defaultGameMatTube, matLength: 200, wall: 4 }).label!.slotLength);
    expect(planGameMatTube({ ...defaultGameMatTube, matLength: 650 })).toMatchObject({ count: 3, height: 240 });
    expect(() => planGameMatTube({ ...defaultGameMatTube, wall: 2.5 })).toThrow(/Not enough wall/);
    expect(() => planGameMatTube({ ...defaultGameMatTube, labelFaceRecess: 4 })).toThrow(/label_face_recess/);
    expect(parseGameMatTube({ ...defaultGameMatTube, patternDepth: 0.8, labelClearance: 0 })).toMatchObject({ patternDepth: 0.8, labelClearance: 0 });
  });
  it.each([false, true])('keeps the original count solver beyond 64 sections (equalized=%s)', async equalizeHeights => {
    const p = { ...defaultGameMatTube, wall: 5.5, matLength: 1200, buildHeight: 60, threadLength: 50, equalizeHeights };
    const plan = planGameMatTube(p);
    expect(plan.count).toBe(equalizeHeights ? 80 : 77);
    const { logs } = await renderOriginalTubeModule(p, 'cube([1,1,1])', initOptions);
    expect(logs.some(line => line.includes(`piece_count = ${plan.count}`))).toBe(true);
  });
  it.each(reference)('matches original standalone OpenSCAD STL exactly: $name', async fixture => {
    const params = { ...defaultGameMatTube,
      ...(fixture.name.startsWith('triple-') ? { matLength: 650 } : {}),
      ...(fixture.name === 'pattern-base' ? { surfacePattern: true } : {}),
      ...(fixture.name === 'label-off-cap' ? { labelEnabled: false } : {}) };
    const { bytes } = await renderOriginalTubeModule(params, fixture.module, initOptions);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(fixture.sha256);
    const geometry = originalStlGeometry(bytes);
    expect(jscad.geometries.geom3.toPolygons(geometry)).toHaveLength(fixture.triangles);
    const bounds = jscad.measurements.measureBoundingBox(geometry);
    for (let side = 0; side < 2; side++) for (let axis = 0; axis < 3; axis++) expect(bounds[side][axis]).toBeCloseTo(fixture.bounds[side][axis], 5);
    expect(jscad.measurements.measureVolume(geometry)).toBeCloseTo(fixture.volume, 4);
  }, 90000);
});
