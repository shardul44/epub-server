/**
 * useLogout — clears client state and performs a hard navigation to /login.
 *
 * Hard reload guarantees no SPA subtree (layouts, lazy routes, local state)
 * survives across accounts. Soft navigate() was leaving platform_admin on
 * /conversions with ConversionJobs still addressable via history.
 */
import { useCallback } from 'react';
import { useAppDispatch } from '../store/hooks';
import { logout } from '../features/auth/authSlice';
import resetUserSession from '../store/resetUserSession';
import { logSessionSnapshot } from '../lib/sessionDebug';

export function useLogout() {
  const dispatch = useAppDispatch();

  return useCallback(() => {
    dispatch(resetUserSession());
    dispatch(logout());
    logSessionSnapshot('logout');
    window.location.replace('/login');
  }, [dispatch]);
}

export default useLogout;
