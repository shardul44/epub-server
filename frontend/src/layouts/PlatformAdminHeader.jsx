import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, ArrowUp, ShoppingCart, Inbox } from 'lucide-react';
import { adminService } from '../services/adminService';
import AdminGlobalSearch from '../components/admin/AdminGlobalSearch';
import './PlatformAdminHeader.css';

const NOTIF_CLEARED_KEY = 'pah-notif-cleared-ids';
const NOTIF_READ_KEY = 'pah-notif-read-ids';
const NOTIF_BADGE_KEY = 'pah-notif-badge-suppressed';
const NOTIF_PENDING_SNAP_KEY = 'pah-notif-pending-snapshot';

function fmtTimeAgo(d) {
  if (!d) return '';
  const t = new Date(d);
  if (Number.isNaN(t.getTime())) return '';
  const sec = Math.floor((Date.now() - t.getTime()) / 1000);
  if (sec < 60) return 'Just now';
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function loadIdSet(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set((Array.isArray(arr) ? arr : []).map(String));
  } catch {
    return new Set();
  }
}

function saveIdSet(key, idSet) {
  try {
    localStorage.setItem(key, JSON.stringify([...idSet].map(String)));
  } catch {
    /* ignore quota / private mode */
  }
}

function loadBool(key) {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function loadNumber(key, fallback = 0) {
  try {
    const n = Number(localStorage.getItem(key));
    return Number.isFinite(n) ? n : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Sticky top bar for platform administrators — title, global search field,
 * and utility actions.
 */
export default function PlatformAdminHeader() {
  const [notifOpen, setNotifOpen] = useState(false);
  const [badgeSuppressed, setBadgeSuppressed] = useState(() => loadBool(NOTIF_BADGE_KEY));
  const [clearedIds, setClearedIds] = useState(() => loadIdSet(NOTIF_CLEARED_KEY));
  const [readIds, setReadIds] = useState(() => loadIdSet(NOTIF_READ_KEY));
  const pendingSnapshotRef = useRef(loadNumber(NOTIF_PENDING_SNAP_KEY, 0));
  const notifWrapRef = useRef(null);

  const { data: pendingCount = 0 } = useQuery({
    queryKey: ['admin', 'plan-requests', 'pending-count'],
    queryFn: () => adminService.getPlanRequestsPendingCount(),
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
    retry: false,
  });

  const {
    data: notifications = [],
    isLoading: notifLoading,
    refetch: refetchNotifs,
  } = useQuery({
    queryKey: ['admin', 'plan-requests', 'header-notifications'],
    queryFn: async () => {
      const pending = await adminService.getPlanRequests({ status: 'pending' });
      const list = Array.isArray(pending) ? pending : [];
      if (list.length >= 8) return list.slice(0, 8);
      const all = await adminService.getPlanRequests({});
      const recent = (Array.isArray(all) ? all : []).filter((r) => r.status !== 'pending');
      const seen = new Set(list.map((r) => r.id));
      for (const r of recent) {
        if (list.length >= 8) break;
        if (!seen.has(r.id)) list.push(r);
      }
      return list.slice(0, 8);
    },
    enabled: notifOpen,
    staleTime: 15 * 1000,
    retry: false,
  });

  useEffect(() => {
    const prev = pendingSnapshotRef.current;
    // Only revive the badge when new pending requests arrive (count went up).
    if (prev > 0 && pendingCount > prev) {
      setBadgeSuppressed(false);
      try {
        localStorage.setItem(NOTIF_BADGE_KEY, '0');
      } catch {
        /* ignore */
      }
    }
    pendingSnapshotRef.current = pendingCount;
    try {
      localStorage.setItem(NOTIF_PENDING_SNAP_KEY, String(pendingCount));
    } catch {
      /* ignore */
    }
  }, [pendingCount]);

  useEffect(() => {
    saveIdSet(NOTIF_CLEARED_KEY, clearedIds);
  }, [clearedIds]);

  useEffect(() => {
    saveIdSet(NOTIF_READ_KEY, readIds);
  }, [readIds]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTIF_BADGE_KEY, badgeSuppressed ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [badgeSuppressed]);

  useEffect(() => {
    if (!notifOpen) return undefined;
    const onDoc = (e) => {
      if (notifWrapRef.current && !notifWrapRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [notifOpen]);

  const toggleNotifs = () => {
    setNotifOpen((o) => {
      if (!o) void refetchNotifs();
      return !o;
    });
  };

  const visibleNotifications = notifications.filter((n) => !clearedIds.has(String(n.id)));
  const hasVisible = visibleNotifications.length > 0;
  const hasUnread = visibleNotifications.some((n) => !readIds.has(String(n.id)));

  const markAllRead = (items) => {
    setReadIds((prev) => {
      const next = new Set(prev);
      for (const n of items) next.add(String(n.id));
      return next;
    });
    setBadgeSuppressed(true);
    pendingSnapshotRef.current = pendingCount;
    try {
      localStorage.setItem(NOTIF_PENDING_SNAP_KEY, String(pendingCount));
      localStorage.setItem(NOTIF_BADGE_KEY, '1');
    } catch {
      /* ignore */
    }
  };

  const handleMarkAll = () => {
    markAllRead(visibleNotifications);
  };

  const handleClear = () => {
    const items = visibleNotifications;
    markAllRead(items);
    setClearedIds((prev) => {
      const next = new Set(prev);
      for (const n of items) next.add(String(n.id));
      return next;
    });
  };

  const showBadge = !badgeSuppressed && pendingCount > 0;
  const badge = showBadge ? (pendingCount > 99 ? '99+' : String(pendingCount)) : null;

  return (
    <header className="pah" role="banner">
      <div className="pah-left">
        <h1 className="pah-title">
          <span className="pah-title-strong">Platform</span>
          <span className="pah-title-accent"> Admin</span>
        </h1>
      </div>

      <div className="pah-right">
        <AdminGlobalSearch />

        <div className="pah-notif-wrap" ref={notifWrapRef}>
          <button
            type="button"
            className={`pah-icon-btn${notifOpen ? ' pah-icon-btn--active' : ''}`}
            aria-label={badge ? `Notifications, ${badge} pending` : 'Notifications'}
            title="Notifications"
            aria-expanded={notifOpen}
            aria-haspopup="true"
            onClick={toggleNotifs}
          >
            <Bell size={20} strokeWidth={2} />
            {badge && <span className="pah-notif-badge">{badge}</span>}
          </button>

          {notifOpen && (
            <div className="pah-notif-panel" role="dialog" aria-label="Recent notifications">
              <div className="pah-notif-head">
                <div className="pah-notif-head-left">
                  <h2 className="pah-notif-title">Notifications</h2>
                  {!badgeSuppressed && pendingCount > 0 && (
                    <span className="pah-notif-pending-pill">{pendingCount} pending</span>
                  )}
                </div>
                <div className="pah-notif-actions">
                  <button
                    type="button"
                    className="pah-notif-action-btn"
                    onClick={handleMarkAll}
                    disabled={!hasVisible || !hasUnread}
                  >
                    Mark all
                  </button>
                  <button
                    type="button"
                    className="pah-notif-action-btn"
                    onClick={handleClear}
                    disabled={!hasVisible}
                  >
                    Clear
                  </button>
                </div>
              </div>

              {notifLoading ? (
                <p className="pah-notif-empty">Loading…</p>
              ) : visibleNotifications.length === 0 ? (
                <p className="pah-notif-empty">No plan or quota requests yet.</p>
              ) : (
                <ul className="pah-notif-list">
                  {visibleNotifications.map((req) => (
                    <li key={req.id}>
                      <Link
                        to="/admin/plan-requests"
                        className={`pah-notif-item${readIds.has(String(req.id)) ? ' pah-notif-item--read' : ''}`}
                        onClick={() => setNotifOpen(false)}
                      >
                        <span
                          className={`pah-notif-item-icon${
                            req.requestType === 'addon' ? ' pah-notif-item-icon--addon' : ''
                          }`}
                          aria-hidden
                        >
                          {req.requestType === 'addon' ? (
                            <ShoppingCart size={16} />
                          ) : (
                            <ArrowUp size={16} />
                          )}
                        </span>
                        <span className="pah-notif-item-body">
                          <span className="pah-notif-item-label">{req.requestLabel}</span>
                          <span className="pah-notif-item-meta">
                            {req.organizationName || `Org #${req.organizationId}`}
                            {req.requesterName ? ` · ${req.requesterName}` : ''}
                          </span>
                          <span className="pah-notif-item-desc">
                            {req.requestType === 'upgrade'
                              ? 'Plan upgrade request'
                              : 'Seat & page request'}
                          </span>
                        </span>
                        <span className="pah-notif-item-right">
                          <span className={`pah-notif-status pah-notif-status--${req.status}`}>
                            {req.status}
                          </span>
                          <span className="pah-notif-time">{fmtTimeAgo(req.createdAt)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              <div className="pah-notif-foot">
                <Link
                  to="/admin/plan-requests"
                  className="pah-notif-view-all"
                  onClick={() => setNotifOpen(false)}
                >
                  <Inbox size={15} aria-hidden />
                  View all plan requests
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
