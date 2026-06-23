import { useMemo, useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  X,
  ArrowUp,
  ShoppingCart,
  Loader2,
  Building2,
  SlidersHorizontal,
  ChevronDown,
  CircleCheck,
  CircleX,
  Calendar,
  Package,
  User,
  Crown,
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { planRequestService } from '../../services/planRequestService';
import { queryKeys } from '../../lib/queryKeys';
import './AdminPlanRequests.css';

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function startOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function isInCurrentMonth(iso) {
  if (!iso) return false;
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return false;
  return t >= startOfMonth();
}

function fmtDateShort(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function parseLegacyQuotaText(memberNote) {
  const text = String(memberNote || '');
  const pagesMatch = text.match(/requested\s+pages?\s*:\s*(\d+)/i);
  const seatsMatch = text.match(/requested\s+seats?\s*:\s*(\d+)/i);
  if (!pagesMatch && !seatsMatch) return null;
  return {
    requestedPages: pagesMatch ? Math.max(0, Math.floor(Number(pagesMatch[1]) || 0)) : 0,
    requestedSeats: seatsMatch ? Math.max(0, Math.floor(Number(seatsMatch[1]) || 0)) : 0,
    approvedPages: null,
    approvedSeats: null,
  };
}

function parseQuotaPayload(memberNote) {
  if (!memberNote) {
    return { requestedPages: 0, requestedSeats: 0, approvedPages: null, approvedSeats: null };
  }
  try {
    const parsed = JSON.parse(String(memberNote));
    if (parsed && typeof parsed === 'object') {
      const requestedPages = Math.max(0, Math.floor(Number(parsed.requestedPages) || 0));
      const requestedSeats = Math.max(0, Math.floor(Number(parsed.requestedSeats) || 0));
      const approvedPages =
        parsed.approvedPages != null
          ? Math.max(0, Math.floor(Number(parsed.approvedPages) || 0))
          : null;
      const approvedSeats =
        parsed.approvedSeats != null
          ? Math.max(0, Math.floor(Number(parsed.approvedSeats) || 0))
          : null;
      return { requestedPages, requestedSeats, approvedPages, approvedSeats };
    }
  } catch {
    /* fall through */
  }
  const legacy = parseLegacyQuotaText(memberNote);
  if (legacy) return legacy;
  return { requestedPages: 0, requestedSeats: 0, approvedPages: null, approvedSeats: null };
}

function buildQuotaRequestLabel(pages, seats) {
  const parts = [];
  if (pages > 0) parts.push(`${pages.toLocaleString('en-US')} Extra Pages`);
  if (seats > 0) parts.push(`${seats.toLocaleString('en-US')} Extra Seats`);
  return parts.join(' + ');
}

function getPendingQuotaPreviewLabel(quotaDisplay, quotaEdits) {
  const pages = Math.max(0, Math.floor(Number(quotaEdits?.pages) || 0));
  const seats = Math.max(0, Math.floor(Number(quotaEdits?.seats) || 0));
  const label = buildQuotaRequestLabel(pages, seats);
  return label || quotaDisplay.displayLabel;
}

function getQuotaDisplay(req) {
  const payload = parseQuotaPayload(req.memberNote);
  const hasApproved =
    req.status === 'approved' &&
    (payload.approvedPages != null || payload.approvedSeats != null);
  const appliedPages = hasApproved
    ? (payload.approvedPages ?? payload.requestedPages)
    : payload.requestedPages;
  const appliedSeats = hasApproved
    ? (payload.approvedSeats ?? payload.requestedSeats)
    : payload.requestedSeats;
  const displayLabel = hasApproved
    ? buildQuotaRequestLabel(appliedPages, appliedSeats)
    : req.requestLabel;

  return {
    ...payload,
    hasApproved,
    appliedPages,
    appliedSeats,
    displayLabel,
  };
}

function isQuotaRequest(req) {
  return req.addonKey === 'quota-request' || req.requestType === 'quota';
}

function isAddonLikeRequest(req) {
  return (
    isQuotaRequest(req) ||
    req.requestType === 'addon' ||
    (req.addonKey != null && req.addonKey !== '')
  );
}

function RequesterRoleIcon({ role, size = 'sm' }) {
  const normalized = String(role || 'member').toLowerCase();
  const className = `apr-avatar apr-avatar--${size} apr-avatar--role apr-avatar--${normalized.replace(/_/g, '-')}`;
  const iconSize = size === 'sm' ? 12 : 16;

  if (normalized === 'platform_admin') {
    return (
      <span className={className} aria-hidden>
        <Crown size={iconSize} strokeWidth={2.25} />
      </span>
    );
  }
  if (normalized === 'org_admin') {
    return (
      <span className={className} aria-hidden>
       <User size={iconSize} strokeWidth={2.25} />
      </span>
    );
  }
  return (
    <span className={className} aria-hidden>
      <User size={iconSize} strokeWidth={2.25} />
    </span>
  );
}

function targetTag(req) {
  if (req.requestType === 'upgrade') return req.planName || 'Plan upgrade';
  if (req.addonKey === 'quota-request') return 'Seat & page request';
  return req.addonKey || req.requestLabel;
}

export default function AdminPlanRequests() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('pending');
  const [sort, setSort] = useState('newest');
  const [typeFilter, setTypeFilter] = useState('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [actingId, setActingId] = useState(null);
  const [noteById, setNoteById] = useState({});
  const [quotaEditsById, setQuotaEditsById] = useState({});
  const [actionError, setActionError] = useState('');

  const {
    data: allRequests = [],
    isLoading,
    error: loadErr,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'plan-requests', 'all'],
    queryFn: () => adminService.getPlanRequests({}),
    staleTime: 20 * 1000,
  });

  const { data: organizations = [] } = useQuery({
    queryKey: ['admin', 'organizations'],
    queryFn: () => adminService.getOrganizations(),
    staleTime: 60 * 1000,
  });

  const counts = useMemo(() => {
    const arr = Array.isArray(allRequests) ? allRequests : [];
    return {
      pending: arr.filter((r) => r.status === 'pending').length,
      approved: arr.filter((r) => r.status === 'approved').length,
      rejected: arr.filter((r) => r.status === 'rejected').length,
      all: arr.length,
    };
  }, [allRequests]);

  const stats = useMemo(() => {
    const arr = Array.isArray(allRequests) ? allRequests : [];
    const approvedMonth = arr.filter(
      (r) => r.status === 'approved' && isInCurrentMonth(r.reviewedAt || r.createdAt),
    ).length;
    const rejectedMonth = arr.filter(
      (r) => r.status === 'rejected' && isInCurrentMonth(r.reviewedAt || r.createdAt),
    ).length;
    const activeOrgs = (organizations || []).filter((o) => o.active !== false).length;
    return {
      pending: counts.pending,
      approvedMonth,
      rejectedMonth,
      orgCount: activeOrgs || organizations.length,
    };
  }, [allRequests, organizations, counts.pending]);

  const list = useMemo(() => {
    let arr = [...(Array.isArray(allRequests) ? allRequests : [])];
    if (filter !== 'all') arr = arr.filter((r) => r.status === filter);
    if (typeFilter === 'upgrade') arr = arr.filter((r) => r.requestType === 'upgrade');
    if (typeFilter === 'addon') arr = arr.filter((r) => isAddonLikeRequest(r));
    arr.sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime();
      const tb = new Date(b.createdAt || 0).getTime();
      return sort === 'oldest' ? ta - tb : tb - ta;
    });
    return arr;
  }, [allRequests, filter, sort, typeFilter]);

  const invalidateCaches = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'plan-requests'] });
    queryClient.invalidateQueries({ queryKey: ['usage', 'license'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'organizations'] });
  };

  const handleApprove = async (req) => {
    setActingId(req.id);
    setActionError('');
    try {
      let approvePayload = noteById[req.id] || '';
      if (isQuotaRequest(req)) {
        const { requestedPages, requestedSeats } = parseQuotaPayload(req.memberNote);
        const edits = quotaEditsById[req.id];
        const pages = Math.max(
          0,
          Math.floor(Number(edits?.pages ?? requestedPages) || 0),
        );
        const seats = Math.max(
          0,
          Math.floor(Number(edits?.seats ?? requestedSeats) || 0),
        );
        approvePayload = {
          adminNote: noteById[req.id] || '',
          approvedPages: pages,
          approvedSeats: seats,
        };
      }
      await planRequestService.approve(req.id, approvePayload);
      invalidateCaches();
      await refetch();
    } catch (e) {
      setActionError(e.response?.data?.error || e.message);
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (req) => {
    setActingId(req.id);
    setActionError('');
    try {
      await planRequestService.reject(req.id, noteById[req.id] || '');
      setQuotaEditsById((prev) => {
        const { [req.id]: _discard, ...rest } = prev;
        return rest;
      });
      setNoteById((prev) => {
        const { [req.id]: _discard, ...rest } = prev;
        return rest;
      });
      queryClient.invalidateQueries({ queryKey: ['admin', 'plan-requests'] });
      await refetch();
    } catch (e) {
      setActionError(e.response?.data?.error || e.message);
    } finally {
      setActingId(null);
    }
  };

  const tabs = [
    { key: 'pending', label: 'Pending', count: counts.pending },
    { key: 'approved', label: 'Approved', count: counts.approved },
    { key: 'rejected', label: 'Rejected', count: counts.rejected },
    { key: 'all', label: 'All', count: counts.all },
  ];

  const error = actionError || (loadErr?.message ?? '');

  const handleQuotaInput = (id, field, raw) => {
    if (raw !== '' && !/^\d+$/.test(raw)) return;
    setQuotaEditsById((prev) => ({
      ...prev,
      [id]: { ...prev[id], [field]: raw },
    }));
  };

  useEffect(() => {
    setQuotaEditsById((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const req of Array.isArray(allRequests) ? allRequests : []) {
        if (isQuotaRequest(req) && req.status === 'pending' && !next[req.id]) {
          const { requestedPages, requestedSeats } = parseQuotaPayload(req.memberNote);
          next[req.id] = {
            pages: String(requestedPages),
            seats: String(requestedSeats),
          };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [allRequests]);

  useEffect(() => {
    if (!filtersOpen) return undefined;
    const close = () => setFiltersOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [filtersOpen]);

  return (
    <div className="apr-root">
      <header className="apr-head">
        <h1 className="apr-title">Plan requests</h1>
        <p className="apr-sub">
          Review upgrade and add-on requests from organization members. Approving applies the
          change to the organization&apos;s subscription and quotas.
        </p>
      </header>

      <div className="apr-toolbar">
        <div className="apr-tabs" role="tablist" aria-label="Request status filter">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={filter === t.key}
              className={`apr-tab${filter === t.key ? ' apr-tab--on' : ''}`}
              onClick={() => setFilter(t.key)}
            >
              {t.label}
              <span className="apr-tab-count">({t.count})</span>
            </button>
          ))}
        </div>
        <div className="apr-toolbar-right">
          <label className="apr-sort">
            <span className="apr-sort-label">Sort by</span>
            <div className="apr-sort-wrap">
              <select
                className="apr-sort-select"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort requests"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
              <ChevronDown size={16} className="apr-sort-chevron" aria-hidden />
            </div>
          </label>
          <div className="apr-filters-wrap" onMouseDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={`apr-filters-btn${filtersOpen ? ' apr-filters-btn--on' : ''}${typeFilter !== 'all' ? ' apr-filters-btn--active' : ''}`}
              onClick={() => setFiltersOpen((o) => !o)}
              aria-expanded={filtersOpen}
            >
              <SlidersHorizontal size={16} />
              Filters
            </button>
            {filtersOpen && (
              <div className="apr-filters-menu" role="menu">
                <p className="apr-filters-menu-title">Request type</p>
                {[
                  { key: 'all', label: 'All types' },
                  { key: 'upgrade', label: 'Upgrades only' },
                  { key: 'addon', label: 'Seats & pages only' },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    role="menuitemradio"
                    aria-checked={typeFilter === opt.key}
                    className={`apr-filters-option${typeFilter === opt.key ? ' apr-filters-option--on' : ''}`}
                    onClick={() => {
                      setTypeFilter(opt.key);
                      setFiltersOpen(false);
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="apr-stats">
        <div className="apr-stat-card">
          <span className="apr-stat-icon apr-stat-icon--amber" aria-hidden>
            <ShoppingCart size={20} />
          </span>
          <div className="apr-stat-body">
            <span className="apr-stat-label">Pending requests</span>
            <span className="apr-stat-value">{stats.pending}</span>
            <span className="apr-stat-hint">Awaiting your review</span>
          </div>
        </div>
        <div className="apr-stat-card">
          <span className="apr-stat-icon apr-stat-icon--green" aria-hidden>
            <CircleCheck size={20} />
          </span>
          <div className="apr-stat-body">
            <span className="apr-stat-label">Approved this month</span>
            <span className="apr-stat-value">{stats.approvedMonth}</span>
            <span className="apr-stat-hint apr-stat-hint--muted">Current calendar month</span>
          </div>
        </div>
        <div className="apr-stat-card">
          <span className="apr-stat-icon apr-stat-icon--red" aria-hidden>
            <CircleX size={20} />
          </span>
          <div className="apr-stat-body">
            <span className="apr-stat-label">Rejected this month</span>
            <span className="apr-stat-value">{stats.rejectedMonth}</span>
            <span className="apr-stat-hint apr-stat-hint--muted">Current calendar month</span>
          </div>
        </div>
        <div className="apr-stat-card">
          <span className="apr-stat-icon apr-stat-icon--blue" aria-hidden>
            <Building2 size={20} />
          </span>
          <div className="apr-stat-body">
            <span className="apr-stat-label">Total organizations</span>
            <span className="apr-stat-value">{stats.orgCount}</span>
            <span className="apr-stat-hint">Active on your platform</span>
          </div>
        </div>
      </div>

      {error && <div className="apr-err" role="alert">{error}</div>}

      {isLoading ? (
        <div className="apr-loading">
          <Loader2 size={22} className="apr-spin" aria-hidden />
          Loading requests…
        </div>
      ) : list.length === 0 ? (
        <div className="apr-empty">
          <p>No {filter === 'all' ? '' : `${filter} `}requests match your filters.</p>
        </div>
      ) : (
        <div className="apr-list">
          {list.map((req) => {
            const busy = actingId === req.id;
            const isPending = req.status === 'pending';
            const quotaReq = isQuotaRequest(req);
            const quotaDisplay = quotaReq ? getQuotaDisplay(req) : null;
            const quotaEdits = quotaEditsById[req.id] || {
              pages: String(quotaDisplay?.requestedPages ?? ''),
              seats: String(quotaDisplay?.requestedSeats ?? ''),
            };

            const actionFooter = isPending ? (
              <div className={`apr-card-foot${quotaReq ? ' apr-card-foot--quota' : ''}`}>
                <div className="apr-note-block">
                  <label className="apr-note-label" htmlFor={`note-${req.id}`}>
                    Admin note (optional)
                  </label>
                  <textarea
                    id={`note-${req.id}`}
                    className={`apr-note-input${quotaReq ? ' apr-note-input--compact' : ''}`}
                    rows={quotaReq ? 1 : 2}
                    placeholder="Visible after approve/reject"
                    value={noteById[req.id] || ''}
                    onChange={(e) =>
                      setNoteById((prev) => ({ ...prev, [req.id]: e.target.value }))
                    }
                  />
                </div>
                <div className="apr-actions">
                  <button
                    type="button"
                    className="apr-btn apr-btn--approve"
                    disabled={busy}
                    onClick={() => handleApprove(req)}
                  >
                    {busy ? (
                      <Loader2 size={16} className="apr-spin" aria-hidden />
                    ) : (
                      <Check size={16} strokeWidth={2.5} />
                    )}
                    Approve &amp; apply
                  </button>
                  <button
                    type="button"
                    className="apr-btn apr-btn--reject"
                    disabled={busy}
                    onClick={() => handleReject(req)}
                  >
                    <X size={16} strokeWidth={2.5} />
                    Reject
                  </button>
                </div>
              </div>
            ) : (
              req.reviewedAt && (
                <p className="apr-reviewed">Reviewed {fmtDate(req.reviewedAt)}</p>
              )
            );

            if (quotaReq) {
              const quotaTitle =
                isPending && !quotaDisplay.hasApproved
                  ? getPendingQuotaPreviewLabel(quotaDisplay, quotaEdits)
                  : quotaDisplay.displayLabel;

              return (
                <article key={req.id} className="apr-card apr-card--quota">
                  <div className="apr-quota-top">
                    <span className="apr-org-req-badge">
                      <Package size={12} aria-hidden />
                      ORG REQUEST
                    </span>
                    <div className="apr-quota-top-right">
                      <span className="apr-req-id">ID: REQ-{req.id}</span>
                    </div>
                  </div>

                  <div className="apr-quota-org">
                    <Building2 size={16} className="apr-quota-org-icon" aria-hidden />
                    <span>{req.organizationName || `Org #${req.organizationId}`}</span>
                  </div>

                  <h2 className="apr-card-title">{quotaTitle}</h2>

                  <div className="apr-quota-meta">
                    <span className="apr-quota-meta-item">
                      <Calendar size={14} aria-hidden />
                      {fmtDateShort(req.createdAt)}
                    </span>
                    <span className="apr-quota-meta-item apr-quota-meta-item--user">
                      <RequesterRoleIcon role={req.requesterRole} size="sm" />
                      {req.requesterName || '—'}
                    </span>
                    <span className={`apr-badge apr-badge--${req.status}`}>{req.status}</span>
                  </div>

                  {quotaDisplay.hasApproved ? (
                    <>
                      <div className="apr-quota-summary apr-quota-summary--approved">
                        Approved pages: {quotaDisplay.appliedPages.toLocaleString('en-US')},
                        {' '}
                        Approved seats: {quotaDisplay.appliedSeats.toLocaleString('en-US')}
                      </div>
                      <div className="apr-quota-applied">
                        <div className="apr-quota-applied-item">
                          <span className="apr-quota-label">Pages applied</span>
                          <span className="apr-quota-applied-value">
                            {quotaDisplay.appliedPages.toLocaleString('en-US')}
                          </span>
                          <span className="apr-quota-hint">
                            Member requested {quotaDisplay.requestedPages.toLocaleString('en-US')} pages
                          </span>
                        </div>
                        <div className="apr-quota-applied-item">
                          <span className="apr-quota-label">Seats applied</span>
                          <span className="apr-quota-applied-value">
                            {quotaDisplay.appliedSeats.toLocaleString('en-US')}
                          </span>
                          <span className="apr-quota-hint">
                            Member requested {quotaDisplay.requestedSeats.toLocaleString('en-US')} seats
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="apr-quota-summary">
                        Requested pages: {quotaDisplay.requestedPages.toLocaleString('en-US')},
                        {' '}
                        Requested seats: {quotaDisplay.requestedSeats.toLocaleString('en-US')}
                      </div>

                      {isPending && (
                        <div className="apr-quota-fields">
                          <div className="apr-quota-field">
                            <label className="apr-quota-label" htmlFor={`pages-${req.id}`}>
                              Pages to add
                            </label>
                            <span className="apr-member-requested">
                              Member requested: {quotaDisplay.requestedPages.toLocaleString('en-US')} pages
                            </span>
                            <input
                              id={`pages-${req.id}`}
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              className="apr-quota-input apr-quota-input--pages"
                              value={quotaEdits.pages}
                              onChange={(e) => handleQuotaInput(req.id, 'pages', e.target.value)}
                              aria-describedby={`pages-hint-${req.id}`}
                            />
                            <span id={`pages-hint-${req.id}`} className="apr-quota-hint">
                              Extra PDF pages applied to the organization quota
                            </span>
                          </div>
                          <div className="apr-quota-field">
                            <label className="apr-quota-label" htmlFor={`seats-${req.id}`}>
                              Seats to add
                            </label>
                            <span className="apr-member-requested">
                              Member requested: {quotaDisplay.requestedSeats.toLocaleString('en-US')} seats
                            </span>
                            <input
                              id={`seats-${req.id}`}
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              className="apr-quota-input apr-quota-input--seats"
                              value={quotaEdits.seats}
                              onChange={(e) => handleQuotaInput(req.id, 'seats', e.target.value)}
                              aria-describedby={`seats-hint-${req.id}`}
                            />
                            <span id={`seats-hint-${req.id}`} className="apr-quota-hint">
                              Extra member seats applied to the organization limit
                            </span>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {req.adminNote && !isPending && (
                    <p className="apr-admin-note">
                      <strong>Admin note:</strong> {req.adminNote}
                    </p>
                  )}

                  {actionFooter}
                </article>
              );
            }

            return (
              <article key={req.id} className="apr-card">
                <div className="apr-card-head">
                  <div className="apr-card-head-left">
                    <span className={`apr-badge apr-badge--${req.status}`}>{req.status}</span>
                    <span className="apr-type-pill">
                      {req.requestType === 'upgrade' ? (
                        <>
                          <ArrowUp size={14} aria-hidden />
                          Upgrade
                        </>
                      ) : (
                        <>
                          <ShoppingCart size={14} aria-hidden />
                          Seat &amp; Page
                        </>
                      )}
                    </span>
                  </div>
                  <div className="apr-card-head-right">
                    <time className="apr-card-date" dateTime={req.createdAt}>
                      {fmtDate(req.createdAt)}
                    </time>
                  </div>
                </div>

                <h2 className="apr-card-title">{req.requestLabel}</h2>

                <div className="apr-info-grid">
                  <div className="apr-info-cell">
                    <span className="apr-info-label">Organization</span>
                    <span className="apr-info-value">
                      <Building2 size={16} className="apr-info-icon" aria-hidden />
                      {req.organizationName || `Org #${req.organizationId}`}
                    </span>
                  </div>
                  <div className="apr-info-cell">
                    <span className="apr-info-label">Requested by</span>
                    <span className="apr-info-value apr-info-value--user">
                      <RequesterRoleIcon role={req.requesterRole} />
                      <span className="apr-user-text">
                        <span className="apr-user-name">{req.requesterName || '—'}</span>
                        {req.requesterEmail && (
                          <span className="apr-user-email">{req.requesterEmail}</span>
                        )}
                      </span>
                    </span>
                  </div>
                  <div className="apr-info-cell">
                    <span className="apr-info-label">
                      {req.requestType === 'upgrade' ? 'Target plan' : 'Request type'}
                    </span>
                    <span className="apr-tag">{targetTag(req)}</span>
                  </div>
                </div>

                {req.memberNote && !isQuotaRequest(req) && (
                  <p className="apr-member-note">
                    <strong>Member note:</strong> {req.memberNote}
                  </p>
                )}
                {req.adminNote && !isPending && (
                  <p className="apr-admin-note">
                    <strong>Admin note:</strong> {req.adminNote}
                  </p>
                )}

                {actionFooter}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
