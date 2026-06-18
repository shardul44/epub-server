/**
 * queryClient.js — single React Query client for the entire app.
 *
 * staleTime  2 min  – data is fresh; no refetch within this window
 * gcTime    10 min  – unused cache entries are garbage-collected
 *
 * refetchOnWindowFocus / refetchOnReconnect are DISABLED to prevent
 * the request storm that occurs when the user clicks around the app.
 *
 * refetchOnMount: true — ensures a page always gets data on first mount
 *                         but React Query deduplicates concurrent calls.
 *
 * NOTE: useConversionsQuery sets its own staleTime / refetch rules for jobs.
 *
 * React Query localStorage persistence is disabled — user-specific API data
 * must never survive logout or account switches via rq-cache rehydration.
 */

import { QueryClient } from '@tanstack/react-query';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { persistQueryClient } from '@tanstack/react-query-persist-client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime:            30 * 1000,       // 30 s default (conversions use ~20 s in useConversionsQuery)
      gcTime:               10 * 60 * 1000,  // 10 min
      retry:                1,
      refetchOnWindowFocus: false,
      refetchOnReconnect:   false,
      refetchOnMount:       true,
    },
  },
});

/* ─── localStorage persistence (disabled for user-specific data) ─ */
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem('rq-cache');
  } catch { /* ignore */ }
}

const persister = createSyncStoragePersister({
  storage:      typeof window !== 'undefined' ? window.localStorage : undefined,
  key:          'rq-cache',
  throttleTime: 1000,
});

if (typeof window !== 'undefined') {
  persistQueryClient({
    queryClient,
    persister,
    maxAge: 10 * 60 * 1000,
    dehydrateOptions: {
      // Never persist query cache — all server data is user-specific.
      shouldDehydrateQuery: () => false,
    },
  });
}

export default queryClient;
