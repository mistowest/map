# Atlas — Web GIS

Atlas is a lightweight, client-side geographic information system (GIS) designed to run as a static website on GitHub Pages.

## Features

- Interactive map powered by Leaflet.
- OpenStreetMap, Carto Light, Carto Dark and Esri World Imagery basemaps.
- Place and address search using the public Nominatim service.
- Browser geolocation (requires HTTPS and user permission).
- Add point features by clicking the map.
- Measure multi-segment distances.
- Import and export GeoJSON (Feature, FeatureCollection and supported geometries).
- Inspect feature properties in map popups.
- Responsive interface for desktop and mobile.
- No application backend, account, API key or build step.

## Deploy to GitHub Pages

The repository includes a GitHub Actions workflow at `.github/workflows/pages.yml`.

1. Open **Settings → Pages** in the repository.
2. Set **Build and deployment → Source** to **GitHub Actions**.
3. Push to the `main` branch. The workflow publishes the static site.
4. After the first successful deployment, open the Pages settings to find the published URL.

### Custom domain

1. Add the domain in **Settings → Pages → Custom domain**.
2. Configure the DNS records at your domain provider as described by GitHub:
   - For an apex domain, use the GitHub Pages A/AAAA records.
   - For a subdomain, create a CNAME pointing to `mistowest.github.io`.
3. Wait for DNS verification, then enable **Enforce HTTPS**.

Do not commit a `CNAME` file until the final domain has been chosen.

## Run locally

No package manager is required. Serve the repository root with any static HTTP server, for example:

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Data and privacy

- GeoJSON files are parsed in the browser and are not uploaded by Atlas.
- Imported features and newly created points exist only in the current page session. Export them before closing or reloading the page.
- Basemap tiles are requested from the selected tile provider.
- Address search sends the entered query to OpenStreetMap's Nominatim service. Its public endpoint has a usage policy and rate limits.
- Browser geolocation is requested only after the user activates the location tool.

## Supported formats

Atlas currently imports and exports GeoJSON. Convert Shapefile, GeoPackage, KML or other GIS formats to GeoJSON before importing them.

## Technologies

- HTML, CSS and vanilla JavaScript
- [Leaflet](https://leafletjs.com/)
- [OpenStreetMap](https://www.openstreetmap.org/)
- [Nominatim](https://nominatim.org/)
- Carto basemaps and Esri World Imagery

## License

Choose and add a project license before distributing the project.
