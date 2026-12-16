import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import { BlobWriter, TextReader, ZipWriter } from '@zip.js/zip.js';

/** Preserve already conforming triangle meshes exactly. The general JSCAD
 * serializer always snaps and repairs T-junctions, which is unnecessary and
 * expensive for directly generated meshes. Callers must still use group3mf. */
export async function serializePrepared3mf(geometries: Geom3[]): Promise<Blob> {
  const colored = geometries.some(geometry => geometry.color);
  const materials = colored ? `<basematerials id="0">${geometries.map((geometry, index) => {
    const color = jscad.colors.rgbToHex(geometry.color ?? [0.8, 0.8, 0.8, 1]).toUpperCase();
    return `<base name="Material ${index + 1}" displaycolor="${color}"/>`;
  }).join('')}</basematerials>` : '';
  const resources = geometries.map((geometry, index) => {
    const indices = new Map<string, number>(), vertices: string[] = [], triangles: string[] = [];
    for (const polygon of jscad.geometries.geom3.toPolygons(geometry)) {
      if (polygon.vertices.length !== 3) throw new Error('Prepared 3MF meshes must contain only triangles.');
      const ids = polygon.vertices.map(vertex => {
        if (vertex.some(n => !Number.isFinite(n))) throw new Error('Invalid 3MF vertex.');
        const key = vertex.join(',');
        let id = indices.get(key);
        if (id === undefined) {
          id = vertices.length; indices.set(key, id);
          vertices.push(`<vertex x="${vertex[0]}" y="${vertex[1]}" z="${vertex[2]}"/>`);
        }
        return id;
      });
      triangles.push(`<triangle v1="${ids[0]}" v2="${ids[1]}" v3="${ids[2]}"/>`);
    }
    return `<object id="${index + 1}" type="model"${colored ? ` pid="0" pindex="${index}"` : ''}><mesh><vertices>${vertices.join('')}</vertices><triangles>${triangles.join('')}</triangles></mesh></object>`;
  }).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>${materials}${resources}</resources><build>${geometries.map((_, index) => `<item objectid="${index + 1}"/>`).join('')}</build></model>`;
  const zip = new ZipWriter(new BlobWriter('model/3mf'));
  await zip.add('[Content_Types].xml', new TextReader('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'));
  await zip.add('_rels/.rels', new TextReader('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'));
  await zip.add('3D/3dmodel.model', new TextReader(xml));
  return zip.close();
}
