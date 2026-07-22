import pool from '../config/database.js';

/**
 * Ensures users.avatar_url exists for profile avatars.
 * Runs once at server startup (see server.js).
 */
export async function ensureUserAvatarColumn() {
  try {
    const [rows] = await pool.execute('DESCRIBE users');
    const fields = rows.map((r) => r.Field);
    if (!fields.includes('avatar_url')) {
      await pool.execute(
        "ALTER TABLE users ADD COLUMN avatar_url VARCHAR(500) NULL COMMENT 'Relative URL path e.g. /uploads/user-avatars/{file}' AFTER phone_number"
      );
      console.log('[bootstrap] Added users.avatar_url column');
    }
    console.log('[bootstrap] users.avatar_url schema OK');
  } catch (e) {
    console.warn('[bootstrap] ensureUserAvatarColumn failed:', e.message);
    throw e;
  }
}
