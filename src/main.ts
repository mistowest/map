import 'ol/ol.css';
import './style.css';
import Map from 'ol/Map.js';
import View from 'ol/View.js';
import TileLayer from 'ol/layer/Tile.js';
import VectorLayer from 'ol/layer/Vector.js';
import OSM from 'ol/source/OSM.js';
import VectorSource from 'ol/source/Vector.js';
import Draw from 'ol/interaction/Draw.js';
import Circle from 'ol/geom/Circle.js';
import Modify from 'ol/interaction/Modify.js';
import Select from 'ol/interaction/Select.js';
import Snap from 'ol/interaction/Snap.js';
import { click } from 'ol/events/condition.js';
import { fromLonLat, toLonLat } from 'ol/proj.js';
import { fromCircle } from 'ol/geom/Polygon.js';
import { Style, Fill, Stroke, Circle as CircleStyle } from 'ol/style.js';
import type Feature from 'ol/Feature.js';
import type Geometry from 'ol/geom/Geometry.js';
import type { AtlasLayer, AtlasProject } from './core/types';
import { createLayer, deserializeProject, serializeProject } from './core/project';
import { loadProject, saveProject } from './storage/database';
import { importFile, exportGeoJSON, exportKML, exportGPX, exportCsv } from './io/formats';

const root = document.querySelector<HTMLDivElement>('#app');
if (!root) throw new Error('Elemento principal não encontrado.');

root.innerHTML = `
  <header class="topbar">
    <a class="brand" href="./" aria-label="Atlas início"><span class="brand-mark">⌖</span><span><b>ATLAS</b><small>GEOGRAPHIC WORKBENCH</small></span></a>
    <div class="project-name"><span class="status-dot"></span><input id="projectName" value="Meu projeto" aria-label="Nome do projeto"></div>
    <div class="top-actions">
      <button class="button subtle" id="newLayer">＋ Camada</button>
      <button class="button subtle" id="import">Importar</button>
      <button class="button primary" id="save">Salvar</button>
      <button class="button subtle panel-trigger" id="inspectorToggle" aria-controls="rightPanel" aria-expanded="false">Dados</button>
      <button class="icon-button panel-trigger" id="menuToggle" aria-label="Abrir camadas e ferramentas" aria-controls="leftPanel" aria-expanded="false">☷</button>
      <input id="fileInput" type="file" accept=".geojson,.json,.csv,.kml,.gpx,.atlas" multiple hidden>
    </div>
  </header>
  <div class="panel-scrim" id="panelScrim"></div>
  <main class="workspace">
    <aside class="left-panel" id="leftPanel">
      <div class="panel-heading"><div><span class="eyebrow">WORKSPACE</span><h2>Camadas</h2></div><button class="icon-button small" id="addLayer" title="Nova camada">＋</button></div>
      <div class="layer-list" id="layerList"></div>
      <div class="panel-section">
        <div class="section-heading"><span>FERRAMENTAS DE EDIÇÃO</span></div>
        <div class="tool-grid">
          <button class="tool-button active" data-tool="select"><span>↖</span>Selecionar</button>
          <button class="tool-button" data-tool="Point"><span>●</span>Ponto</button>
          <button class="tool-button" data-tool="LineString"><span>／</span>Linha</button>
          <button class="tool-button" data-tool="Polygon"><span>⬠</span>Polígono</button>
          <button class="tool-button" data-tool="Circle"><span>◯</span>Círculo</button>
          <button class="tool-button" data-tool="modify"><span>⌁</span>Vértices</button>
        </div>
        <p class="microcopy">Desenhe diretamente no mapa. Duplo clique finaliza linhas e polígonos. O encaixe em vértices está ativo durante a edição.</p>
      </div>
      <div class="panel-section">
        <div class="section-heading"><span>MAPA-BASE</span><span class="live-label">ONLINE</span></div>
        <select id="basemap" class="select-control"><option value="osm">OpenStreetMap</option><option value="blank">Mapa vazio (offline)</option></select>
        <p class="microcopy">O modo offline mantém edição e projetos disponíveis. Os tiles de mapas externos exigem conexão.</p>
      </div>
      <div class="panel-bottom"><span class="storage-indicator">◉ <span id="storageState">Armazenamento local ativo</span></span><span class="version">ATLAS 0.2</span></div>
    </aside>
    <section class="map-shell">
      <div id="map" class="map" aria-label="Mapa interativo"></div>
      <div class="map-toolbar"><button id="zoomIn" title="Aproximar">＋</button><button id="zoomOut" title="Afastar">−</button><span></span><button id="home" title="Enquadrar dados">⌂</button><button id="locate" title="Minha localização">◎</button></div>
      <div class="map-search"><span>⌕</span><input id="coordinateInput" placeholder="Ir para coordenadas: latitude, longitude"><button id="goCoordinate">Ir</button></div>
      <div class="map-attribution">WGS 84 · EPSG:4326</div>
      <div class="toast" id="toast" role="status"></div>
    </section>
    <aside class="right-panel" id="rightPanel">
      <div class="panel-heading"><div><span class="eyebrow">INSPECTOR</span><h2>Propriedades</h2></div><span class="selection-count" id="selectionCount">0</span></div>
      <div id="inspector" class="inspector empty-inspector"><div class="empty-icon">⌖</div><b>Nenhuma feição selecionada</b><p>Selecione um elemento no mapa para consultar e editar seus atributos.</p></div>
      <div class="panel-section attributes-section"><div class="section-heading"><span>TABELA DE ATRIBUTOS</span><span id="featureCount">0 FEIÇÕES</span></div><div id="attributeTable" class="attribute-table"><div class="empty-table">A tabela será preenchida com as feições da camada ativa.</div></div></div>
      <div class="panel-bottom"><button class="text-button" id="exportGeoJSON">Exportar GeoJSON</button><button class="text-button" id="exportMore">Outros formatos</button></div>
    </aside>
  </main>
  <footer class="statusbar"><span><i class="status-dot"></i><span id="connection">Pronto</span></span><span id="coordinates">Lat — · Lon —</span><span id="zoomLevel">Zoom —</span><span class="status-right">DADOS PROCESSADOS LOCALMENTE</span></footer>
  <div class="dialog-backdrop" id="dialog"><form class="dialog" id="layerForm"><div class="eyebrow">NOVA CAMADA</div><h2>Criar camada</h2><label>Nome<input id="layerName" value="Nova camada" required maxlength="64"></label><label>Cor<input id="layerColor" type="color" value="#8fbd8d"></label><div class="dialog-actions"><button type="button" class="button subtle" id="cancelDialog">Cancelar</button><button class="button primary" type="submit">Criar camada</button></div></form></div>
  <div class="format-menu" id="formatMenu"><button data-format="geojson">GeoJSON</button><button data-format="kml">KML</button><button data-format="gpx">GPX</button><button data-format="csv">CSV (atributos e coordenadas)</button><button data-format="atlas">Projeto Atlas (.atlas)</button></div>
`;

