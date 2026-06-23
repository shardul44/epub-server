/**
 * TenantDashboard — org_admin and member dashboard at /dashboard.
 * Platform admins are sent to /admin/dashboard.
 */
import { Navigate } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';
import { selectUser } from '../features/auth/authSlice';
import { PLATFORM_ADMIN_DASHBOARD } from '../utils/authRedirect';
import Dashboard from '../pages/Dashboard';

export default function TenantDashboard() {
  const user = useAppSelector(selectUser);

  if (user?.role === 'platform_admin') {
    return <Navigate to={PLATFORM_ADMIN_DASHBOARD} replace />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Dashboard />;
}
