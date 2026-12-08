import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import { createCustomBasicPart, resolveCustomBasic3d } from './kallaxCustomBasic3d';
import type { KallaxCustomDesigner } from './kallaxCustomDesigner';
import { resolveCustomDovetails, type DovetailContact, type DovetailLayout } from './kallaxCustomDovetails';
import { jointProfile, shelfSocketProfile } from './shelfStorage';

/** Same extrusion, orientation, front stop and rear opening as Shelf. Use positions only. */
export function createCustomDovetail(contact: DovetailContact, plan: DovetailLayout, socket = false): Geom3 {
  const gap = plan.profile.socketDepth - plan.profile.projection;
  const start = plan.profile.railStart - (socket ? gap : 0),
    end = plan.profile.railEnd + (socket ? 0.1 : 0);
  const profile = socket ? shelfSocketProfile() : jointProfile();
  const rail = jscad.transforms.translate(
    [0, end, 0],
    jscad.transforms.rotateX(Math.PI / 2, jscad.extrusions.extrudeLinear({ height: end - start }, profile))
  );
  return jscad.transforms.translate(
    [contact.x, 0, contact.z],
    contact.axis === 'x' ? jscad.transforms.rotateY(Math.PI / 2, rail) : rail
  );
}

export function createCustomDovetailPreview(data: KallaxCustomDesigner) {
  const plan = resolveCustomDovetails(data);
  const basic = resolveCustomBasic3d(data);
  const contacts = plan.contacts.filter((c) => c.available);
  const ids = basic.filter((p) => p.kind === 'shell').map((p) => p.id);
  // Female shells are seated first; each male can then slide in from the rear.
  const remaining = new Set(ids),
    order: string[] = [];
  while (remaining.size) {
    const ready = ids.find(
      (id) => remaining.has(id) && contacts.filter((c) => c.maleId === id).every((c) => !remaining.has(c.femaleId))
    );
    if (!ready)
      throw new Error('Dovetail assembly has cyclic dependencies. Review the contact layout before generating joints.');
    order.push(ready);
    remaining.delete(ready);
  }
  const parts = basic.map((part) => {
    let geometry = createCustomBasicPart(part);
    if (part.kind === 'shell') {
      const males = contacts.filter((c) => c.maleId === part.id).map((c) => createCustomDovetail(c, plan));
      const females = contacts.filter((c) => c.femaleId === part.id).map((c) => createCustomDovetail(c, plan, true));
      if (males.length) geometry = jscad.booleans.union(geometry, ...males);
      if (females.length) geometry = jscad.booleans.subtract(geometry, ...females);
    }
    return { ...part, ownerShellId: part.ownerShellId ?? part.id, compartments: part.compartmentCount ?? 0, geometry };
  });
  // Spatial bounds keep this check local to touching shells, including T junctions.
  const shells = parts
    .filter((p) => p.kind === 'shell')
    .map((p) => ({ ...p, bounds: jscad.measurements.measureBoundingBox(p.geometry) }));
  for (let i = 0; i < shells.length; i++)
    for (let j = i + 1; j < shells.length; j++) {
      const a = shells[i],
        b = shells[j];
      if (
        ![0, 1, 2].every(
          (axis) =>
            Math.min(a.bounds[1][axis], b.bounds[1][axis]) - Math.max(a.bounds[0][axis], b.bounds[0][axis]) > 1e-6
        )
      )
        continue;
      const overlap = jscad.measurements.measureVolume(jscad.booleans.intersect(a.geometry, b.geometry));
      if (overlap > 1e-4)
        throw new Error(
          'Generated dovetails overlap another shell. Review contact positions; no dimensions were changed.'
        );
    }
  return { parts, dovetails: { ...plan, geometryApplied: true, assemblyOrder: order } satisfies DovetailLayout };
}
