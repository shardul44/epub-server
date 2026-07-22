import OrgLogoAvatar from '../admin/OrgLogoAvatar';
import './SidebarOrgCard.css';

function formatUserRole(role) {
  if (!role) return '';
  const map = {
    org_admin: 'Org admin',
    platform_admin: 'Platform admin',
    user: 'Member',
    member: 'Member',
  };
  return map[role] || role.replace(/_/g, ' ');
}

export default function SidebarOrgCard({ user, orgLabel = 'Organization' }) {
  if (!user) return null;

  const orgName = user.organizationName || 'Organization';
  const memberName = user.name || user.email?.split('@')[0] || 'User';

  return (
    <div className="user-sidebar-org-card">
      <div className="user-sidebar-org-card__org">
        <div className="user-sidebar-org-card__org-logo" aria-hidden>
          <OrgLogoAvatar
            name={orgName}
            logoUrl={user.organizationLogoUrl}
            size={40}
            className="user-sidebar-org-card__logo-img"
          />
        </div>
        <p className="user-sidebar-org-card__org-name">{orgName}</p>
        <span className="user-sidebar-org-card__org-label">{orgLabel}</span>
      </div>

      <div className="user-sidebar-org-card__divider" role="separator" aria-hidden />

      <div className="user-sidebar-org-card__member">
        <p className="user-sidebar-org-card__member-name">{memberName}</p>
        {user.role && (
          <span className="user-sidebar-org-card__badge">
            {formatUserRole(user.role)}
          </span>
        )}
      </div>
    </div>
  );
}
