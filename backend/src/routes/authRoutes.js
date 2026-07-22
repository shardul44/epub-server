import express from 'express';
import multer from 'multer';
import path from 'path';
import { UserService } from '../services/userService.js';
import { UserModel } from '../models/User.js';
import { validateUserDTO } from '../utils/validation.js';
import { authenticate } from '../middlewares/auth.js';
import { successResponse, errorResponse, badRequestResponse } from '../utils/responseHandler.js';
import { signToken } from '../utils/authToken.js';
import { EntitlementService } from '../services/entitlementService.js';
import { LicenseService } from '../services/licenseService.js';
import { OrganizationModel } from '../models/Organization.js';
import { PlatformSettingsModel } from '../models/PlatformSettings.js';
import { ROLES } from '../constants/roles.js';
import { LICENSING_MODE } from '../constants/licensingMode.js';
import { getAccountAccessBlockReason } from '../services/accountAccessService.js';
import {
  ensureUserAvatarDir,
  saveUserAvatar,
  deleteUserAvatarFile,
  USER_AVATAR_MAX_BYTES,
  getUserAvatarDir
} from '../services/userAvatarService.js';

const router = express.Router();

const avatarStorage = multer.diskStorage({
  destination: async (_req, _file, cb) => {
    try {
      await ensureUserAvatarDir();
      cb(null, getUserAvatarDir());
    } catch (e) {
      cb(e);
    }
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  }
});

const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: USER_AVATAR_MAX_BYTES },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowed = new Set(['.png', '.jpg', '.jpeg', '.svg', '.webp']);
    if (!allowed.has(ext)) {
      return cb(new Error('Avatar must be PNG, JPG, SVG, or WebP'));
    }
    cb(null, true);
  }
});

