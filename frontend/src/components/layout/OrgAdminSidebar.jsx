/**

 * OrgAdminSidebar.jsx

 *

 * Org administrator sidebar — uses the same visual design system as UserAppSidebar

 * (`user-sidebar-*` classes + OrgAdminSidebar.css). Menu items, routes, permissions,

 * and org-specific logic are unchanged from the prior org-admin implementation.

 */

import { useState, useEffect, useMemo } from 'react';

import { Link, useLocation, useNavigate } from 'react-router-dom';

import {
  RefreshCw,

  FileText,

  ClipboardCheck,

  LogOut,

  Menu,

  X,

} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';

import useLogout from '../../hooks/useLogout';

import { hasAnyFeature, hasFeature } from '../../utils/features';

import AppLogo from '../AppLogo';

import { DashboardIcon, TeamUsersIcon, UsageIcon, AccessibilityIcon, InteractiveIcon, ConversionsIcon, ActivityIcon, UploadPdfIcon, ExportsIcon } from '../icons/SidebarIcons';

import { TENANT_DASHBOARD } from '../../utils/authRedirect';



import './Layout.css';

import './OrgAdminSidebar.css';



/* ─── small building blocks ───────────────────────────────────────────────── */



function NavRow({ to, icon: Icon, label, end, isActive, onClick }) {

  return (

    <Link

      to={to}

      onClick={onClick}

      className={`sidebar-link${isActive ? ' active' : ''}`}

    >

      <Icon className="sidebar-icon" aria-hidden />

      <span className="user-sidebar-label">{label}</span>

      {end}

    </Link>

  );

}



function CountBadge({ count, tone = 'mint' }) {

  const n = Number(count);

  if (!Number.isFinite(n) || n <= 0) return null;

  const text = n > 99 ? '99+' : String(n);

  return (

    <span className={`user-sidebar-badge user-sidebar-badge--${tone}`}>

      {text}

    </span>

  );

}



/**

 * Expandable nav row (button with chevron + sub-items).

 *

 * Keeps the historical `sb-item--expandable` class for backward-compat

 * targeting while using the user-sidebar visual styles.

 */

function ExpandableNav({

  icon: Icon,

  label,

  isActive,

  navigateTo,

  end,

  children,

}) {

  const navigate = useNavigate();

  const location = useLocation();

  const [open, setOpen] = useState(isActive);



  useEffect(() => {

    if (isActive) setOpen(true);

    else if (navigateTo) setOpen(false);

  }, [isActive, navigateTo]);



  const handleClick = () => {

    if (navigateTo) {

      const onDefaultChild =

        location.pathname === navigateTo ||

        location.pathname === `${navigateTo}/`;

      if (onDefaultChild) {

        setOpen((o) => !o);

      } else {

        navigate(navigateTo);

        setOpen(true);

      }

    } else {

      setOpen((o) => !o);

    }

  };



  return (

    <div className="user-sidebar-expandable sb-expandable">

      <button

        type="button"

        className={

          `sidebar-link sidebar-link--expandable sb-item--expandable` +

          (isActive ? ' active' : '') +

          (open ? ' is-open' : '')

        }

        onClick={handleClick}

        aria-expanded={open}

      >

        <Icon className="sidebar-icon" aria-hidden />

        <span className="user-sidebar-label">{label}</span>

        {end}

      </button>

      {open && <div className="user-sidebar-sub-items">{children}</div>}

    </div>

  );

}



function SubNav({ to, label, isActive }) {

  return (

    <Link

      to={to}

      className={`user-sidebar-sub-item${isActive ? ' active' : ''}`}

    >

      <span className="user-sidebar-sub-dot" aria-hidden />

      <span className="user-sidebar-sub-label">{label}</span>

    </Link>

  );

}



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



/* ─── main sidebar ────────────────────────────────────────────────────────── */



