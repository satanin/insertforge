import jscad from '@jscad/modeling';
import { BlobReader, BlobWriter, TextReader, ZipReader, ZipWriter } from '@zip.js/zip.js';
import { buildShelfPlatesExport } from './exportShelfProject';
import type { createTubeFitSample } from '$lib/models/gameMatTubeFitSample';

export async function exportTubeFitSample(sample: Awaited<ReturnType<typeof createTubeFitSample>>) {
  const { params } = sample, gap = 6, margin = params.margin;
  const settings = { bedWidth: params.bedWidth, bedDepth: params.bedDepth, buildHeight: params.buildHeight,
    margin, split: false, jointClearance: 0.15, bambuBrimWidth: Math.max(0, Math.min(5, margin - 0.2)) };
  const widths = sample.pieces.slice(0, 3).map(piece => {
    const [low, high] = jscad.measurements.measureBoundingBox(piece.geometry); return high[0] - low[0];
  });
  let cursor = (params.bedWidth - widths.reduce((sum, width) => sum + width, 0) - gap * 2) / 2;
  const mechanical = sample.pieces.slice(0, 3).map(piece => {
    const [low, high] = jscad.measurements.measureBoundingBox(piece.geometry);
    const geometry = jscad.transforms.translate([cursor - low[0], params.bedDepth / 2 - (low[1] + high[1]) / 2, 0], piece.geometry);
    cursor += high[0] - low[0] + gap;
    return { name: piece.name, geometry, meshPrepared: true, extruder: 1 };
  });
  const plateLabel = sample.pieces[3];
  const label = [plateLabel.geometry, plateLabel.text!].map((geometry, index) => ({
    name: index ? 'AB text - colour 2' : 'AB label - colour 1',
    geometry: jscad.transforms.translate([params.bedWidth / 2, params.bedDepth / 2, 0], geometry),
    meshPrepared: true, groupKey: 'fit-label', extruder: index + 1
  }));
  const plates = [{ name: '1 - Mechanical fit - single colour', pieces: mechanical }, { name: '2 - AB label - two colours', pieces: label }];
  for (const plate of plates) for (const piece of plate.pieces) {
    const [low, high] = jscad.measurements.measureBoundingBox(piece.geometry);
    if (low[0] < margin - 1e-6 || low[1] < margin - 1e-6 || low[2] < -1e-6 ||
      high[0] > params.bedWidth - margin + 1e-6 || high[1] > params.bedDepth - margin + 1e-6 || high[2] > params.buildHeight + 1e-6)
      throw new Error('The unchanged sample does not fit the source printer. Use a larger bed, not a scaled thread.');
  }
  const metadata = { kind: 'game-mat-tube-fit-sample', originalSource: sample.source, sampleParams: params, engagement: sample.engagement,
    note: 'Cropped original interfaces, 1.5 turns only. Does not validate full thread engagement or tube strength.',
    pieces: sample.pieces.map(piece => ({ name: piece.name,
      bounds: jscad.measurements.measureBoundingBox(piece.geometry),
      volume: jscad.measurements.measureVolume(piece.geometry) + (piece.text ? jscad.measurements.measureVolume(piece.text) : 0) })) };
  // This is a sample, not the editable full tube. Never embed it under the
  // canonical insertforge-project.json filename used to reopen full projects.
  const result = await buildShelfPlatesExport({ plates, warnings: [] }, settings, 'Tube fit sample');
  const reader = new ZipReader(new BlobReader(result.blob)), writer = new ZipWriter(new BlobWriter('model/3mf'));
  try {
    for (const entry of await reader.getEntries()) if (!entry.directory) await writer.add(entry.filename, new BlobReader(await entry.getData!(new BlobWriter())));
    await writer.add('Metadata/insertforge-fit-sample.json', new TextReader(JSON.stringify(metadata, null, 2)));
    return { blob: await writer.close(), metadata, plates };
  } finally { await reader.close(); }
}
