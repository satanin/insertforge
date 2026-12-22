import jscad from '@jscad/modeling';
import threemf from '@jscad/3mf-serializer';
import { BlobReader, BlobWriter, TextReader, TextWriter, ZipReader, ZipWriter } from '@zip.js/zip.js';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import type { Project } from '$lib/types/project';
import { createShelfFrame } from '$lib/models/shelfFrame';
import { shelfDrawerFootprint } from '$lib/models/shelfDrawerNames';
import { createShelfManufacturing, defaultShelfManufacturing, fitShelfPrint, shelfManufacturingSets, shelfPrintBed,
  type ShelfManufacturingSettings } from '$lib/models/shelfManufacturing';
import { getProjectCardSizes } from './projectCards';
import { prepareShelfMesh } from './prepareShelfMesh';
import { group3mf } from './group3mf';
import { serializePrepared3mf } from './serializePrepared3mf';
import { sanitizeExportName } from './exportNames';
import { bambuPlateConfiguration, bambuEmbeddedProcess, type BambuProcessProfiles } from './bambu3mfConfig';
import kallaxProcesses from '$lib/data/bambuKallaxProcesses.json';
import nativeProcesses from '$lib/data/bambu3mfProcesses.json';
import { resolveShelfDrawer, type ShelfModule } from '$lib/models/shelfStorage';

const escapeXml = (text: string) => text.replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]!);

