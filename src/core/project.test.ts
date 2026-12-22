import { describe, expect, it } from 'vitest';
import { deserializeProject, serializeProject, createLayer } from './project';
import GeoJSON from 'ol/format/GeoJSON.js';

describe('Atlas project serialization', () => {
  it('round-trips point, line and polygon features', () => {
    const layer = createLayer('Test');
    const format = new GeoJSON();
    layer.source.addFeatures(format.readFeatures({
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { name: 'Ponto' }, geometry: { type: 'Point', coordinates: [-56, -15] } },
        { type: 'Feature', properties: { name: 'Linha' }, geometry: { type: 'LineString', coordinates: [[-56, -15], [-55, -14]] } },
        { type: 'Feature', properties: { name: 'Área' }, geometry: { type: 'Polygon', coordinates: [[[-56, -15], [-55, -15], [-55, -14], [-56, -15]]] } }
      ]
    }, { dataProjection: 'EPSG:4326', featureProjection: 'EPSG:3857' }));
    const project = serializeProject([layer], 'Teste');
    const restored = deserializeProject(project);
    expect(restored).toHaveLength(1);
    expect(restored[0].source.getFeatures()).toHaveLength(3);
    expect(restored[0].source.getFeatures().map((feature) => feature.getGeometry()?.getType())).toEqual(['Point', 'LineString', 'Polygon']);
  });
});