const OrgAdminSidebar = ({ onCollapse, pdfCount = 0, conversionCount = 0 }) => {

  const location = useLocation();

  const navigate = useNavigate();

  const { user } = useAuth();

  const onLogout = useLogout();

  const [mobileOpen, setMobileOpen] = useState(false);



  const isOrgAdmin = user?.role === 'org_admin';



  // Plan feature flags — org admins inherit the same org plan as members.

  const showConversion = hasFeature(user, 'conversion.basic');

  const showKitaboo = hasFeature(user, 'kitaboo.import');

  const planFeatures = user?.features || [];

  const showEpubSyncImport =

    planFeatures.includes('reflowable_epub.audio_sync') ||

    planFeatures.includes('hifi_fxl_epub.audio_sync');

  const showSyncStudio = hasFeature(user, 'sync_studio');

  const showWorkflowNav = showConversion || showKitaboo || showEpubSyncImport || showSyncStudio;

  const showDownload = showConversion || showKitaboo || showEpubSyncImport || showSyncStudio;

  const showExports = showConversion || showEpubSyncImport;

  const showAccessibility = hasFeature(user, 'accessibility_tools');

  const showEpubTools = hasFeature(user, 'epub_tools');

  const showInteractive = hasFeature(user, 'interactive.content');



  // Close mobile drawer on route change

  useEffect(() => {

    setMobileOpen(false);

  }, [location.pathname]);



  // Mirror UserAppSidebar: this layout always uses the full-width rail (the

  // 1024px media query collapses it automatically). Notify parent once.

  useEffect(() => {

    onCollapse?.(false);

  }, [onCollapse]);



  const path = location.pathname;



  const active = useMemo(

    () => ({

      home: path === TENANT_DASHBOARD || path === '/' || path === '',

      pdfsUpload: path.startsWith('/pdfs/upload'),

      epubSync: path.startsWith('/epub-sync-import'),

      conversions:

        path.startsWith('/conversions') ||

        path.startsWith('/audio-sync/') ||

        path.startsWith('/sync-studio') ||

        path.startsWith('/fxl-sync-studio') ||

        path.startsWith('/kitaboo-studio') ||

        path.startsWith('/fxl-studio') ||

        path.startsWith('/image-editor') ||

        path.startsWith('/epub-image-editor'),

      convJobs: path === '/conversions' || path === '/conversions/',

      convFxl: path.startsWith('/conversions/fxl-editor'),

      convAudio:

        path.startsWith('/conversions/audio-sync') ||

        path.startsWith('/audio-sync/fxl') ||

        path.startsWith('/audio-sync/reflow') ||

        path.startsWith('/sync-studio') ||

        path.startsWith('/fxl-sync-studio'),

      convDownload: path.startsWith('/conversions/download'),

      exports: path.startsWith('/exports'),

      usage: path.startsWith('/usage'),

      accessibility: path.startsWith('/accessibility'),

      epubChecker: path.startsWith('/epub-checker'),

      interactive: path.startsWith('/interactive'),

      orgTeam: path.startsWith('/org/team'),

      activity: path === '/activity' || path.startsWith('/activity/'),

    }),

    [path],

  );



  return (

    <>

      <button

        className="org-admin-mobile-toggle"

        onClick={() => setMobileOpen((o) => !o)}

        aria-label={mobileOpen ? 'Close menu' : 'Open menu'}

        type="button"

      >

        {mobileOpen ? <X size={20} /> : <Menu size={20} />}

      </button>



      {mobileOpen && (

        <div

          className="org-admin-sidebar-overlay"

          onClick={() => setMobileOpen(false)}

          aria-hidden="true"

        />

      )}



      <aside

        className={`sidebar org-admin-sidebar${mobileOpen ? ' sidebar--mobile-open' : ''}`}

      >

        <div className="user-sidebar-brand">

          <div className="user-sidebar-brand-mark" aria-hidden>

            <AppLogo size={40} />

          </div>

          <div className="user-sidebar-brand-text">

            <span className="user-sidebar-brand-title">TUNR</span>

            <span className="user-sidebar-brand-subtitle user-sidebar-brand-tag">
              Conversion
            </span>

          </div>

        </div>



        <nav className="sidebar-nav">

          {/* WORKFLOW */}

          <span className="user-sidebar-section-label">Workflow</span>



          <NavRow

            to={TENANT_DASHBOARD}

            icon={DashboardIcon}

            label="Dashboard"

            isActive={active.home}

          />

          {showEpubSyncImport && (

            <NavRow

              to="/epub-sync-import"

              icon={RefreshCw}

              label="EPUB Sync"

              isActive={active.epubSync}

            />

          )}



          {showWorkflowNav && (

            <>

              {(showConversion || showKitaboo) && (

                <NavRow

                  to="/pdfs/upload"

                  icon={UploadPdfIcon}

                  label="Upload PDF"

                  isActive={active.pdfsUpload}

                />

              )}

              <ExpandableNav

                icon={ConversionsIcon}

                label="Conversions"

                isActive={active.conversions}

                navigateTo={

                  showConversion

                    ? '/conversions'

                    : showKitaboo

                      ? '/conversions/fxl-editor'

                      : '/conversions/audio-sync'

                }

                end={<CountBadge count={conversionCount} tone="mint" />}

              >

                {showConversion && (

                  <SubNav

                    to="/conversions"

                    label="Conversion Jobs"

                    isActive={active.convJobs}

                  />

                )}

                {showKitaboo && (

                  <SubNav

                    to="/conversions/fxl-editor"

                    label="FXL Editor"

                    isActive={active.convFxl}

                  />

                )}

                {showSyncStudio && (

                  <SubNav

                    to="/conversions/audio-sync"

                    label="Audio Sync Studio"

                    isActive={active.convAudio}

                  />

                )}

                {showDownload && (

                  <SubNav

                    to="/conversions/download"

                    label="Download EPUB"

                    isActive={active.convDownload}

                  />

                )}

              </ExpandableNav>

            </>

          )}



          {/* LIBRARY */}

          <span className="user-sidebar-section-label">Library</span>



          {showExports && (

            <NavRow

              to="/exports"

              icon={ExportsIcon}

              label="Exports"

              isActive={active.exports}

            />

          )}

          <NavRow

            to="/usage"

            icon={UsageIcon}

            label="Usage"

            isActive={active.usage}

          />



          {/* TOOLS */}

          {(showAccessibility || showEpubTools || showInteractive) && (

            <span className="user-sidebar-section-label">Tools</span>

          )}



          {showAccessibility && (

            <NavRow

              to="/accessibility"

              icon={AccessibilityIcon}

              label="Accessibility"

              isActive={active.accessibility}

            />

          )}

          {showEpubTools && (

            <NavRow

              to="/epub-checker"

              icon={ClipboardCheck}

              label="EPUB Checker"

              isActive={active.epubChecker}

            />

          )}

          {showInteractive && (

            <NavRow

              to="/interactive"

              icon={InteractiveIcon}

              label="Interactive"

              isActive={active.interactive}

            />

          )}



          {/* ORG — org_admin only */}

          {isOrgAdmin && (

            <>

              <span className="user-sidebar-section-label">Org</span>

              <NavRow

                to="/org/team"

                icon={TeamUsersIcon}

                label="Team Users"

                isActive={active.orgTeam}

              />

              <NavRow

                to="/activity"

                icon={ActivityIcon}

                label="Activity"

                isActive={active.activity}

              />

            </>

          )}

        </nav>



        <div className="user-sidebar-footer">

          {user && (

            <div className="user-sidebar-user">

              <div className="user-sidebar-avatar" aria-hidden>

                {(user.name || user.email || 'A').charAt(0).toUpperCase()}

              </div>

              <div className="user-sidebar-user-info">

                <span className="user-sidebar-user-name">

                  {user.name || user.email?.split('@')[0] || 'Org Admin'}

                </span>

                {user.email && (

                  <span className="user-sidebar-user-email">{user.email}</span>

                )}

                {user.role && (

                  <span className="user-sidebar-user-status">

                    {formatUserRole(user.role)}

                  </span>

                )}

              </div>

            </div>

          )}



          <button

            type="button"

            className="navbar-logout-btn user-sidebar-logout"

            onClick={onLogout}

          >

            <LogOut size={16} strokeWidth={2} aria-hidden />

            <span>Logout</span>

          </button>

        </div>

      </aside>

    </>

  );

};



export default OrgAdminSidebar;