// Studio applies filename validation to object and plate display names too.
const bambuDisplayName = (name: string) => name.replace(/&(?:lt|gt|amp|quot|apos);/g, '-')
  .replace(/[<>:/\\|?*"]/g, '-').replace(/[\r\n\t]/g, ' ').trim() || 'InsertForge part';

interface ProjectPlate {
  name: string;
  quantity?: number;
  part?: 'shell' | 'drawer' | 'handle' | 'frame' | 'divider';
  pieces: { name: string; geometry: Geom3; part?: 'shell' | 'drawer' | 'divider';
    /** Only for already conforming, closed triangle meshes. CSG solids must use
     * the default preparation; group3mf still welds every exported mesh. */
    meshPrepared?: boolean; groupKey?: string; extruder?: number }[];
}

function plateOffset(index: number, count: number, settings: ShelfManufacturingSettings): [number, number, number] {
  const columns = Math.ceil(Math.sqrt(count));
  return [index % columns * settings.bedWidth * 1.2, -Math.floor(index / columns) * settings.bedDepth * 1.2, 0];
}

export function shelfProjectPreview(plan: ReturnType<typeof planShelfProjectPlates>, settings: ShelfManufacturingSettings) {
  const geometries = plan.plates.flatMap((plate, index) => {
    const offset = plateOffset(index, plan.plates.length, settings);
    return [jscad.transforms.translate(offset, shelfPrintBed(settings)),
      ...plate.pieces.map(piece => {
        const color = piece.name.toLowerCase().includes('key') && piece.name.toLowerCase().includes('mm section')
          ? [0.95, 0.64, 0.25, 1] : piece.geometry.color ?? (index % 2 ? [0.52, 0.65, 0.76, 1] : [0.28, 0.39, 0.51, 1]);
        return jscad.colors.colorize(color as [number, number, number, number], jscad.transforms.translate(offset, piece.geometry));
      })];
  });
  return jscad.geometries.geom3.create(geometries.flatMap(geometry => jscad.geometries.geom3.toPolygons(geometry)
    .map(polygon => ({ ...polygon, color: geometry.color ?? polygon.color }))));
}

export function planShelfProjectPlates(project: Project, settings: ShelfManufacturingSettings) {
  if (project.projectType !== 'shelf-storage') throw new Error('Open a shelf storage project.');
  const cards = getProjectCardSizes(project);
  const plates: ProjectPlate[] = [];
  const warnings: string[] = [];
  const canonical = (value: unknown): string => JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item).filter(([, value]) => value !== undefined).sort(([a], [b]) => a.localeCompare(b))) : item);
  const variants = new Map<string, { module: ShelfModule; quantity: number }>();
  for (const module of project.shelfModules ?? []) {
    let key: string;
    if (module.type === 'open-frame') key = canonical(['frame', module.params]);
    else {
      const { cardSizeId, sleeve, orientation, systemCardEnvelope, manufacturing, ...structure } = module.params;
      const { cardWidth, cardHeight, cardThickness, capacity, capacityPerRow, errors, ...resolved } = resolveShelfDrawer(module.params, cards);
      key = canonical(['drawer', structure, resolved, { ...defaultShelfManufacturing, ...manufacturing,
        bedWidth: settings.bedWidth, bedDepth: settings.bedDepth, buildHeight: settings.buildHeight, margin: settings.margin }]);
    }
    const variant = variants.get(key);
    if (variant) variant.quantity++;
    else variants.set(key, { module, quantity: 1 });
  }
  // Exact set comparison after generation shares unchanged shells between e.g.
  // window variants, without guessing which parameters affect each solid.
  const sets = new Map<string, { plates: ProjectPlate[]; quantity: number; label: string }>();
  function addSet(candidate: ProjectPlate[], quantity: number, label: string) {
    const key = canonical(candidate.map(plate => plate.pieces.map(piece => ({
      color: piece.geometry.color,
      polygons: jscad.geometries.geom3.toPolygons(piece.geometry).map(polygon => [polygon.vertices, polygon.color])
    }))));
    const existing = sets.get(key);
    if (existing) existing.quantity += quantity;
    else sets.set(key, { plates: candidate, quantity, label });
  }
  let design = 0;
  for (const { module, quantity } of variants.values()) {
    design++;
    if (module.type === 'open-frame') {
      const item = fitShelfPrint(createShelfFrame(module.params, true), settings);
      if (!item.fits) warnings.push(`${module.name} exceeds the printer volume. Frame splitting is not available.`);
      addSet([{ name: module.name, part: 'frame', pieces: [{ name: module.name, geometry:
        jscad.transforms.translate([settings.margin, settings.margin, 0], item.printGeometry) }] }], quantity, module.name);
      continue;
    }
    const manufacturing = { ...defaultShelfManufacturing, ...module.params.manufacturing,
      bedWidth: settings.bedWidth, bedDepth: settings.bedDepth, buildHeight: settings.buildHeight, margin: settings.margin };
    let model: ReturnType<typeof createShelfManufacturing>;
    try { model = createShelfManufacturing({ ...module.params, manufacturing }, cards); }
    catch (error) { throw new Error(`${module.name}: ${error instanceof Error ? error.message : 'Invalid manufacturing settings.'}`); }
    const { columns, rows } = model.resolved;
    const sizeName = shelfDrawerFootprint(columns, rows);
    for (const set of shelfManufacturingSets(model, true)) {
      if (!set.fits) warnings.push(`${module.name} · ${set.name} contains a part exceeding the printer volume.`);
      const candidate: ProjectPlate[] = [];
      for (let index = 0; index < set.plates; index++) {
        candidate.push({ name: '', part: set.part,
          pieces: set.pieces.filter(piece => piece.plateIndex === index).map((piece, number) => ({
            name: `${sizeName} · ${piece.name} · ${module.params.depth} mm · ${number + 1}`,
            geometry: jscad.transforms.translate([-index * (settings.bedWidth + 20), 0, 0], piece.geometry)
          })) });
      }
      addSet(candidate, quantity, `${sizeName} ${set.name} · ${module.params.depth} mm · design ${design}`);
    }
  }
  for (const set of sets.values()) set.plates.forEach((plate, index) => plates.push({ ...plate, quantity: set.quantity,
    name: `x${set.quantity} · ${set.label}${set.plates.length > 1 ? ` · ${index + 1}/${set.plates.length}` : ''}` }));
  if (!plates.length) throw new Error('Add at least one module to export.');
  if (plates.length > 36) throw new Error('This project needs more than 36 plates. Export fewer modules together.');
  return { plates, warnings };
}

