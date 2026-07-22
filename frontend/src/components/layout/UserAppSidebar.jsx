import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  RefreshCw,
  Film,
  BookOpen,
  Menu,
  X,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import useLogout from '../../hooks/useLogout';
import { hasFeature } from '../../utils/features';
import { useSidebarBadges } from '../../hooks/useSidebarBadges';
import AppLogo from '../AppLogo';
import SidebarOrgCard from './SidebarOrgCard';
import { DashboardIcon, UploadPdfIcon, ConversionsIcon, EpubCheckerIcon, InteractiveIcon, AccessibilityIcon } from '../icons/SidebarIcons';
import { TENANT_DASHBOARD } from '../../utils/authRedirect';

import './Layout.css';
import './UserAppSidebar.css';

function NavRow({ to, icon: Icon, label, end, isActive, onClick }) {
  return (
    <Link to={to} onClick={onClick} className={`sidebar-link${isActive ? ' active' : ''}`}>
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

function ExpandableNav({ icon: Icon, label, isActive, navigateTo, end, children }) {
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
        location.pathname === navigateTo || location.pathname === `${navigateTo}/`;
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
    <Link to={to} className={`user-sidebar-sub-item${isActive ? ' active' : ''}`}>
      <span className="user-sidebar-sub-dot" aria-hidden />
      <span className="user-sidebar-sub-label">{label}</span>
    </Link>
  );
}

/**
 * Sidebar for non-admin users — Workflow / Library / Tools / Account.
 * Uses `user-sidebar-*` BEM-style classes (not admin-sidebar-*).
 */
export default function UserAppSidebar({ onCollapse }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const onLogout = useLogout();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { conversionCount } = useSidebarBadges();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    onCollapse?.(false);
  }, [onCollapse]);

  /* Lock page scroll while the mobile drawer is open */
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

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
      accessibility: path.startsWith('/accessibility'),
      epubChecker: path.startsWith('/epub-checker'),
      interactive: path.startsWith('/interactive'),
    }),
    [path],
  );

  const showConversion = hasFeature(user, 'conversion.basic');
  const showKitaboo = hasFeature(user, 'kitaboo.import');
  const planFeatures = user?.features || [];
  const showEpubSyncImport =
    planFeatures.includes('reflowable_epub.audio_sync') ||
    planFeatures.includes('hifi_fxl_epub.audio_sync');
  const showSyncStudio = hasFeature(user, 'sync_studio');
  const showDownload = showConversion || showKitaboo || showEpubSyncImport || showSyncStudio;
  const showExports = showConversion || showEpubSyncImport;
  const showAccessibility = hasFeature(user, 'accessibility_tools');
  const showEpubTools = hasFeature(user, 'epub_tools');
  const showInteractive = hasFeature(user, 'interactive.content');

  const showWorkflowNav = showConversion || showKitaboo || showSyncStudio || showEpubSyncImport;

  const showToolsSection =
    showAccessibility || showEpubTools || showInteractive;

  return (
    <>
      <button
        className="user-sidebar-mobile-toggle"
        onClick={() => setMobileOpen((o) => !o)}
        aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
        type="button"
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {mobileOpen && (
        <div
          className="user-sidebar-overlay"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar user-app-sidebar${mobileOpen ? ' sidebar--mobile-open' : ''}`}
      >
        <Link
          to={TENANT_DASHBOARD}
          className="user-sidebar-brand"
          aria-label="Go to dashboard"
        >
          <div className="user-sidebar-brand-mark" aria-hidden>
            <AppLogo size={40} />
          </div>
          <div className="user-sidebar-brand-text">
            <span className="user-sidebar-brand-title">TUNR</span>
            <span className="user-sidebar-brand-subtitle user-sidebar-brand-tag">
              Conversion
            </span>
          </div>
        </Link>

        <nav className="sidebar-nav">
          <span className="user-sidebar-section-label">Workflow</span>
          <NavRow to={TENANT_DASHBOARD} icon={DashboardIcon} label="Dashboard" isActive={active.home} />

          {(showConversion || showKitaboo) && (
            <NavRow
              to="/pdfs/upload"
              icon={UploadPdfIcon}
              label="Upload PDF"
              isActive={active.pdfsUpload}
            />
          )}
          {showEpubSyncImport && (
            <NavRow
              to="/epub-sync-import"
              icon={RefreshCw}
              label="EPUB Sync"
              isActive={active.epubSync}
            />
          )}
          {showWorkflowNav && (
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
                <SubNav to="/conversions" label="Conversion Jobs" isActive={active.convJobs} />
              )}
              {showKitaboo && (
                <SubNav to="/conversions/fxl-editor" label="FXL Editor" isActive={active.convFxl} />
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
          )}

          {showExports && <span className="user-sidebar-section-label">Library</span>}

          {showExports && (
            <NavRow to="/exports" icon={Film} label="Exports" isActive={active.exports} />
          )}

          {showToolsSection && (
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
              icon={EpubCheckerIcon}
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

        </nav>

        <div className="user-sidebar-footer">
          <SidebarOrgCard user={user} />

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
}
