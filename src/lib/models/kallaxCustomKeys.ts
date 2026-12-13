import jscad from '@jscad/modeling';
import { createCustomBasicPart, resolveCustomBasic3d } from './kallaxCustomBasic3d';
import { effectiveShellOptions, parseCustomDesigner, type KallaxCustomDesigner } from './kallaxCustomDesigner';
import { seatedKey } from './shelfManufacturing';

const EPS = 1e-6;
// Existing seated profile: 32 × 14 mm, 0.15 mm socket clearance.
// Reserve 2 mm beyond its longest expanded half-extent at every contact end.
const MARGIN = 18.2,
  CLEARANCE = 0.15;
export interface RearKeySite {
  id: string;
  shellIds: [string, string];
  axis: 'x' | 'z';
  x: number;
  z: number;
  depth: number;
  thickness: number;
}
export function resolveCustomKeys(input: KallaxCustomDesigner) {
  const data = parseCustomDesigner(input);
  const shells = [...data.layout.regions].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x);
  const sites: RearKeySite[] = [],
    warnings: string[] = [];
  for (let i = 0; i < shells.length; i++)
    for (let j = i + 1; j < shells.length; j++) {
      const a = shells[i],
        b = shells[j],
        ar = a.rect,
        br = b.rect;
      const vertical = Math.abs(ar.x + ar.width - br.x) < EPS || Math.abs(br.x + br.width - ar.x) < EPS;
      const horizontal = Math.abs(ar.y + ar.height - br.y) < EPS || Math.abs(br.y + br.height - ar.y) < EPS;
      if (!vertical && !horizontal) continue;
      const start = vertical ? Math.max(ar.y, br.y) : Math.max(ar.x, br.x);
      const end = vertical ? Math.min(ar.y + ar.height, br.y + br.height) : Math.min(ar.x + ar.width, br.x + br.width);
      if (end - start < EPS) continue; // Point contacts cannot carry a connector.
      const thickness = Math.min(
        effectiveShellOptions(data, a.id).wallThickness,
        effectiveShellOptions(data, b.id).wallThickness
      );
      const normalSpace = vertical ? Math.min(ar.width, br.width) : Math.min(ar.height, br.height);
      const label = `Shell ${i + 1} / Shell ${j + 1}`;
      if (thickness < 2.4 || end - start < 2 * MARGIN || normalSpace < MARGIN) {
        warnings.push(
          `${label}: rear Keys need walls at least 2.4 mm, contact length 36.4 mm and 18.2 mm on each side. No dimensions were changed.`
        );
        continue;
      }
      const positions = end - start >= 2 * MARGIN + 18.4 ? [start + MARGIN, end - MARGIN] : [(start + end) / 2];
      const seam = vertical ? Math.max(ar.x, br.x) : Math.max(ar.y, br.y);
      const at = (position: number, index: number): RearKeySite => ({
        id: `${a.id}/${b.id}/${index}`,
        shellIds: [a.id, b.id],
        axis: vertical ? 'x' : 'z',
        x: vertical ? seam : position,
        z: data.layout.height - (vertical ? position : seam),
        depth: data.depth,
        thickness
      });
      const collides = (site: RearKeySite) =>
        sites.some((other) => {
          const rx = (s: RearKeySite) => (s.axis === 'x' ? 16.2 : 7.2);
          const rz = (s: RearKeySite) => (s.axis === 'x' ? 7.2 : 16.2);
          return (
            Math.abs(site.x - other.x) < rx(site) + rx(other) + 2 &&
            Math.abs(site.z - other.z) < rz(site) + rz(other) + 2
          );
        });
      let candidates = positions.map(at).filter((site) => !collides(site));
      if (candidates.length < positions.length) {
        if (!candidates.length) {
          const middle = at((start + end) / 2, 2);
          if (!collides(middle)) candidates = [middle];
        }
        warnings.push(
          `${label}: reduced rear Key count to avoid overlapping seats; ${candidates.length} fit. Retention needs review.`
        );
      }
      sites.push(...candidates);
    }
  return { sites, warnings };
}
export function createRearKey(site: RearKeySite, pocket = false) {
  const profile = seatedKey(site.thickness, CLEARANCE, pocket);
  const oriented = jscad.transforms.rotateX(
    Math.PI / 2,
    site.axis === 'z' ? jscad.transforms.rotateZ(Math.PI / 2, profile) : profile
  );
  return jscad.transforms.translate([site.x, site.depth, site.z], oriented);
}
/** Preview only: unchanged Shelf key profile in rear seats; drawer geometry stays intact. */
export function createCustomKeyedPreview(data: KallaxCustomDesigner) {
  const plan = resolveCustomKeys(data);
  const parts = resolveCustomBasic3d(data).map((part) => {
    const geometry = createCustomBasicPart(part);
    const sockets =
      part.kind === 'shell'
        ? plan.sites.filter((site) => site.shellIds.includes(part.id)).map((site) => createRearKey(site, true))
        : [];
    return {
      id: part.id,
      kind: part.kind as 'shell' | 'drawer' | 'key',
      compartments: part.compartmentCount ?? 0,
      geometry: sockets.length ? jscad.booleans.subtract(geometry, ...sockets) : geometry
    };
  });
  parts.push(
    ...plan.sites.map((site) => ({ id: site.id, kind: 'key' as const, compartments: 0, geometry: createRearKey(site) }))
  );
  return { parts, warnings: plan.warnings };
}