/** Bambu plate assignments supplement a welded, standards-based 3MF mesh archive. */
export async function buildShelfProjectExport(project: Project, settings: ShelfManufacturingSettings) {
  const plan = planShelfProjectPlates(project, settings);
  return buildShelfPlatesExport(plan, settings, project.name, project);
}

/** Shared plate metadata writer, also used by standalone accessory sets. */
export async function buildShelfPlatesExport(plan: { plates: ProjectPlate[]; warnings: string[]; process?: BambuProcessProfiles['base'] }, settings: ShelfManufacturingSettings, name: string, project?: Project, profiles: BambuProcessProfiles = kallaxProcesses) {
  if (plan.process) profiles = { ...profiles, base: plan.process };
  const pieceParts = plan.plates.flatMap(plate => plate.pieces.map(piece => piece.part ?? plate.part));
  const firstPart = pieceParts[0];
  const sharedPart = (firstPart === 'shell' || firstPart === 'drawer' || firstPart === 'divider') && pieceParts.every(part => part === firstPart)
    ? firstPart : undefined;
  const objects = plan.plates.flatMap((plate, index) => plate.pieces.map(piece => ({
    ...piece, name: bambuDisplayName(piece.name), plate: index, part: piece.part ?? plate.part,
    geometry: piece.meshPrepared
      ? jscad.transforms.translate(plateOffset(index, plan.plates.length, settings), piece.geometry)
      : prepareShelfMesh(jscad.transforms.translate(plateOffset(index, plan.plates.length, settings), piece.geometry))
  })));
  const geometries = objects.map(object => object.geometry);
  const groups = new Map<string, number[]>();
  objects.forEach((object, index) => {
    if (!object.groupKey) return;
    const key = `${object.plate}:${object.groupKey}`;
    groups.set(key, [...(groups.get(key) ?? []), index + 1]);
  });
  const componentGroups = [...groups.values()].filter(group => group.length > 1);
  const groupedIds = new Set(componentGroups.flat());
  const instances = [
    ...objects.flatMap((object, index) => groupedIds.has(index + 1) ? [] : [{ ...object, id: index + 1, members: [] as number[] }]),
    ...componentGroups.map((members, index) => ({ ...objects[members[0] - 1], id: objects.length + index + 1, members }))
  ];
  const archive = await group3mf(objects.every(object => object.meshPrepared)
    ? await serializePrepared3mf(geometries)
    : new Blob(threemf.serialize({ unit: 'millimeter', metadata: true, compress: true }, ...geometries)), componentGroups);
  const modelSettings = `<?xml version="1.0" encoding="UTF-8"?><config>${instances.map(object => {
    const part = object.part;
    const profile = part === 'shell' || part === 'drawer' ? profiles[part] : part==='divider' ? {
      settings:Object.fromEntries(Object.keys(profiles.shell.settings).filter((key) => key in nativeProcesses.profiles.draft.settings).map((key) => [key,nativeProcesses.profiles.draft.settings[key as keyof typeof nativeProcesses.profiles.draft.settings]]))
    } : undefined;
    const overrides = !sharedPart && profile ? Object.entries(profile.settings)
      .filter(([key]) => !key.startsWith('brim_'))
      .map(([key, value]) => `<metadata key="${key}" value="${escapeXml(String(Array.isArray(value) ? value[0] : value))}"/>`).join('') : '';
    const parts = object.members.map(id => `<part id="${id}" subtype="normal_part"><metadata key="name" value="${escapeXml(objects[id - 1].name)}"/><metadata key="extruder" value="${objects[id - 1].extruder ?? 1}"/></part>`).join('');
    return `<object id="${object.id}"><metadata key="name" value="${escapeXml(object.name)}"/><metadata key="extruder" value="${object.extruder ?? 1}"/>${overrides}${parts}</object>`;
  }).join('')}${plan.plates.map((plate, index) =>
    `<plate><metadata key="plater_id" value="${index + 1}"/><metadata key="plater_name" value="${escapeXml(bambuDisplayName(plate.name))}"/><metadata key="locked" value="false"/>${instances.flatMap(object => object.plate === index ? [
      `<model_instance><metadata key="object_id" value="${object.id}"/><metadata key="instance_id" value="0"/><metadata key="identify_id" value="${object.id}"/></model_instance>`] : []).join('')}</plate>`).join('')}</config>`;
  const reader = new ZipReader(new BlobReader(archive));
  const writer = new ZipWriter(new BlobWriter('model/3mf'));
  try {
    for (const entry of await reader.getEntries()) {
      if (entry.directory) continue;
      if (entry.filename === '3D/3dmodel.model') {
        let xml = await entry.getData!(new TextWriter());
        xml = xml.replace(/<metadata\s+name="Application"[^>]*>[\s\S]*?<\/metadata>/g, '');
        xml = xml.replace(/(<model\b[^>]*>)/, '$1<metadata name="Application">BambuStudio-02.06.01.55</metadata><metadata name="Designer">InsertForge</metadata>');
        xml = xml.replace(/<object\b([^>]*?)\bid="(\d+)"([^>]*)>/g, (match, before, id, after) => {
          const object = objects[Number(id) - 1];
          return object ? `<object${before}id="${id}"${after.replace(/\sname="[^"]*"/, '')} name="${escapeXml(object.name)}">` : match;
        });
        await writer.add(entry.filename, new TextReader(xml));
      } else await writer.add(entry.filename, new BlobReader(await entry.getData!(new BlobWriter())));
    }
    await writer.add('Metadata/model_settings.config', new TextReader(modelSettings));
    const config = bambuPlateConfiguration(settings, sharedPart, profiles);
    const extruders = Math.max(1, ...objects.map(object => object.extruder ?? 1));
    const filamentConfig = config as unknown as Record<string, string | string[]>;
    if (extruders > 1) for (const [key, value] of Object.entries(filamentConfig)) {
      if (key.startsWith('filament_') && Array.isArray(value) && value.length === 1)
        filamentConfig[key] = Array(extruders).fill(value[0]);
    }
    // The vendored base has a four-slot purge matrix. Match the actual material
    // count without reducing its default off-diagonal purge volume.
    const purge = config.flush_volumes_matrix.find(value => Number(value) > 0) ?? '280';
    config.flush_volumes_matrix = Array.from({ length: extruders * extruders }, (_, index) => index % (extruders + 1) === 0 ? '0' : purge);
    config.flush_volumes_vector = Array.from({ length: extruders * 2 }, (_, index) => config.flush_volumes_vector[index % 2] ?? '140');
    config.filament_self_index = Array.from({ length: extruders }, (_, index) => String(index + 1));
    if (extruders > 1) {
      // Bambu stores process + one entry per filament + printer in these
      // parallel arrays. Keeping the one-filament size crashes its CLI importer.
      for (const key of ['inherits_group', 'different_settings_to_system'] as const) {
        const values = config[key] as string[] | undefined;
        config[key] = [values?.[0] ?? '', ...Array(extruders).fill(''), values?.at(-1) ?? ''];
      }
      config.filament_settings_id = Array(extruders).fill('Generic PLA');
      config.filament_type = Array(extruders).fill('PLA');
    }
    if (extruders > 1 || plan.process) {
      config.filament_colour = Array.from({ length: extruders }, (_, index) => {
        const color = objects.find(object => object.extruder === index + 1)?.geometry.color;
        return color ? jscad.colors.rgbToHex(color).slice(0, 7).toUpperCase() : '#A8B9C8';
      });
    }
    await writer.add('Metadata/project_settings.config', new TextReader(JSON.stringify(config)));
    await writer.add('Metadata/process_settings_1.config', new TextReader(JSON.stringify(bambuEmbeddedProcess(settings, sharedPart, profiles))));
    if (project) await writer.add('Metadata/insertforge-project.json', new TextReader(JSON.stringify(project, null, 2)));
    return { blob: await writer.close(), filename: `${sanitizeExportName(name)}-all-parts.3mf`,
      plateCount: plan.plates.length, printRuns: plan.plates.reduce((total, plate) => total + (plate.quantity ?? 1), 0), warnings: plan.warnings };
  } finally { await reader.close(); }
}
