/**
 * clearQueryCache — wipe all React Query in-memory cache and persisted storage.
 *
 * Must run on logout, before login, and on 401 so cached API responses from a
 * previous account are never rehydrated or shown via placeholderData.
 */
import { queryClient } from './queryClient';

const RQ_CACHE_KEY = 'rq-cache';

/** User-specific sessionStorage keys written by workflow pages. */
const SESSION_STORAGE_PREFIXES = ['epubcheck-history-', 'pdf-pipeline-job'];

export function clearQueryCache() {
  queryClient.clear();
  queryClient.removeQueries();

  if (typeof window === 'undefined') return;

  try {
    localStorage.removeItem(RQ_CACHE_KEY);
  } catch {
    /* ignore quota / private mode */
  }

  try {
    const keysToRemove = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (!key) continue;
      if (SESSION_STORAGE_PREFIXES.some((p) => key.startsWith(p))) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}

export default clearQueryCache;
