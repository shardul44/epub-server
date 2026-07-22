import path from 'path';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
import { getOrgLogoDir } from '../config/fileStorage.js';

const ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml']);
const ALLOWED_EXTS = new Set(['.png', '.jpg', '.jpeg', '.svg']);
export const ORG_LOGO_MAX_BYTES = 2 * 1024 * 1024;

export function validateOrgLogoFile(file) {
  if (!file) {
    throw new Error('Logo file is required');
  }
  if (file.size > ORG_LOGO_MAX_BYTES) {
    throw new Error('Logo must be 2 MB or smaller');
  }
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTS.has(ext)) {
    throw new Error('Logo must be PNG, JPG, or SVG');
  }
  const mime = String(file.mimetype || '').toLowerCase();
  if (mime && !ALLOWED_MIMES.has(mime) && mime !== 'image/jpg') {
    throw new Error('Logo must be PNG, JPG, or SVG');
  }
}

export async function ensureOrgLogoDir() {
  const dir = getOrgLogoDir();
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function saveOrgLogo(file) {
  validateOrgLogoFile(file);
  const dir = await ensureOrgLogoDir();
  const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
  const filename = `${uuidv4()}${ext}`;
  const dest = path.join(dir, filename);
  await fs.rename(file.path, dest);
  return `/uploads/org-logos/${filename}`;
}

export function logoUrlToDiskPath(logoUrl) {
  if (!logoUrl) return null;
  const normalized = String(logoUrl).replace(/\\/g, '/');
  const marker = '/uploads/org-logos/';
  const idx = normalized.indexOf(marker);
  if (idx === -1) return null;
  const filename = path.basename(normalized.slice(idx + marker.length));
  if (!filename || filename.includes('..')) return null;
  return path.join(getOrgLogoDir(), filename);
}

export async function deleteOrgLogoFile(logoUrl) {
  const diskPath = logoUrlToDiskPath(logoUrl);
  if (!diskPath) return;
  try {
    await fs.unlink(diskPath);
  } catch (e) {
    if (e?.code !== 'ENOENT') throw e;
  }
}
