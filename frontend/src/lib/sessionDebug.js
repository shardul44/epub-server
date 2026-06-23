/**
 * sessionDebug — DEV-only diagnostics for cross-account session bugs.
 *
 * Enable in browser console: localStorage.setItem('sessionDebug', '1')
 * Disable: localStorage.removeItem('sessionDebug')
 */

import store from '../store/store';

function enabled() {
  return import.meta.env.DEV && typeof localStorage !== 'undefined'
    && localStorage.getItem('sessionDebug') === '1';
}

function decodeJwtPayload(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** Log auth token claims vs Redux user (call after login/logout/route change). */
export function logSessionSnapshot(label = 'session') {
  if (!enabled()) return;

  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
  const jwt = decodeJwtPayload(token);
  const state = store.getState();
  const user = state.auth?.user;

  console.group(`[sessionDebug] ${label}`);
  console.log('pathname', window.location?.pathname);
  console.log('token present', !!token);
  console.log('jwt payload', jwt);
  console.log('redux user', user);
  console.log('redux auth.status', state.auth?.status);
  console.log('conversions.focusedJobId', state.conversions?.focusedJobId);
  console.log('conversionWorkflow', state.conversionWorkflow);
  console.groupEnd();
}

/** Log component mount/unmount for layout/route tracing. */
export function logMount(componentName, extra) {
  if (!enabled()) return;
  console.log(`[sessionDebug] mount ${componentName}`, {
    pathname: window.location?.pathname,
    ...extra,
  });
}

export function logUnmount(componentName) {
  if (!enabled()) return;
  console.log(`[sessionDebug] unmount ${componentName}`, window.location?.pathname);
}

/** Attach to window for manual inspection in DevTools. */
export function exposeSessionDebug() {
  if (typeof window === 'undefined' || !import.meta.env.DEV) return;
  window.__logSession = logSessionSnapshot;
  window.__dumpRedux = () => console.log(store.getState());
}
