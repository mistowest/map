import type { AtlasProject } from '../core/types';

const DB_NAME = 'atlas-local';
const STORE = 'projects';
const VERSION = 1;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Falha ao abrir IndexedDB.'));
  });
}

export async function saveProject(project: AtlasProject): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({ id: 'current', project });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Falha ao salvar projeto.'));
    tx.onabort = () => reject(tx.error ?? new Error('Salvamento cancelado.'));
  });
  db.close();
}

export async function loadProject(): Promise<AtlasProject | null> {
  const db = await openDatabase();
  const value = await new Promise<{ project: AtlasProject } | undefined>((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).get('current');
    request.onsuccess = () => resolve(request.result as { project: AtlasProject } | undefined);
    request.onerror = () => reject(request.error ?? new Error('Falha ao recuperar projeto.'));
  });
  db.close();
  return value?.project ?? null;
}