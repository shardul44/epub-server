import { Link } from 'react-router-dom';
import { CloudUpload } from 'lucide-react';

/**
 * DashboardHeader — sticky top bar for the org-admin dashboard.
 *
 * Props:
 *   title        {string}   Page title shown on the left
 *   subtitle     {string}   Optional secondary line under the title (smaller, muted)
 *   badge        {string}   Optional pill badge shown beside the title
 *   actions      {ReactNode} Optional extra buttons/links on the right
 */
const DashboardHeader = ({
  title = 'Dashboard',
  subtitle,
  badge,
  actions,
  className = '',
  actionsClassName = '',
}) => {
  const headerClass = ['ds-topnav', className].filter(Boolean).join(' ');
  const actionsClass = ['ds-topnav-right', actionsClassName].filter(Boolean).join(' ');

  return (
    <header className={headerClass}>
      <div className="ds-topnav-left">
        <div className="ds-topnav-title-block">
          <div className="ds-topnav-title-row">
            <h1 className="ds-topnav-title">{title}</h1>
           
          </div>
          
        </div>
      </div>

      <div className={actionsClass}>
        {actions ?? (
          <>
            <Link to="/conversions" className="ds-navbar-btn ds-navbar-btn--primary">
              Conversions
            </Link>
          </>
        )}
      </div>
    </header>
  );
};

export default DashboardHeader;
