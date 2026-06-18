/**
 * tenantRoutes — paths that belong to org/member product workflow.
 *
 * Platform administrators must NOT use these routes; they have parallel
 * /admin/* surfaces. Allowing platform_admin on /conversions mounts
 * ConversionJobs inside PlatformAdminLayout and fetches ALL platform jobs
 * from the backend (pdfDocumentWhereClause → 1=1), which looks like the
 * previous tenant user's data.
 */

const TENANT_WORKFLOW_PREFIXES = [
  '/conversions',
  '/pdfs',
  '/exports',
  '/media-library',
  '/epub-sync-import',
  '/sync-studio',
  '/fxl-sync-studio',
  '/audio-script',
  '/kitaboo-studio',
  '/fxl-studio',
  '/classic-fxl',
  '/image-editor',
  '/epub-image-editor',
  '/epub-checker',
  '/accessibility',
  '/interactive',
  '/usage',
  '/activity',
  '/chapter-plan',
  '/reader/epub',
  '/media-overlay-sync',
];

/** @param {string} [pathname] */
export function isTenantWorkflowPath(pathname) {
  if (!pathname || pathname === '/') return false;
  if (pathname.startsWith('/admin')) return false;
  if (pathname.startsWith('/login') || pathname.startsWith('/register')) return false;
  return TENANT_WORKFLOW_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

/** Platform-admin landing when a tenant workflow URL is blocked. */
export const PLATFORM_ADMIN_CONVERSIONS_PATH = '/admin/conversions';

/** @param {string} pathname */
export function redirectPlatformAdminFromTenantPath(pathname) {
  if (!pathname) return '/';
  if (pathname === '/conversions' || pathname.startsWith('/conversions/')) {
    return PLATFORM_ADMIN_CONVERSIONS_PATH;
  }
  return '/';
}
