# Atlas — Geographic Workbench

Atlas is a browser-based GIS workbench for creating, editing, organizing and exchanging geospatial data. It is designed for static hosting (GitHub Pages) and local-first projects: project data is processed in the browser and persisted in IndexedDB.

## Current implementation

- OpenLayers map engine with OpenStreetMap and a blank offline canvas.
- Layer management with visibility, color and active-layer selection.
- Draw points, lines, polygons and circles (circles are normalized to polygons for interoperable export).
- Select features, edit attributes and modify vertices with snapping.
- Attribute table and feature inspector.
- Import GeoJSON, CSV (latitude/longitude columns), KML and GPX.
- Export GeoJSON, KML, GPX and CSV.
- Save and restore the current project in IndexedDB.
- Portable `.atlas` project export/import.
- Service Worker application-shell caching for repeat visits without a connection.
- Responsive dark interface.

## Local development

Requires Node.js 22 or newer.

```bash
npm install
npm run dev
```

Run validation and production build:

```bash
npm test
npm run build
npm run preview
```

## GitHub Pages deployment

The Pages workflow builds the Vite application and deploys the `dist/` directory. In repository **Settings → Pages**, select **GitHub Actions** as the deployment source. Pushes to `main` trigger deployment.

The Vite base path is relative, so the application supports both the default project URL and a custom domain.

## Offline behavior

- The application shell and versioned static assets are cached by the Service Worker after the first successful visit.
- Projects and edits are stored locally in IndexedDB.
- Import, editing, project recovery and export do not require a server.
- The **Mapa vazio (offline)** basemap provides a neutral editing canvas when there is no connection.
- OpenStreetMap tiles, address search and geolocation services are external capabilities and are not guaranteed offline.
- Offline tile-region packages are not implemented yet. Do not assume that previously viewed tiles are available offline.

## Coordinate reference system

The current internal map view uses Web Mercator (EPSG:3857). GeoJSON, CSV latitude/longitude, KML and GPX are read and written using WGS 84 (EPSG:4326). Explicit source-CRS selection and transformation for projected datasets are planned; do not import projected coordinates as if they were longitude/latitude.

## Current format limitations

- CSV import currently expects a header containing latitude/longitude (or x/y) columns and creates point features.
- CSV export writes geometry type, coordinate arrays and feature attributes.
- GPX export includes point and line features; polygon geometries are not part of GPX output.
- Shapefile and GeoPackage are planned, not yet supported.
- The attribute table currently displays the first 100 rows for responsiveness; export includes all features.
- Large projects should be tested on the target browser/device. The medium-volume target is 1,000–50,000 features, not a benchmark guarantee.

## Architecture

- TypeScript + Vite
- OpenLayers for map rendering, vector sources and editing interactions
- IndexedDB for local project persistence
- GeoJSON as the normalized interchange representation
- KML / GPX format readers and writers from OpenLayers

The domain model is kept separate from the map UI so format adapters, analysis tools and storage can evolve without tying project files to the rendering engine.

## Privacy

Imported data and project edits are not uploaded by Atlas. Basemap tiles and any future external geocoding providers receive network requests when used. The Service Worker caches same-origin application assets only; it does not cache third-party tiles.

## License

Choose and add a project license before distributing the project.
