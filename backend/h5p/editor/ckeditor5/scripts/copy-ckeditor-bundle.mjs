import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const built = path.resolve(__dirname, '../build/ckeditor.js');
const targets = [
  path.resolve(__dirname, '../../ckeditor/ckeditor.js'),
  path.resolve(
    __dirname,
    '../../../libraries/H5P.CKEditor-1.0/build/ckeditor.js'
  ),
];

if (!fs.existsSync(built)) {
  console.error('[copy-ckeditor-bundle] Missing build output:', built);
  process.exit(1);
}

for (const dest of targets) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(built, dest);
  console.log('[copy-ckeditor-bundle] Copied to', dest);
}

const syncAssets = path.resolve(__dirname, 'sync-shared-ckeditor-assets.mjs');
const child = spawnSync(process.execPath, [syncAssets], { stdio: 'inherit' });
if (child.status !== 0) {
  process.exit(child.status ?? 1);
}