const $ = <T extends HTMLElement>(id: string) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Elemento #${id} não encontrado.`);
  return element as T;
};
const vectorLayers: VectorLayer<VectorSource<Feature<Geometry>>>[] = [];
const layers: AtlasLayer[] = [];
let activeLayerId = '';
let currentTool = 'select';
let drawInteraction: Draw | null = null;
let modifyInteraction: Modify | null = null;
let snapInteraction: Snap | null = null;
let selectedFeature: Feature<Geometry> | null = null;
let autosaveTimer = 0;
let toastTimer = 0;

const osm = new TileLayer({ source: new OSM(), properties: { title: 'OpenStreetMap' } });
const map = new Map({
  target: 'map',
  layers: [osm],
  view: new View({ center: fromLonLat([-51.925, -14.235]), zoom: 4, maxZoom: 20 }),
  controls: []
});

const selectInteraction = new Select({ condition: click, style: () => new Style({
  stroke: new Stroke({ color: '#f5d27b', width: 3 }),
  fill: new Fill({ color: 'rgba(245,210,123,.18)' }),
  image: new CircleStyle({ radius: 8, fill: new Fill({ color: '#f5d27b' }), stroke: new Stroke({ color: '#17221b', width: 2 }) })
}) });
map.addInteraction(selectInteraction);
selectInteraction.on('select', (event) => {
  selectedFeature = (event.selected[0] as Feature<Geometry> | undefined) ?? null;
  renderInspector();
});

