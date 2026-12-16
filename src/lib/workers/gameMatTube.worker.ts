import jscad from '@jscad/modeling';
import { BlobReader, BlobWriter, ZipWriter } from '@zip.js/zip.js';
import { group3mf } from '$lib/utils/group3mf';
import { createGameMatTubeParts } from '$lib/models/gameMatTubeGeometry';
import { gameMatTubePrintPose, layoutGameMatTubePrint, planGameMatTube, type GameMatTube } from '$lib/models/gameMatTube';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import type { Project } from '$lib/types/project';
import { buildGameMatTubeExport } from '$lib/utils/exportGameMatTube';
import { serializePrepared3mf } from '$lib/utils/serializePrepared3mf';
import { serializePreparedStl } from '$lib/utils/serializePreparedStl';
import { createReferenceJscadTubeParts, printableTubeLabelParts, originalAssembledLabelJscad, originalTubeJscadPart } from '$lib/models/gameMatTubeJscad';

let cached: { id: number; params: GameMatTube; parts: Geom3[]; assembledLabel?: Geom3; labelText?: Geom3; assembledText?: Geom3; project: Project } | null = null;
function sendGeometry(snapshot: NonNullable<typeof cached>) {
  const { project, ...geometry } = snapshot;
  self.postMessage({ type: 'geometry', ...geometry });
}
const solidKey = (params: GameMatTube) => {
  const { bedWidth, bedDepth, margin, ...geometry } = params;
  return JSON.stringify(geometry);
};
let latestGeneration = 0;
const tubeSectionKey = (params: GameMatTube) => {
  const { labelText, labelTextHeight, labelTextDepth, labelTextMode, labelTextColor, labelColor, labelAutoLength, ...sections } = params;
  return solidKey(sections);
};
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'generate') {
      const params: GameMatTube = data.params;
      latestGeneration = data.id;
      if (params.version === 2) throw new Error('This document used the earlier OpenSCAD runtime. Choose Use JSCAD with these parameters to preserve its settings and back up the original document.');
      planGameMatTube(params);
      if (cached && solidKey(cached.params) === solidKey(params)) {
        cached = { ...cached, id: data.id, params, project: data.project };
        sendGeometry(cached);
        return;
      }
      if (cached && params.version === 4 && tubeSectionKey(cached.params) === tubeSectionKey(params)) {
        const snapshot = cached, plan = planGameMatTube(params), parts = [...snapshot.parts];
        let assembledLabel: Geom3 | undefined, labelText: Geom3 | undefined, assembledText: Geom3 | undefined;
        if (plan.label) {
          if (planGameMatTube(snapshot.params).label?.slotLength !== plan.label.slotLength) {
            self.postMessage({ type: 'progress', id: data.id, message: 'Updating automatic label slot' });
            parts[plan.count - 1] = await originalTubeJscadPart(params, plan.count - 1);
          }
          self.postMessage({ type: 'progress', id: data.id, message: 'Updating label text' });
          const label = await printableTubeLabelParts(params);
          parts[plan.count] = label.body; labelText = label.text;
          assembledLabel = originalAssembledLabelJscad(params, parts[plan.count]);
          assembledText = labelText ? originalAssembledLabelJscad(params, labelText) : undefined;
        }
        if (latestGeneration !== data.id) return;
        cached = { id: data.id, params, parts, assembledLabel, labelText, assembledText, project: data.project };
        sendGeometry(cached);
        return;
      }
      const original = params.version >= 3 ? await createReferenceJscadTubeParts(params, {
        progress: message => self.postMessage({ type: 'progress', id: data.id, message }),
        cancelled: () => latestGeneration !== data.id
      }) : null;
      if (latestGeneration !== data.id) return;
      if (params.version >= 3 && !original) return;
      const parts = original?.parts ?? createGameMatTubeParts(params);
      cached = { id: data.id, params, parts, assembledLabel: original?.assembledLabel, labelText: original?.labelText, assembledText: original?.assembledText, project: data.project };
      sendGeometry(cached);
    } else if (data.type === 'export' || data.type === 'export-all' || data.type === 'export-plates') {
      if (!cached || cached.id !== data.id) throw new Error('Generate the current tube before exporting.');
      const snapshot = cached;
      if (data.type === 'export-plates') {
        const result = await buildGameMatTubeExport(snapshot.params, snapshot.parts, snapshot.project, snapshot.labelText);
        const buffer = await result.blob.arrayBuffer();
        self.postMessage({ type: 'export', id: data.id, index: 'all', format: '3mf', filename: result.filename, buffer }, { transfer: [buffer] });
        return;
      }
      const plan = planGameMatTube(snapshot.params);
      const placements = layoutGameMatTubePrint(snapshot.params).flat();
      const printable = (index: number, geometry = snapshot.parts[index]) => {
        const pose = gameMatTubePrintPose(index, plan.count, plan.parts[index].height);
        return jscad.transforms.rotateZ(placements.find(part => part.index === index)?.rotationZ ?? 0,
          jscad.transforms.translate([0, 0, pose.z], jscad.transforms.rotateX(pose.rotationX, geometry)));
      };
      if (data.type === 'export-all') {
        const zip = new ZipWriter(new BlobWriter('application/zip'));
        for (const part of plan.parts) {
          const blob = new Blob([serializePreparedStl(printable(part.index))]);
          await zip.add(`${part.index + 1}-${part.name.toLowerCase().replaceAll(' ', '-')}.stl`, new BlobReader(blob));
        }
        if (snapshot.labelText) await zip.add(`${plan.count + 1}-label-text.stl`, new BlobReader(new Blob([serializePreparedStl(printable(plan.count, snapshot.labelText))])));
        const buffer = await (await zip.close()).arrayBuffer();
        self.postMessage({ type: 'export', id: data.id, index: 'all', format: 'zip', buffer }, { transfer: [buffer] });
        return;
      }
      const index: number = data.index;
      if (!Number.isInteger(index) || !cached.parts[index]) throw new Error('Invalid section.');
      const solid = printable(index);
      const text = index === plan.count && snapshot.labelText ? printable(index, snapshot.labelText) : undefined;
      const blob = data.format === '3mf'
        ? await group3mf(await serializePrepared3mf(text ? [solid, text] : [solid]), text ? [[1, 2]] : [])
        : new Blob([serializePreparedStl(solid)], { type: 'application/octet-stream' });
      const buffer = await blob.arrayBuffer();
      self.postMessage({ type: 'export', id: data.id, index, format: data.format, buffer }, { transfer: [buffer] });
    }
  } catch (error) {
    self.postMessage({ type: 'error', id: data.id, error: error instanceof Error ? error.message : String(error) });
  }
};
