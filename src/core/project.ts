import GeoJSON from 'ol/format/GeoJSON.js';
import VectorSource from 'ol/source/Vector.js';
import type Feature from 'ol/Feature.js';
import type Geometry from 'ol/geom/Geometry.js';
import type { AtlasLayer, AtlasProject, SerializedLayer } from './types';
import { exportGeoJSON } from '../io/formats';

const reader = new GeoJSON();
export function createLayer(name: string, color = '#8fbd8d', id: string = crypto.randomUUID()): AtlasLayer {
  return { id, name, color, visible: true, source: new VectorSource<Feature<Geometry>>() };
}
export function serializeProject(layers: AtlasLayer[], name = 'Meu projeto'): AtlasProject {
  const serialized: SerializedLayer[] = layers.map((layer) => ({
    id: layer.id, name: layer.name, color: layer.color, visible: layer.visible, geojson: exportGeoJSON(layer.source)
  }));
  return { schema: 'atlas-project', version: 1, name, updatedAt: new Date().toISOString(), layers: serialized };
}
export function deserializeProject(project: AtlasProject): AtlasLayer[] {
  if (project.schema !== 'atlas-project' || project.version !== 1 || !Array.isArray(project.layers)) {
    throw new Error('Versão ou estrutura do projeto Atlas inválida.');
  }
  return project.layers.map((item) => {
    const layer = createLayer(item.name, item.color, item.id);
    const features = reader.readFeatures(JSON.parse(item.geojson), { dataProjection: 'EPSG:4326', featureProjection: 'EPSG:3857' });
    layer.source.addFeatures(features as Feature<Geometry>[]);
    layer.visible = item.visible;
    return layer;
  });
}