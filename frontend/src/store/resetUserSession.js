/**
 * resetUserSession — clears all user-specific client state except auth.
 *
 * Call before login and during logout so no prior account's Redux slices,
 * React Query cache, or persisted rq-cache can surface after a role switch.
 */
import { clearQueryCache } from '../lib/clearQueryCache';
import { clearH5pAuthCookie } from '../utils/h5pAuthGetPath';
import { resetUserData } from './sessionActions';

export function resetUserSession() {
  return (dispatch) => {
    clearQueryCache();
    clearH5pAuthCookie();
    if (typeof window !== 'undefined') {
      delete window.__H5P_AUTH_TOKEN;
    }
    dispatch(resetUserData());
  };
}

export default resetUserSession;
