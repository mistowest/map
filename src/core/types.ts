import type Feature from 'ol/Feature.js';
import type Geometry from 'ol/geom/Geometry.js';
import type VectorSource from 'ol/source/Vector.js';

export interface AtlasLayer {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  source: VectorSource<Feature<Geometry>>;
}
export interface SerializedLayer {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  geojson: string;
}
export interface AtlasProject {
  schema: 'atlas-project';
  version: 1;
  name: string;
  updatedAt: string;
  layers: SerializedLayer[];
}