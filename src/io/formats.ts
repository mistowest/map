import GeoJSON from 'ol/format/GeoJSON.js';
import KML from 'ol/format/KML.js';
import GPX from 'ol/format/GPX.js';
import type Feature from 'ol/Feature.js';
import type Geometry from 'ol/geom/Geometry.js';
import type SimpleGeometry from 'ol/geom/SimpleGeometry.js';
import type VectorSource from 'ol/source/Vector.js';

const geojson = new GeoJSON();
const kml = new KML({ extractStyles: true });
const gpx = new GPX();
const readOptions = { dataProjection: 'EPSG:4326', featureProjection: 'EPSG:3857' } as const;
const writeOptions = { featureProjection: 'EPSG:3857', dataProjection: 'EPSG:4326' } as const;

function parseCsv(text: string): Feature<Geometry>[] {
  const rows = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  if (rows.length < 2) throw new Error('CSV vazio ou sem registros.');
  const parseRow = (line: string): string[] => {
    const out: string[] = []; let value = ''; let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"' && line[i + 1] === '"' && quoted) { value += '"'; i++; }
      else if (char === '"') quoted = !quoted;
      else if (char === ',' && !quoted) { out.push(value); value = ''; }
      else value += char;
    }
    out.push(value);
    return out;
  };
  const headers = parseRow(rows[0]).map((item) => item.trim().toLowerCase());
  const latIndex = headers.findIndex((h) => ['lat', 'latitude', 'y'].includes(h));
  const lonIndex = headers.findIndex((h) => ['lon', 'lng', 'longitude', 'x'].includes(h));
  if (latIndex < 0 || lonIndex < 0) throw new Error('O CSV precisa conter colunas latitude e longitude.');
  return rows.slice(1).filter(Boolean).map((row, index) => {
    const values = parseRow(row);
    const lat = Number(values[latIndex]); const lon = Number(values[lonIndex]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      throw new Error('Coordenadas inválidas na linha ' + (index + 2) + '.');
    }
    const feature = geojson.readFeature({ type: 'Feature', properties: Object.fromEntries(headers.map((h, i) => [h, values[i] ?? ''])), geometry: { type: 'Point', coordinates: [lon, lat] } }, readOptions);
    return feature as Feature<Geometry>;
  });
}

export async function importFile(file: File, source: VectorSource<Feature<Geometry>>): Promise<number> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  const text = await file.text();
  let features: Feature<Geometry>[];
  if (extension === 'csv') features = parseCsv(text);
  else if (extension === 'kml') features = kml.readFeatures(text, readOptions) as Feature<Geometry>[];
  else if (extension === 'gpx') features = gpx.readFeatures(text, readOptions) as Feature<Geometry>[];
  else if (extension === 'geojson' || extension === 'json') {
    features = geojson.readFeatures(JSON.parse(text), readOptions) as Feature<Geometry>[];
  } else throw new Error('Formato não suportado. Use GeoJSON, CSV, KML ou GPX.');
  if (!features.length) throw new Error('O arquivo não contém feições geográficas.');
  source.addFeatures(features);
  return features.length;
}

export function exportGeoJSON(source: VectorSource<Feature<Geometry>>): string {
  return geojson.writeFeatures(source.getFeatures(), writeOptions);
}
export function exportKML(source: VectorSource<Feature<Geometry>>): string {
  return kml.writeFeatures(source.getFeatures(), writeOptions);
}
export function exportGPX(source: VectorSource<Feature<Geometry>>): string {
  const supported = source.getFeatures().filter((feature) => ['Point', 'LineString'].includes(feature.getGeometry()?.getType() ?? ''));
  if (!supported.length) throw new Error('GPX exporta pontos e linhas. Não há feições compatíveis nesta camada.');
  return gpx.writeFeatures(supported, writeOptions);
}
export function exportCsv(source: VectorSource<Feature<Geometry>>): string {
  const features = source.getFeatures();
  const keys = [...new Set(features.flatMap((feature) => Object.keys(feature.getProperties()).filter((key) => key !== feature.getGeometryName())))];
  const quote = (value: unknown) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  const header = ['geometry', 'coordinates', ...keys];
  const rows = features.map((feature) => {
    const geometry = feature.getGeometry();
    const coordinates = geometry ? JSON.stringify((geometry.clone().transform('EPSG:3857', 'EPSG:4326') as SimpleGeometry).getCoordinates()) : '';
    return [geometry?.getType() ?? '', coordinates, ...keys.map((key) => feature.get(key))].map(quote).join(',');
  });
  return [header.map(quote).join(','), ...rows].join('\r\n');
}