function activeLayer(): AtlasLayer {
  const layer = layers.find((item) => item.id === activeLayerId);
  if (!layer) throw new Error('Selecione uma camada primeiro.');
  return layer;
}
function styleFor(color: string): Style {
  return new Style({
    fill: new Fill({ color: color + '30' }),
    stroke: new Stroke({ color, width: 2.5 }),
    image: new CircleStyle({ radius: 6, fill: new Fill({ color }), stroke: new Stroke({ color: '#f0f5ef', width: 1.5 }) })
  });
}
function attachLayer(layer: AtlasLayer): void {
  layers.push(layer);
  const vector = new VectorLayer({ source: layer.source, style: styleFor(layer.color), visible: layer.visible });
  vector.set('atlasLayerId', layer.id);
  vectorLayers.push(vector);
  map.addLayer(vector);
  activeLayerId = layer.id;
  renderLayers();
  renderTable();
  scheduleAutosave();
}
function renderLayers(): void {
  const list = $('layerList');
  list.replaceChildren();
  for (const layer of [...layers].reverse()) {
    const row = document.createElement('div');
    row.className = 'layer-row' + (layer.id === activeLayerId ? ' selected' : '');
    row.innerHTML = `<button class="visibility" aria-label="Alternar visibilidade">${layer.visible ? '◉' : '○'}</button><span class="layer-swatch" style="--layer-color:${layer.color}"></span><button class="layer-name"></button><span class="layer-total">${layer.source.getFeatures().length}</span>`;
    row.querySelector<HTMLButtonElement>('.layer-name')!.textContent = layer.name;
    row.querySelector<HTMLButtonElement>('.layer-name')!.onclick = () => { activeLayerId = layer.id; renderLayers(); renderTable(); activateTool(currentTool); };
    row.querySelector<HTMLButtonElement>('.visibility')!.onclick = () => {
      layer.visible = !layer.visible;
      vectorLayers.find((item) => item.get('atlasLayerId') === layer.id)?.setVisible(layer.visible);
      renderLayers(); scheduleAutosave();
    };
    list.append(row);
  }
}
function renderTable(): void {
  const layer = layers.find((item) => item.id === activeLayerId);
  const table = $('attributeTable');
  table.replaceChildren();
  const features = layer?.source.getFeatures() ?? [];
  $('featureCount').textContent = `${features.length} FEIÇÕES`;
  if (!features.length) { table.innerHTML = '<div class="empty-table">Nenhuma feição nesta camada.</div>'; return; }
  const head = document.createElement('div'); head.className = 'table-head'; head.innerHTML = '<span>#</span><span>Nome / identificador</span><span>Geometria</span>'; table.append(head);
  features.slice(0, 100).forEach((feature, index) => {
    const row = document.createElement('button'); row.className = 'table-row';
    row.innerHTML = `<span>${index + 1}</span><span class="table-feature-name"></span><span>${feature.getGeometry()?.getType() ?? '—'}</span>`;
    const name = feature.get('name') ?? feature.get('Name') ?? feature.get('nome') ?? `Feição ${index + 1}`;
    row.querySelector('.table-feature-name')!.textContent = String(name);
    row.onclick = () => { selectedFeature = feature; selectInteraction.getFeatures().clear(); selectInteraction.getFeatures().push(feature); renderInspector(); const extent = feature.getGeometry()?.getExtent(); if (extent) map.getView().fit(extent, { padding: [100, 100, 100, 100], maxZoom: 17, duration: 350 }); };
    table.append(row);
  });
  if (features.length > 100) { const more = document.createElement('div'); more.className = 'table-foot'; more.textContent = `Exibindo 100 de ${features.length} feições. A exportação inclui todas.`; table.append(more); }
}
function renderInspector(): void {
  const panel = $('inspector');
  $('selectionCount').textContent = selectedFeature ? '1' : '0';
  if (!selectedFeature) { panel.className = 'inspector empty-inspector'; panel.innerHTML = '<div class="empty-icon">⌖</div><b>Nenhuma feição selecionada</b><p>Selecione um elemento no mapa para consultar e editar seus atributos.</p>'; return; }
  panel.className = 'inspector';
  const geometry = selectedFeature.getGeometry();
  const properties = selectedFeature.getProperties();
  const rows = Object.entries(properties).filter(([key]) => key !== selectedFeature!.getGeometryName());
  panel.innerHTML = `<div class="geometry-chip">${geometry?.getType() ?? 'Geometria desconhecida'}</div><label class="field-label">Atributos</label><div class="property-list"></div><div class="inspector-actions"><button class="button subtle" id="addProperty">＋ Atributo</button><button class="button danger" id="deleteFeature">Excluir feição</button></div>`;
  const propertyList = panel.querySelector('.property-list')!;
  rows.forEach(([key, value]) => {
    const field = document.createElement('label'); field.className = 'property-field';
    const keyInput = document.createElement('span'); keyInput.textContent = key;
    const valueInput = document.createElement('input'); valueInput.value = typeof value === 'string' ? value : JSON.stringify(value);
    valueInput.setAttribute('aria-label', key);
    valueInput.onchange = () => { selectedFeature?.set(key, valueInput.value); scheduleAutosave(); renderTable(); };
    field.append(keyInput, valueInput); propertyList.append(field);
  });
  $('addProperty').onclick = () => {
    const key = window.prompt('Nome do atributo:');
    if (!key?.trim() || key === selectedFeature?.getGeometryName()) return;
    selectedFeature?.set(key.trim(), '');
    renderInspector(); scheduleAutosave();
  };
  $('deleteFeature').onclick = () => {
    if (!selectedFeature) return;
    for (const layer of layers) if (layer.source.hasFeature(selectedFeature)) layer.source.removeFeature(selectedFeature);
    selectInteraction.getFeatures().clear(); selectedFeature = null; renderInspector(); renderLayers(); renderTable(); scheduleAutosave();
  };
}
function showToast(message: string, error = false): void {
  const toast = $('toast'); toast.textContent = message; toast.classList.toggle('error', error); toast.classList.add('visible');
  window.clearTimeout(toastTimer); toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 3200);
}
function scheduleAutosave(): void {
  window.clearTimeout(autosaveTimer);
  autosaveTimer = window.setTimeout(async () => {
    try { await saveProject(serializeProject(layers, ($('projectName') as HTMLInputElement).value)); $('storageState').textContent = 'Salvo localmente'; }
    catch { $('storageState').textContent = 'Falha no armazenamento'; showToast('Não foi possível salvar no armazenamento local.', true); }
  }, 450);
}
function activateTool(tool: string): void {
  if (drawInteraction) map.removeInteraction(drawInteraction);
  if (modifyInteraction) map.removeInteraction(modifyInteraction);
  if (snapInteraction) map.removeInteraction(snapInteraction);
  drawInteraction = null; modifyInteraction = null; snapInteraction = null;
  currentTool = tool;
  document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((button) => button.classList.toggle('active', button.dataset.tool === tool));
  selectInteraction.setActive(tool === 'select' || tool === 'modify');
  const layer = layers.find((item) => item.id === activeLayerId);
  if (!layer) return;
  if (tool === 'modify') {
    modifyInteraction = new Modify({ source: layer.source });
    snapInteraction = new Snap({ source: layer.source });
    map.addInteraction(modifyInteraction); map.addInteraction(snapInteraction);
  } else if (['Point', 'LineString', 'Polygon', 'Circle'].includes(tool)) {
    drawInteraction = new Draw({ source: layer.source, type: tool as 'Point' | 'LineString' | 'Polygon' | 'Circle' });
    drawInteraction.on('drawend', (event) => {
      const feature = event.feature as Feature<Geometry>;
      if (tool === 'Circle' && feature.getGeometry()?.getType() === 'Circle') {
        const circle = feature.getGeometry();
        if (circle instanceof Circle) feature.setGeometry(fromCircle(circle, 64));
      }
      feature.set('name', `${tool === 'Point' ? 'Ponto' : tool === 'LineString' ? 'Linha' : tool === 'Polygon' ? 'Área' : 'Círculo'} ${layer.source.getFeatures().length}`);
      renderLayers(); renderTable(); scheduleAutosave();
    });
    map.addInteraction(drawInteraction);
    snapInteraction = new Snap({ source: layer.source }); map.addInteraction(snapInteraction);
  }
}
document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((button) => button.onclick = () => activateTool(button.dataset.tool ?? 'select'));
function download(filename: string, content: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportActive(format: string): void {
  const layer = activeLayer();
  const filename = layer.name.toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
  if (format === 'atlas') download('projeto.atlas', JSON.stringify(serializeProject(layers, ($('projectName') as HTMLInputElement).value), null, 2), 'application/json');
  else if (format === 'geojson') download(filename + '.geojson', exportGeoJSON(layer.source), 'application/geo+json');
  else if (format === 'kml') download(filename + '.kml', exportKML(layer.source), 'application/vnd.google-earth.kml+xml');
  else if (format === 'gpx') download(filename + '.gpx', exportGPX(layer.source), 'application/gpx+xml');
  else if (format === 'csv') download(filename + '.csv', exportCsv(layer.source), 'text/csv;charset=utf-8');
  showToast('Exportação concluída: ' + format.toUpperCase());
}
$('exportGeoJSON').onclick = () => exportActive('geojson');
$('exportMore').onclick = () => $('formatMenu').classList.toggle('open');
$('formatMenu').querySelectorAll<HTMLButtonElement>('button').forEach((button) => button.onclick = () => { exportActive(button.dataset.format ?? 'geojson'); $('formatMenu').classList.remove('open'); });
$('import').onclick = () => $('fileInput').click();
$('fileInput').onchange = async () => {
  const files = ($('fileInput') as HTMLInputElement).files;
  if (!files?.length) return;
  for (const file of Array.from(files)) {
    try {
      if (file.name.toLowerCase().endsWith('.atlas')) {
        const project = JSON.parse(await file.text()) as AtlasProject;
        const restored = deserializeProject(project);
        for (const old of [...layers]) removeLayer(old.id);
        restored.forEach(attachLayer);
        ($('projectName') as HTMLInputElement).value = project.name;
        showToast('Projeto Atlas carregado.');
      } else {
        const layer = activeLayer();
        const count = await importFile(file, layer.source);
        showToast(`${count} feições importadas de ${file.name}.`);
        renderLayers(); renderTable(); scheduleAutosave();
        const extent = layer.source.getExtent();
        if (extent && extent.every(Number.isFinite)) map.getView().fit(extent, { padding: [70, 70, 70, 70], maxZoom: 16, duration: 300 });
      }
    } catch (error) { showToast(error instanceof Error ? error.message : 'Falha ao importar arquivo.', true); }
  }
  ($('fileInput') as HTMLInputElement).value = '';
};
function removeLayer(id: string): void {
  const index = layers.findIndex((layer) => layer.id === id);
  if (index < 0) return;
  const vectorIndex = vectorLayers.findIndex((layer) => layer.get('atlasLayerId') === id);
  if (vectorIndex >= 0) { map.removeLayer(vectorLayers[vectorIndex]); vectorLayers.splice(vectorIndex, 1); }
  layers.splice(index, 1);
  if (activeLayerId === id) activeLayerId = layers.at(-1)?.id ?? '';
  renderLayers(); renderTable();
}
function openLayerDialog(): void { $('dialog').classList.add('open'); $('layerName').focus(); }
$('newLayer').onclick = openLayerDialog; $('addLayer').onclick = openLayerDialog;
$('cancelDialog').onclick = () => $('dialog').classList.remove('open');
$('dialog').onclick = (event) => { if (event.target === $('dialog')) $('dialog').classList.remove('open'); };
$('layerForm').onsubmit = (event) => {
  event.preventDefault();
  const layer = createLayer(($('layerName') as HTMLInputElement).value.trim() || 'Nova camada', ($('layerColor') as HTMLInputElement).value);
  attachLayer(layer); $('dialog').classList.remove('open'); activateTool('select'); showToast('Camada criada.');
};
$('save').onclick = async () => {
  try {
    const project = serializeProject(layers, ($('projectName') as HTMLInputElement).value);
    await saveProject(project);
    download('atlas-project.atlas', JSON.stringify(project, null, 2), 'application/json');
    showToast('Projeto salvo no navegador e exportado.');
  } catch { showToast('Falha ao salvar o projeto.', true); }
};
$('zoomIn').onclick = () => map.getView().animate({ zoom: (map.getView().getZoom() ?? 4) + 1, duration: 180 });
$('zoomOut').onclick = () => map.getView().animate({ zoom: (map.getView().getZoom() ?? 4) - 1, duration: 180 });
$('home').onclick = () => {
  const extents = layers.filter((layer) => layer.source.getFeatures().length).map((layer) => layer.source.getExtent()).filter((extent): extent is import('ol/extent.js').Extent => extent !== null);
  if (!extents.length) map.getView().animate({ center: fromLonLat([-51.925, -14.235]), zoom: 4, duration: 300 });
  else {
    const extent = extents.reduce((acc, value) => [Math.min(acc[0], value[0]), Math.min(acc[1], value[1]), Math.max(acc[2], value[2]), Math.max(acc[3], value[3])] as import('ol/extent.js').Extent);
    map.getView().fit(extent, { padding: [80, 80, 80, 80], maxZoom: 15, duration: 350 });
  }
};
$('locate').onclick = () => {
  if (!navigator.geolocation) { showToast('Geolocalização não disponível neste navegador.', true); return; }
  navigator.geolocation.getCurrentPosition((position) => {
    map.getView().animate({ center: fromLonLat([position.coords.longitude, position.coords.latitude]), zoom: 15, duration: 350 });
    showToast('Localização encontrada.');
  }, () => showToast('Não foi possível obter sua localização.', true), { enableHighAccuracy: true, timeout: 12000 });
};
$('basemap').onchange = () => {
  const selected = ($('basemap') as HTMLSelectElement).value;
  osm.setVisible(selected === 'osm');
  $('connection').textContent = selected === 'blank' ? 'Modo offline — mapa vazio' : 'Mapa-base online';
};
$('goCoordinate').onclick = () => {
  const value = ($('coordinateInput') as HTMLInputElement).value.trim();
  const parts = value.split(/[;,\s]+/).map(Number);
  if (parts.length < 2 || !parts.every(Number.isFinite) || Math.abs(parts[0]) > 90 || Math.abs(parts[1]) > 180) { showToast('Informe latitude e longitude válidas.', true); return; }
  map.getView().animate({ center: fromLonLat([parts[1], parts[0]]), zoom: 14, duration: 350 });
};
$('coordinateInput').addEventListener('keydown', (event) => { if (event.key === 'Enter') $('goCoordinate').click(); });
function closeMobilePanels(): void {
  $('leftPanel').classList.remove('open');
  $('rightPanel').classList.remove('open');
  $('panelScrim').classList.remove('open');
  $('menuToggle').setAttribute('aria-expanded', 'false');
  $('inspectorToggle').setAttribute('aria-expanded', 'false');
}
$('menuToggle').onclick = () => {
  const opening = !$('leftPanel').classList.contains('open');
  closeMobilePanels();
  if (opening) { $('leftPanel').classList.add('open'); $('panelScrim').classList.add('open'); $('menuToggle').setAttribute('aria-expanded', 'true'); }
};
$('inspectorToggle').onclick = () => {
  const opening = !$('rightPanel').classList.contains('open');
  closeMobilePanels();
  if (opening) { $('rightPanel').classList.add('open'); $('panelScrim').classList.add('open'); $('inspectorToggle').setAttribute('aria-expanded', 'true'); }
};
$('panelScrim').onclick = closeMobilePanels;
window.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMobilePanels(); });
window.matchMedia('(min-width: 781px)').addEventListener('change', (event) => { if (event.matches) closeMobilePanels(); });
map.on('pointermove', (event) => {
  const coordinate = toLonLat(event.coordinate);
  $('coordinates').textContent = `Lat ${coordinate[1].toFixed(5)} · Lon ${coordinate[0].toFixed(5)}`;
});
map.getView().on('change:resolution', () => $('zoomLevel').textContent = 'Zoom ' + (map.getView().getZoom() ?? 0).toFixed(1));

async function initialize(): Promise<void> {
  try {
    const saved = await loadProject();
    if (saved) {
      ($('projectName') as HTMLInputElement).value = saved.name;
      deserializeProject(saved).forEach(attachLayer);
      showToast('Projeto local recuperado.');
    }
  } catch { showToast('O armazenamento local não pôde ser recuperado.', true); }
  if (!layers.length) attachLayer(createLayer('Anotações'));
  activateTool('select');
  map.updateSize();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => $('connection').textContent = 'Offline não disponível');
  }
}
void initialize();
