import { useAuth } from '../context/AuthContext';
import { useListScope } from '../context/ListScopeContext';
import { useConversionsQuery } from '../hooks/queries/useConversionsQuery';
import { hasFeature } from '../utils/features';
import OrgDashboard from './org/OrgDashboard';
import AdminDashboard from './admin/AdminDashboard';
import UserDashboard from './user/UserDashboard';

/**
 * Shared dashboard shell — rendered at `/dashboard` (tenant) or `/admin/dashboard` (platform).
 */
const Dashboard = () => {
  const { user } = useAuth();
  const listScope = useListScope();
  const isOrgOrPlatform = user?.role === 'org_admin' || user?.role === 'platform_admin';

  useConversionsQuery({
    enabled: !isOrgOrPlatform && !!user && hasFeature(user, 'conversion.basic'),
    scope: listScope,
  });

  if (user?.role === 'org_admin') {
    return <OrgDashboard />;
  }
  if (user?.role === 'platform_admin') {
    return <AdminDashboard />;
  }
  return <UserDashboard />;
};

export default Dashboard;
