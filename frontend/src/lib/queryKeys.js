/**
 * queryKeys.js — single source of truth for all React Query cache keys.
 *
 * RULE: user-specific list keys include scope AND userId so org_admin and
 * platform_admin (both scope `org`) never share cache entries across accounts.
 * Pass userId from auth state or getActiveQueryUserId() in cache sync helpers.
 */

/** @param {string|number|null|undefined} userId */
export function queryUserPart(userId) {
  return userId != null ? String(userId) : 'anon';
}

export const queryKeys = {
  // ── App Bootstrap (bundled: media + license + activities + users + health) ──
  appBootstrap: (userId) => ['app-bootstrap', queryUserPart(userId)],
  appBootstrapPrefix: () => ['app-bootstrap'],

  // ── Conversions (jobs) ─────────────────────────────────────────
  conversions: {
    /** Job list cache — `all()` invalidates every scope/user variant. */
    all:    () => ['conversions'],
    list:   (scope = 'org', userId) => ['conversions', scope, queryUserPart(userId)],
    detail: (jobId, userId) => ['conversions', 'detail', jobId, queryUserPart(userId)],
    status: (jobId) => ['conversion', jobId],
  },

  kitabooJobs: {
    all: () => ['kitaboo-jobs'],
  },

  // ── PDFs ───────────────────────────────────────────────────────
  pdfs: {
    all:     () => ['pdfs'],
    list:    (scope = 'org', userId) => ['pdfs', 'list', scope, queryUserPart(userId)],
    grouped: (scope = 'org', userId) => ['pdfs', 'grouped', scope, queryUserPart(userId)],
    detail:  (id, userId) => ['pdfs', 'detail', id, queryUserPart(userId)],
  },

  // ── Dashboard (derived from conversions — no separate fetch) ───
  dashboard: {
    org:  (mode = 'full', userId) => ['dashboard', 'org', mode, queryUserPart(userId)],
    orgPrefix: () => ['dashboard', 'org'],
    user: (userId) => ['dashboard', 'user', queryUserPart(userId)],
  },

  // ── Org Team (members + activities) ───────────────────────────
  orgTeam: {
    all:        () => ['org-team'],
    members:    (userId) => ['org-team', 'members', queryUserPart(userId)],
    activities: (userId) => ['org-team', 'activities', queryUserPart(userId)],
  },

  // ── Usage / License ───────────────────────────────────────────
  usage: {
    license: (userId) => ['usage', 'license', queryUserPart(userId)],
    plans:   () => ['usage', 'plans'],
  },

  // ── Media Assets ──────────────────────────────────────────────
  media: {
    all:  () => ['media'],
    list: (scope = 'org', userId) => ['media', 'list', scope, queryUserPart(userId)],
  },

  // ── Activity feed ─────────────────────────────────────────────
  activities: {
    all:  () => ['activities'],
    list: (scope = 'org', userId) => ['activities', 'list', scope, queryUserPart(userId)],
  },

  // ── Interactive books ───────────────────────────────────────────
  interactive: {
    all:  () => ['interactive'],
    list: (scope = 'org', userId) => ['interactive', 'list', scope, queryUserPart(userId)],
  },

  // ── Platform admin directory ───────────────────────────────────
  admin: {
    users: () => ['admin', 'users'],
  },
};
