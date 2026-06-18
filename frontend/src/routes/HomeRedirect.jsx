/**
 * HomeRedirect — sends `/` to the authenticated user's role dashboard.
 */
import { Navigate } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';
import { selectUser } from '../features/auth/authSlice';
import { getRoleDashboardPath } from '../utils/authRedirect';

export default function HomeRedirect() {
  const user = useAppSelector(selectUser);
  return <Navigate to={getRoleDashboardPath(user)} replace />;
}
