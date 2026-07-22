import path from 'path';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const AVATAR_DIR = path.resolve(__dirname, '../../uploads/user-avatars');

const ALLOWED_EXTS = new Set(['.png', '.jpg', '.jpeg', '.svg', '.webp']);
export const USER_AVATAR_MAX_BYTES = 2 * 1024 * 1024;

export function getUserAvatarDir() {
  return AVATAR_DIR;
}

export async function ensureUserAvatarDir() {
  await fs.mkdir(AVATAR_DIR, { recursive: true });
  return AVATAR_DIR;
}

export function validateUserAvatarFile(file) {
  if (!file) throw new Error('Avatar file is required');
  if (file.size > USER_AVATAR_MAX_BYTES) {
    throw new Error('Avatar must be 2 MB or smaller');
  }
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTS.has(ext)) {
    throw new Error('Avatar must be PNG, JPG, SVG, or WebP');
  }
}

export async function saveUserAvatar(file) {
  validateUserAvatarFile(file);
  await ensureUserAvatarDir();
  const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
  const filename = `${uuidv4()}${ext}`;
  const dest = path.join(AVATAR_DIR, filename);
  await fs.rename(file.path, dest);
  return `/uploads/user-avatars/${filename}`;
}

export function avatarUrlToDiskPath(avatarUrl) {
  if (!avatarUrl) return null;
  const normalized = String(avatarUrl).replace(/\\/g, '/');
  const marker = '/uploads/user-avatars/';
  const idx = normalized.indexOf(marker);
  if (idx === -1) return null;
  const filename = path.basename(normalized.slice(idx + marker.length));
  if (!filename || filename.includes('..')) return null;
  return path.join(AVATAR_DIR, filename);
}

export async function deleteUserAvatarFile(avatarUrl) {
  const diskPath = avatarUrlToDiskPath(avatarUrl);
  if (!diskPath) return;
  try {
    await fs.unlink(diskPath);
  } catch (e) {
    if (e?.code !== 'ENOENT') throw e;
  }
}
