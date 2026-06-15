/**
 * Copies shared CKEditor config/CSS into H5P.CKEditor library (plain script tags, no bundler).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../../../../');
const sharedDir = path.join(repoRoot, 'shared/ckeditor');
const h5pLib = path.resolve(__dirname, '../../../libraries/H5P.CKEditor-1.0');

const copies = [
  ['rich-editor-config.cjs', 'ckeditor-rich-editor-config.js'],
  ['rich-editor-chrome.css', 'ckeditor-rich-editor-chrome.css'],
];

for (const [srcName, destName] of copies) {
  const src = path.join(sharedDir, srcName);
  const dest = path.join(h5pLib, destName);
  if (!fs.existsSync(src)) {
    console.error('[sync-shared-ckeditor-assets] Missing:', src);
    process.exit(1);
  }
  fs.copyFileSync(src, dest);
  console.log('[sync-shared-ckeditor-assets] Copied', destName);
}
