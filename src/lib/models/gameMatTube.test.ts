import { describe, expect, it } from 'vitest';
import jscad from '@jscad/modeling';
import { prototypeGameMatTubeDefaults as defaults, gameMatTubePrintPose, layoutGameMatTubePrint, parseGameMatTube, planGameMatTube } from './gameMatTube';
import { createGameMatTubeParts } from './gameMatTubeGeometry';

describe('Game Mat Tube', () => {
  it('preserves old geometry without optional finishes and rejects unsafe label backing', () => {
    expect(parseGameMatTube({ ...defaults, surfacePattern: undefined, labelEnabled: undefined })).toMatchObject({ surfacePattern: false, labelEnabled: false });
    expect(() => planGameMatTube({ ...defaults, labelEnabled: true })).toThrow(/backing.*Increase wall/);
    expect(() => parseGameMatTube({ ...defaults, surfacePattern: 'true' })).toThrow(/surfacePattern/);
  });
  it('creates a closed patterned cap and an independent sliding label with clearance above the socket', () => {
    const params = { ...defaults, matLength: 180, wall: 4.5, labelEnabled: true, surfacePattern: true };
    const plan = planGameMatTube(params), label = plan.label!;
    expect(label.backing).toBeGreaterThanOrEqual(1.2);
    expect(label.z0).toBeGreaterThan(plan.overlap + 2);
    const parts = createGameMatTubeParts(params);
    expect(parts).toHaveLength(plan.count + 1);
    const cap = parts[plan.count - 1], tag = parts[plan.count];
    for (const solid of parts) {
      expect(jscad.measurements.measureVolume(solid)).toBeGreaterThan(0);
      const edges = new Map<string, number>();
      const key = (v: number[]) => v.map(n => Math.round(n * 1e7) / 1e7).join(',');
      for (const face of jscad.geometries.geom3.toPolygons(solid)) {
        expect(face.vertices).toHaveLength(3);
        for (let i = 0; i < 3; i++) {
          const edge = [key(face.vertices[i]), key(face.vertices[(i + 1) % 3])].sort().join('|');
          edges.set(edge, (edges.get(edge) ?? 0) + 1);
        }
      }
      expect([...edges.entries()].filter(([, count]) => count !== 2).slice(0, 8)).toEqual([]);
    }
    const [low, high] = jscad.measurements.measureBoundingBox(tag);
    expect(high[0] - low[0]).toBeCloseTo(label.width);
    expect(high[1] - low[1]).toBeCloseTo(label.tagLength);
    expect(low[2]).toBeCloseTo(0);
    expect(high[2]).toBeCloseTo(label.thickness + label.snapHeight);
    const plates = layoutGameMatTubePrint(params);
    expect(plates.flat().map(part => part.index).sort()).toEqual([0, 1, 2]);
    const mounted = jscad.transforms.translate([label.floorX + label.thickness + label.clearance, 0, label.z0 + label.tagLength / 2],
      jscad.transforms.rotateZ(-Math.PI / 2, jscad.transforms.rotateX(Math.PI / 2, tag)));
    expect(jscad.measurements.measureVolume(jscad.booleans.intersect(cap, mounted))).toBeLessThan(1e-4);
    const plain = createGameMatTubeParts({ ...params, labelEnabled: false, surfacePattern: false });
    expect(jscad.measurements.measureVolume(parts[0])).toBeLessThan(jscad.measurements.measureVolume(plain[0]));
  }, 60000);
  it('rotates a flat label to fit the bed and includes it exactly once', () => {
    const params = { ...defaults, matDiameter: 20, wall: 6, bedWidth: 140, bedDepth: 80, labelEnabled: true };
    const plan = planGameMatTube(params), plates = layoutGameMatTubePrint(params);
    const labels = plates.flat().filter(part => part.index === plan.count);
    expect(labels).toHaveLength(1);
    expect(labels[0].rotationZ).toBe(Math.PI / 2);
    expect(Math.abs(labels[0].x) + plan.label!.tagLength / 2).toBeLessThanOrEqual(params.bedWidth / 2 - params.margin);
    expect(Math.abs(labels[0].y) + plan.label!.width / 2).toBeLessThanOrEqual(params.bedDepth / 2 - params.margin);
  });
  it('retains the actual groove depth on a large diameter instead of missing narrow helices', () => {
    const params = { ...defaults, matDiameter: 200, matLength: 120, surfacePattern: true };
    const plan = planGameMatTube(params), base = createGameMatTubeParts(params)[0];
    const radii = jscad.geometries.geom3.toPolygons(base).flatMap(face => face.vertices)
      .filter(v => v[2] > params.endWall + 1 && v[2] < plan.height - plan.overlap - 1)
      .map(([x, y]) => Math.hypot(x, y)).filter(r => r > plan.bore / 2 + 1);
    expect(Math.min(...radii)).toBeCloseTo(plan.outerDiameter / 2 - params.patternDepth!, 6);
  });
  it('bevels only the two closed outside edges without reducing the bore or end thickness', () => {
    const params = { ...defaults, matLength: 600, endBevel: 2 };
    const plan = planGameMatTube(params), parts = createGameMatTubeParts(params);
    for (const index of [0, parts.length - 1]) {
      const z = index === 0 ? 0 : plan.height;
      const vertices = jscad.geometries.geom3.toPolygons(parts[index]).flatMap(face => face.vertices);
      const radii = vertices.filter(v => Math.abs(v[2] - z) < 1e-8).map(([x, y]) => Math.hypot(x, y));
      expect(Math.max(...radii)).toBeCloseTo(plan.outerDiameter / 2 - 2);
      const floorZ = index === 0 ? params.endWall : plan.height - params.endWall;
      expect(vertices.some(([x, y, z]) => Math.abs(z - floorZ) < 1e-8 && Math.abs(Math.hypot(x, y) - plan.bore / 2) < 1e-8)).toBe(true);
    }
    expect(() => planGameMatTube({ ...params, endWall: 2, endBevel: 3 })).toThrow(/bevel/);
    const { endBevel, ...legacy } = defaults;
    expect(parseGameMatTube(legacy).endBevel).toBe(0);
  });
  it('packs every section within margins, separates footprints and adds plates without changing the support face', () => {
    for (const bedWidth of [85, 180, 250]) {
      const params = { ...defaults, matLength: 900, bedWidth, bedDepth: 180 };
      const plan = planGameMatTube(params), plates = layoutGameMatTubePrint(params);
      expect(plates.flat().map(part => part.index)).toEqual(plan.parts.map(part => part.index));
      for (const plate of plates) for (const part of plate) {
        expect(Math.abs(part.x) + plan.outerDiameter / 2).toBeLessThanOrEqual(bedWidth / 2 - params.margin);
        expect(Math.abs(part.y) + plan.outerDiameter / 2).toBeLessThanOrEqual(params.bedDepth / 2 - params.margin);
        for (const other of plate) if (part !== other) expect(Math.hypot(part.x - other.x, part.y - other.y)).toBeGreaterThanOrEqual(plan.outerDiameter + 6);
      }
      expect(gameMatTubePrintPose(0, plan.count, plan.height)).toEqual({ z: 0, rotationX: 0 });
      expect(gameMatTubePrintPose(plan.count - 1, plan.count, plan.height)).toEqual({ z: plan.height, rotationX: Math.PI });
    }
  });
  it('preserves useful diameter and length while counting overlapping threads and end walls', () => {
    const plan = planGameMatTube(defaults);
    expect(plan.count).toBe(2);
    expect(plan.bore).toBe(67);
    expect(plan.length - 2 * defaults.endWall).toBeCloseTo(defaults.matLength + defaults.lengthClearance);
    expect(plan.height * plan.count - (plan.count - 1) * plan.overlap).toBeCloseTo(plan.length);
    expect(plan.coreWall).toBeGreaterThanOrEqual(1);
    expect(plan.femaleWall).toBeGreaterThanOrEqual(1);
  });
  it('adds sections for tall mats, never shrinks the mat, and rejects an impossible bed', () => {
    const plan = planGameMatTube({ ...defaults, matLength: 900, buildHeight: 180 });
    expect(plan.count).toBeGreaterThan(2);
    expect(plan.height).toBeLessThanOrEqual(180);
    expect(plan.bore).toBe(67);
    expect(() => planGameMatTube({ ...defaults, bedWidth: 70 })).toThrow(/usable bed/);
    expect(() => planGameMatTube({ ...defaults, minParts: 24 })).toThrow(/too short/);
    expect(() => parseGameMatTube({ ...defaults, wall: NaN })).toThrow(/wall/);
  });
  it('generates positive-volume, closed meshes with correct bounds and a continuous bore', () => {
    const params = { ...defaults, matLength: 600, buildHeight: 240 };
    const plan = planGameMatTube(params);
    const parts = createGameMatTubeParts(params);
    expect(parts).toHaveLength(plan.count);
    for (const solid of parts) {
      expect(jscad.measurements.measureVolume(solid)).toBeGreaterThan(0);
      const bounds = jscad.measurements.measureBoundingBox(solid);
      expect(bounds[0][2]).toBe(0);
      expect(bounds[1][2]).toBeCloseTo(plan.height);
      const edges = new Map<string, number>();
      const key = (v: number[]) => v.map(n => Math.abs(n) < 1e-8 ? '0' : n.toFixed(7)).join(',');
      for (const polygon of jscad.geometries.geom3.toPolygons(solid)) {
        for (let i = 0; i < polygon.vertices.length; i++) {
          const a = key(polygon.vertices[i]), b = key(polygon.vertices[(i + 1) % polygon.vertices.length]);
          const edge = [a, b].sort().join('|'); edges.set(edge, (edges.get(edge) ?? 0) + 1);
        }
      }
      expect([...edges.values()].every(count => count === 2)).toBe(true);
    }
    const middle = parts[1];
    for (const polygon of jscad.geometries.geom3.toPolygons(middle)) for (const [x, y] of polygon.vertices) {
      expect(Math.hypot(x, y)).toBeGreaterThanOrEqual(plan.bore / 2 - 1e-8);
    }
  });
});
