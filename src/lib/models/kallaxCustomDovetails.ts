import { LAYOUT_EPSILON } from '$lib/layout/partition';
import jscad from '@jscad/modeling';
import { effectiveShellOptions, parseCustomDesigner, type KallaxCustomDesigner } from './kallaxCustomDesigner';
import { jointProfile, shelfSocketProfile } from './shelfStorage';

export interface DovetailContact {
  maleId: string;
  femaleId: string;
  axis: 'x' | 'z';
  x: number;
  y: number;
  z: number;
  start: number;
  end: number;
  edgeReserve: number;
  backing: number;
  available: boolean;
  reason?: string;
}
export interface DovetailLayout {
  connectionGroups: string[][];
  geometryApplied?: boolean;
  assemblyOrder?: string[];
  contacts: DovetailContact[];
  warnings: string[];
  profile: {
    maleWidth: number;
    projection: number;
    socketWidth: number;
    socketDepth: number;
    minimumBacking: number;
    railStart: number;
    railEnd: number;
  };
}
/** Placement only. X/right and Z/up determine gender; x/y points use the front diagram origin. */
export function resolveCustomDovetails(input: KallaxCustomDesigner): DovetailLayout {
  const data = parseCustomDesigner(input);
  const [maleMin, maleMax] = jscad.measurements.measureBoundingBox(jointProfile());
  const [socketMin, socketMax] = jscad.measurements.measureBoundingBox(shelfSocketProfile());
  // Explicit 1 mm backing from the existing authorised 3.6 mm shell trial, not the legacy 1.2 fallback.
  const profile = {
    maleWidth: maleMax[0] - maleMin[0],
    projection: maleMax[1],
    socketWidth: socketMax[0] - socketMin[0],
    socketDepth: socketMax[1],
    minimumBacking: 1,
    railStart: 10,
    railEnd: data.depth
  };
  const allShells = [...data.layout.regions].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x);
  const shellName = (id: string) => `Shell ${allShells.findIndex((r) => r.id === id) + 1}`;
  const shells = data.layout.regions
    .filter((r) => !data.emptyShellIds?.includes(r.id))
    .sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x);
  const contacts: DovetailContact[] = [],
    warnings: string[] = [];
  const mm = (value: number) =>
    Math.abs(value - Number(value.toFixed(2))) <= LAYOUT_EPSILON
      ? value.toFixed(2)
      : value.toFixed(6).replace(/0+$/, '');
  const close = (a: number, b: number) => Math.abs(a - b) <= LAYOUT_EPSILON;
  for (let i = 0; i < shells.length; i++)
    for (let j = i + 1; j < shells.length; j++) {
      const a = shells[i],
        b = shells[j],
        ar = a.rect,
        br = b.rect;
      const vertical = close(ar.x + ar.width, br.x) || close(br.x + br.width, ar.x);
      const horizontal = close(ar.y + ar.height, br.y) || close(br.y + br.height, ar.y);
      if (!vertical && !horizontal) continue;
      const start = vertical ? Math.max(ar.y, br.y) : Math.max(ar.x, br.x);
      const end = vertical ? Math.min(ar.y + ar.height, br.y + br.height) : Math.min(ar.x + ar.width, br.x + br.width);
      if (end - start <= LAYOUT_EPSILON) continue;
      // Right-facing male belongs to the left shell; upward male belongs to the lower shell.
      const male = vertical ? (ar.x < br.x ? a : b) : ar.y > br.y ? a : b;
      const female = male === a ? b : a;
      const maleWall = effectiveShellOptions(data, male.id).wallThickness;
      const femaleWall = effectiveShellOptions(data, female.id).wallThickness;
      const edgeReserve = Math.max(maleWall, femaleWall, profile.socketDepth + profile.minimumBacking);
      const backing = femaleWall - profile.socketDepth;
      const reasons: string[] = [];
      const requiredLength = profile.socketWidth + 2 * edgeReserve;
      const requiredDisplay = (Math.ceil((requiredLength - LAYOUT_EPSILON) * 100) / 100).toFixed(2);
      if (end - start + LAYOUT_EPSILON < requiredLength)
        reasons.push(
          `Contact ${mm(end - start)} mm is too short: the unchanged profile needs at least ${requiredDisplay} mm with end reserves.`
        );
      if (backing + LAYOUT_EPSILON < profile.minimumBacking)
        reasons.push(
          `Female wall ${mm(femaleWall)} mm leaves ${mm(backing)} mm socket backing; at least 1.00 mm is required.`
        );
      if (maleWall + LAYOUT_EPSILON < 1.2)
        reasons.push(`Male root wall ${mm(maleWall)} mm is below the existing 1.20 mm minimum.`);
      if (data.depth + LAYOUT_EPSILON - profile.railStart < 10)
        reasons.push(
          `Depth ${mm(data.depth)} mm must be at least ${(profile.railStart + 10).toFixed(2)} mm for 10 mm of rail engagement after the front stop.`
        );
      const contact: DovetailContact = {
        maleId: male.id,
        femaleId: female.id,
        axis: vertical ? 'x' : 'z',
        x: vertical ? Math.max(ar.x, br.x) : (start + end) / 2,
        y: vertical ? (start + end) / 2 : Math.max(ar.y, br.y),
        z: data.layout.height - (vertical ? (start + end) / 2 : Math.max(ar.y, br.y)),
        start,
        end,
        edgeReserve,
        backing,
        available: !reasons.length,
        ...(reasons.length ? { reason: reasons.join(' ') } : {})
      };
      contacts.push(contact);
      if (reasons.length) warnings.push(`${shellName(a.id)} / ${shellName(b.id)}: ${reasons.join(' ')}`);
    }
  const pending = new Set(shells.map((s) => s.id)),
    connectionGroups: string[][] = [];
  while (pending.size) {
    const group = [pending.values().next().value!];
    pending.delete(group[0]);
    for (let index = 0; index < group.length; index++)
      for (const contact of contacts) {
        if (!contact.available) continue;
        const other =
          contact.maleId === group[index]
            ? contact.femaleId
            : contact.femaleId === group[index]
              ? contact.maleId
              : undefined;
        if (other && pending.delete(other)) group.push(other);
      }
    connectionGroups.push(group);
  }
  if (connectionGroups.length > 1)
    warnings.push(
      `The current dovetails leave ${connectionGroups.length} separate shell groups. Review the unavailable contacts before manufacturing.`
    );
  return { contacts, warnings, profile, connectionGroups };
}
