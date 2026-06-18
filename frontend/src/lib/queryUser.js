/**
 * queryUser — active user id for React Query cache keys.
 *
 * Including user id in list keys prevents org_admin and platform_admin (both
 * use scope `org`) from sharing the same cache entry across different accounts.
 */
import store from '../store/store';

/** @returns {string} */
export function getActiveQueryUserId() {
  const id = store.getState().auth.user?.id;
  return id != null ? String(id) : 'anon';
}
