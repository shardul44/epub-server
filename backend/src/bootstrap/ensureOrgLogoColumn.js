import pool from '../config/database.js';

/**
 * Ensures organizations.logo_url exists for org branding uploads.
 * Runs once at server startup (see server.js).
 */
export async function ensureOrgLogoColumn() {
  try {
    const [rows] = await pool.execute('DESCRIBE organizations');
    const fields = rows.map((r) => r.Field);
    if (!fields.includes('logo_url')) {
      await pool.execute(
        "ALTER TABLE organizations ADD COLUMN logo_url VARCHAR(500) NULL COMMENT 'Relative URL path e.g. /uploads/org-logos/{file}' AFTER slug"
      );
      console.log('[bootstrap] Added organizations.logo_url column');
    }
    console.log('[bootstrap] organizations.logo_url schema OK');
  } catch (e) {
    console.warn('[bootstrap] ensureOrgLogoColumn failed:', e.message);
    throw e;
  }
}
