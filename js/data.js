/* Loads the static JSON data once and exposes it as D (filled by loadData, read by everything else). */
import { DATA_FILES } from './config.js';

export const D = {};

async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Could not load ${path} (${res.status})`);
  return res.json();
}

export async function loadData() {
  const entries = await Promise.all(
    Object.entries(DATA_FILES).map(async ([key, path]) => [key, await loadJson(path)])
  );
  Object.assign(D, Object.fromEntries(entries));
}