function runAvatarUpload(req, res) {
  return new Promise((resolve, reject) => {
    avatarUpload.single('avatar')(req, res, (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

function withLicensing(dto, features) {
  return { ...dto, features, licensingMode: LICENSING_MODE };
}

async function licensePayloadForUser(userRow) {
  if (!userRow || userRow.role === ROLES.PLATFORM_ADMIN || !userRow.organization_id) {
    return null;
  }
  return LicenseService.getOrgLicenseStatus(userRow.organization_id);
}

const registrationAllowed = () => process.env.ALLOW_PUBLIC_REGISTRATION === 'true';

async function resolveDefaultRegistrationOrgId() {
  if (process.env.DEFAULT_REGISTRATION_ORG_ID) {
    const id = parseInt(process.env.DEFAULT_REGISTRATION_ORG_ID, 10);
    if (!Number.isNaN(id)) return id;
  }
  const org = await OrganizationModel.findBySlug('default-org');
  return org ? org.id : null;
}

// POST /auth/register
router.post('/register', async (req, res) => {
  try {
    if (!registrationAllowed()) {
      return errorResponse(res, 'Public registration is disabled', 403);
    }

    const validation = validateUserDTO(req.body || {});
    if (!validation.isValid) {
      return badRequestResponse(res, validation.errors.join(', '));
    }

    const { name, password, phoneNumber } = req.body;
    const email = String(req.body?.email || '').trim().toLowerCase();

    if (await UserModel.existsByEmail(email)) {
      return badRequestResponse(res, 'Email already exists');
    }

    const organizationId = await resolveDefaultRegistrationOrgId();
    if (!organizationId) {
      return errorResponse(res, 'No default organization configured', 500);
    }

    const created = await UserModel.create({
      name,
      email,
      password,
      phoneNumber,
      role: ROLES.MEMBER,
      organizationId
    });
    const full = await UserModel.findByEmail(email);
    const sessionMin = await PlatformSettingsModel.getSessionTimeoutMinutes();
    const token = signToken(full, { expiresIn: `${sessionMin}m` });
    const dto = await UserService.convertToDTOWithOrganization(created);
    const features = await EntitlementService.getFeatureKeysForUser(full);
    const license = await licensePayloadForUser(full);

    return successResponse(res, { token, user: { ...withLicensing(dto, features), license } }, 201);
  } catch (error) {
    return errorResponse(res, error.message || 'Registration failed', 500);
  }
});

// POST /auth/login
router.post('/login', async (req, res) => {
  try {
    const rawEmail = req.body?.email;
    const password = req.body?.password;
    const email = String(rawEmail || '').trim().toLowerCase();

    if (!email || !password) {
      return badRequestResponse(res, 'Email and password are required');
    }

    const userRow = await UserModel.findByEmail(email);
    if (!userRow) {
      return errorResponse(res, 'Invalid email or password', 401);
    }

    const isValid = await UserModel.verifyPassword(password, userRow.password);
    if (!isValid) {
      return errorResponse(res, 'Invalid email or password', 401);
    }

    const accessBlock = await getAccountAccessBlockReason(userRow);
    if (accessBlock) {
      return errorResponse(res, accessBlock, 403);
    }

    const sessionMin = await PlatformSettingsModel.getSessionTimeoutMinutes();
    const token = signToken(userRow, { expiresIn: `${sessionMin}m` });

    const dto = await UserService.convertToDTOWithOrganization(await UserModel.findById(userRow.id));
    const features = await EntitlementService.getFeatureKeysForUser(userRow);
    const license = await licensePayloadForUser(userRow);

    return successResponse(res, { token, user: { ...withLicensing(dto, features), license } });
  } catch (error) {
    return errorResponse(res, error.message || 'Login failed', 500);
  }
});

// GET /auth/me
router.get('/me', authenticate, async (req, res) => {
  try {
    const { id } = req.user || {};
    if (!id) return errorResponse(res, 'Invalid token payload', 401);

    const user = await UserModel.findById(id);
    if (!user) return errorResponse(res, 'User not found', 404);

    const features = await EntitlementService.getFeatureKeysForUser(user);
    const dto = await UserService.convertToDTOWithOrganization(user);
    const license = await licensePayloadForUser(user);
    return successResponse(res, { ...withLicensing(dto, features), license });
  } catch (error) {
    return errorResponse(res, error.message || 'Failed to load current user', 500);
  }
});

// POST /auth/me/avatar — upload or replace current user's profile logo
router.post('/me/avatar', authenticate, async (req, res) => {
  try {
    const id = req.user?.id;
    if (!id) return errorResponse(res, 'Invalid token payload', 401);

    const existing = await UserModel.findById(id);
    if (!existing) return errorResponse(res, 'User not found', 404);

    try {
      await runAvatarUpload(req, res);
    } catch (e) {
      if (e?.code === 'LIMIT_FILE_SIZE') {
        return badRequestResponse(res, 'Avatar must be 2 MB or smaller');
      }
      return badRequestResponse(res, e?.message || String(e));
    }

    if (!req.file) return badRequestResponse(res, 'Avatar file is required');

    const avatarUrl = await saveUserAvatar(req.file);
    if (existing.avatar_url) {
      await deleteUserAvatarFile(existing.avatar_url);
    }
    const updated = await UserModel.update(id, { avatarUrl });
    const features = await EntitlementService.getFeatureKeysForUser(updated);
    const dto = await UserService.convertToDTOWithOrganization(updated);
    const license = await licensePayloadForUser(updated);
    return successResponse(res, { ...withLicensing(dto, features), license });
  } catch (error) {
    return errorResponse(res, error.message || 'Failed to upload avatar', 500);
  }
});

// DELETE /auth/me/avatar — remove current user's profile logo
router.delete('/me/avatar', authenticate, async (req, res) => {
  try {
    const id = req.user?.id;
    if (!id) return errorResponse(res, 'Invalid token payload', 401);

    const existing = await UserModel.findById(id);
    if (!existing) return errorResponse(res, 'User not found', 404);

    if (existing.avatar_url) {
      await deleteUserAvatarFile(existing.avatar_url);
    }
    const updated = await UserModel.update(id, { avatarUrl: null });
    const features = await EntitlementService.getFeatureKeysForUser(updated);
    const dto = await UserService.convertToDTOWithOrganization(updated);
    const license = await licensePayloadForUser(updated);
    return successResponse(res, { ...withLicensing(dto, features), license });
  } catch (error) {
    return errorResponse(res, error.message || 'Failed to remove avatar', 500);
  }
});

export default router;
