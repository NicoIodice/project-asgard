#!/usr/bin/env node
/* Downloads the start/end photo of every exercise into assets/exercises/<id>/{start,end}.jpg
   (run: node scripts/fetch-images.mjs). Skips files that already exist.
   Source: free-exercise-db (https://github.com/yuhonas/free-exercise-db), released under the Unlicense (public domain).
   data/exercises.json maps each exercise to its dataset id in "imgSrc". */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises';
const exercises = JSON.parse(fs.readFileSync(path.join(root, 'data/exercises.json'), 'utf8'));

let got = 0, skipped = 0, failed = 0;
for (const [id, e] of Object.entries(exercises)) {
  if (!e.imgSrc || !e.images) continue;
  for (let i = 0; i < e.images.length; i++) {
    const dest = path.join(root, e.images[i]);
    if (fs.existsSync(dest)) { skipped++; continue; }
    const res = await fetch(`${BASE}/${e.imgSrc}/${i}.jpg`);
    if (!res.ok) { console.error(`FAILED ${id} #${i}: HTTP ${res.status}`); failed++; continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
    got++;
  }
}
console.log(`downloaded ${got}, already present ${skipped}, failed ${failed}`);
process.exit(failed ? 1 : 0);
