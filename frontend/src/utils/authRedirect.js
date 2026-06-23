/**
 * authRedirect — role-specific dashboard landing paths after login.
 *
 * Every fresh login MUST land on the role dashboard only. Never restore
 * location.state.from, browser history, or any previously visited route.
 */

import {
  isTenantWorkflowPath,
  redirectPlatformAdminFromTenantPath,
  PLATFORM_ADMIN_CONVERSIONS_PATH,
} from './tenantRoutes';

/** Canonical dashboard URLs per role. */
export const PLATFORM_ADMIN_DASHBOARD = '/admin/dashboard';
export const TENANT_DASHBOARD = '/dashboard';

/**
 * @param {{ role?: string } | null | undefined} user
 * @returns {string}
 */
export function getRoleDashboardPath(user) {
  if (!user) return '/login';
  if (user.role === 'platform_admin') return PLATFORM_ADMIN_DASHBOARD;
  return TENANT_DASHBOARD;
}

/** @deprecated Use getRoleDashboardPath — kept for call-site compatibility. */
export function getHomePathForUser(user) {
  return getRoleDashboardPath(user);
}

/**
 * Post-login destination — always the role dashboard, never a restored route.
 * @param {string | undefined | null} _fromPath ignored
 * @param {{ role?: string } | null | undefined} user
 */
export function resolvePostLoginPath(_fromPath, user) {
  return getRoleDashboardPath(user);
}

/** @param {string} pathname */
export function isRouteAllowedForRole(pathname, role) {
  if (!pathname || pathname === '/login' || pathname === '/register') return false;

  if (pathname.startsWith('/admin')) {
    return role === 'platform_admin';
  }

  if (pathname.startsWith('/org/team')) {
    return role === 'org_admin';
  }

  if (pathname === '/usage' || pathname.startsWith('/org/')) {
    return role === 'org_admin' || role === 'platform_admin';
  }

  if (role === 'platform_admin' && isTenantWorkflowPath(pathname)) {
    return false;
  }

  return true;
}

export { PLATFORM_ADMIN_CONVERSIONS_PATH };
