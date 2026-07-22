/**
 * AdminSidebar.jsx
 *
 * Platform administrator sidebar — grouped nav matching the product shell
 * (Overview / Management / Configuration). Routes mirror AppRouter.jsx.
 */

import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';
import {
  Users,
  Settings,
  FileText,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import useLogout from '../hooks/useLogout';
import { useAppBootstrap } from '../hooks/queries/useAppBootstrap';
import { adminService } from '../services/adminService';
import AppLogo from './AppLogo';
import OrgLogoAvatar from './admin/OrgLogoAvatar';
import { DashboardIcon, ConversionsIcon, AnalyticsIcon, OrganizationsIcon, PlanRequestsIcon, PlansFeaturesIcon, BillingQuotasIcon, SystemLogsIcon } from './icons/SidebarIcons';
import { PLATFORM_ADMIN_DASHBOARD } from '../utils/authRedirect';

import './layout/Layout.css';
import './AdminSidebar.css';

function NavRow({ to, icon: Icon, label, end, isActive }) {
  return (
    <Link to={to} className={`sidebar-link${isActive ? ' active' : ''}`}>
      <Icon className="sidebar-icon" aria-hidden />
      <span className="admin-sidebar-label">{label}</span>
      {end}
    </Link>
  );
}

function CountBadge({ count, tone = 'mint' }) {
  const n = Number(count);
  if (!Number.isFinite(n) || n <= 0) return null;
  const text = n > 99 ? '99+' : String(n);
  return <span className={`admin-sidebar-badge admin-sidebar-badge--${tone}`}>{text}</span>;
}

const AdminSidebar = ({ onCollapse }) => {
  const location = useLocation();
  const { user } = useAuth();
  const onLogout = useLogout();
  const { users } = useAppBootstrap();

  const { data: organizations = [] } = useQuery({
    queryKey: ['admin', 'organizations', 'sidebar'],
    queryFn: () => adminService.getOrganizations(),
    staleTime: 60 * 1000,
  });

  const { data: pendingPlanRequests = 0 } = useQuery({
    queryKey: ['admin', 'plan-requests', 'pending-count'],
    queryFn: () => adminService.getPlanRequestsPendingCount(),
    staleTime: 30 * 1000,
    retry: false,
  });

  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    onCollapse?.(false);
  }, [onCollapse]);


  const path = location.pathname;

  const active = useMemo(
    () => ({
      home: path === PLATFORM_ADMIN_DASHBOARD || path === '/' || path === '',
      analytics: path.startsWith('/admin/analytics'),
      orgs: path.startsWith('/admin/organizations'),
      planRequests: path.startsWith('/admin/plan-requests'),
      plans: path.startsWith('/admin/plans'),
      users: path.startsWith('/admin/users'),
      conversions: path.startsWith('/admin/conversions'),
      settings: path.startsWith('/admin/settings') || path.startsWith('/admin/tts-management'),
      billing: path.startsWith('/admin/billing'),
      logs: path.startsWith('/admin/system-logs'),
    }),
    [path],
  );

  const userCount = Array.isArray(users) ? users.length : 0;
  const orgCount = Array.isArray(organizations) ? organizations.length : 0;

  return (
    <>
      <button
        className="admin-mobile-toggle"
        onClick={() => setMobileOpen((o) => !o)}
        aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
        type="button"
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>
      {mobileOpen && (
        <div
          className="admin-sidebar-overlay"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside className={`sidebar${mobileOpen ? ' sidebar--mobile-open' : ''}`}>
        <Link
          to={PLATFORM_ADMIN_DASHBOARD}
          className="admin-sidebar-brand"
          aria-label="Go to dashboard"
        >
          <div className="admin-sidebar-brand-mark" aria-hidden>
            <AppLogo size={40} />
          </div>
          <div className="navbar-brand-text">
            <span className="navbar-brand-title">TUNR</span>
            <span className="navbar-brand-subtitle admin-sidebar-brand-tag">Converter</span>
          </div>
        </Link>
        <nav className="sidebar-nav">
          <span className="admin-sidebar-section-label">Overview</span>
          <NavRow to={PLATFORM_ADMIN_DASHBOARD} icon={DashboardIcon} label="Dashboard" isActive={active.home} />
          
          <NavRow
            to="/admin/analytics"
            icon={AnalyticsIcon}
            label="Analytics"
            isActive={active.analytics}
          />
          <span className="admin-sidebar-section-label">Management</span>
          <NavRow
            to="/admin/organizations"
            icon={OrganizationsIcon}
            label="Organizations"
            isActive={active.orgs}
            end={<CountBadge count={orgCount} tone="blue" />}
          />
          <NavRow
            to="/admin/plan-requests"
            icon={PlanRequestsIcon}
            label="Plan requests"
            isActive={active.planRequests}
            end={<CountBadge count={pendingPlanRequests} tone="amber" />}
          />
          <NavRow
            to="/admin/plans"
            icon={PlansFeaturesIcon}
            label="Plans & Features"
            isActive={active.plans}
          />
          <NavRow
            to="/admin/users"
            icon={Users}
            label="User Management"
            isActive={active.users}
            end={<CountBadge count={userCount} tone="amber" />}
          />
          <NavRow
            to="/admin/conversions"
            icon={ConversionsIcon}
            label="Conversions"
            isActive={active.conversions}
          />
          <span className="admin-sidebar-section-label">Configuration</span>
          <NavRow
            to="/admin/billing"
            icon={BillingQuotasIcon}
            label="Billing & quotas"
            isActive={active.billing}
          />
          <NavRow
            to="/admin/system-logs"
            icon={SystemLogsIcon}
            label="System Logs"
            isActive={active.logs}
          />
          <NavRow
            to="/admin/settings"
            icon={Settings}
            label="Settings"
            isActive={active.settings}
          />
        </nav>

        <div className="admin-sidebar-footer">
          {user && (
            <div className="admin-sidebar-user">
              <div className="admin-sidebar-avatar" aria-hidden>
                <OrgLogoAvatar
                  name={user.organizationName || user.name || user.email}
                  logoUrl={user.avatarUrl || user.organizationLogoUrl}
                  size={36}
                  className="admin-sidebar-org-logo"
                />
              </div>
              <div className="admin-sidebar-user-info">
                <span className="admin-sidebar-user-name">
                  {user.name || user.email?.split('@')[0] || 'Admin'}
                </span>
                {/* {user.email && (
                  <span className="admin-sidebar-user-email">{user.email}</span>
                )} */}
              </div>
            </div>
          )}

          <button
            type="button"
            className="navbar-logout-btn admin-sidebar-logout"
            onClick={onLogout}
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default AdminSidebar;
