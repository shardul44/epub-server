import { useMemo, useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  X,
  ArrowUp,
  Loader2,
  Building2,
  MoreVertical,
  SlidersHorizontal,
  ChevronDown,
  CircleCheck,
  CircleX,
  Calendar,
  Star,
  Clock,
  Package,
  User,
  Shield,
  Settings,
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

function fmtDateShort(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function statusLabel(status) {
  if (!status) return '—';
  return String(status).replace(/_/g, ' ');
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

function roleIconMeta(role) {
  if (role === 'platform_admin') {
    return { Icon: Settings, className: 'apr-avatar--platform', label: 'Platform Admin' };
  }
  if (role === 'org_admin') {
    return { Icon: Shield, className: 'apr-avatar--org', label: 'Org Admin' };
  }
  return { Icon: User, className: 'apr-avatar--member', label: 'Member' };
}

function RequesterRoleIcon({ role, small = false }) {
  const { Icon, className, label } = roleIconMeta(role);
  return (
    <span
      className={`apr-avatar ${className}${small ? ' apr-avatar--sm' : ''}`}
      title={label}
      aria-label={label}
    >
      <Icon size={small ? 12 : 14} strokeWidth={2} aria-hidden />
    </span>
  );
}

function targetTag(req) {
  if (req.requestType === 'upgrade') return req.planName || 'Plan upgrade';
  return reqQuotaKey(req) || req.requestLabel;
}

function reqQuotaKey(req) {
  return req?.quotaKey ?? req?.addonKey ?? null;
}

function isQuotaRequest(req) {
  return req?.requestType === 'quota' || req?.requestType === 'addon';
}

const QUOTA_DEFAULT_QUANTITY = {
  'pages-2000': 2000,
  'seats-5': 5,
  'pages-and-seats': { pages: 2000, seats: 5 },
};

function parseRequestedQuantity(memberNote) {
  if (!memberNote) return null;
  const m = String(memberNote).match(/requested\s+quantity\s*:\s*(\d+)/i);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.floor(n);
}

function parseCombinedRequestedQuantities(memberNote) {
  if (!memberNote) return null;
  const text = String(memberNote);
  const pagesMatch = text.match(/requested\s+pages\s*:\s*(\d+)/i);
  const seatsMatch = text.match(/requested\s+seats\s*:\s*(\d+)/i);
  if (!pagesMatch || !seatsMatch) return null;
  const pages = Number(pagesMatch[1]);
  const seats = Number(seatsMatch[1]);
  if (!Number.isFinite(pages) || pages <= 0 || !Number.isFinite(seats) || seats <= 0) {
    return null;
  }
  return { pages: Math.floor(pages), seats: Math.floor(seats) };
}

function quotaQuantityMeta(quotaKey) {
  if (quotaKey === 'pages-2000') {
    return { kind: 'single', label: 'Pages to add', unit: 'pages', hint: 'Extra PDF pages applied to the organization quota' };
  }
  if (quotaKey === 'seats-5') {
    return { kind: 'single', label: 'Seats to add', unit: 'seats', hint: 'Extra member seats applied to the organization limit' };
  }
  if (quotaKey === 'pages-and-seats') {
    return {
      kind: 'combined',
      pages: {
        label: 'Pages to add',
        unit: 'pages',
        hint: 'Extra PDF pages applied to the organization quota',
      },
      seats: {
        label: 'Seats to add',
        unit: 'seats',
        hint: 'Extra member seats applied to the organization limit',
      },
    };
  }
  return null;
}

function defaultQuotaQuantity(req) {
  const quotaKey = reqQuotaKey(req);
  if (quotaKey === 'pages-and-seats') {
    const parsed = parseCombinedRequestedQuantities(req.memberNote);
    if (parsed) return parsed;
    return QUOTA_DEFAULT_QUANTITY['pages-and-seats'];
  }
  const parsed = parseRequestedQuantity(req.memberNote);
  if (parsed) return parsed;
  return QUOTA_DEFAULT_QUANTITY[quotaKey] ?? '';
}

function parseAppliedFromLabel(requestLabel, quotaKey) {
  const label = String(requestLabel || '').trim();
  if (!label) return null;

  if (quotaKey === 'pages-and-seats') {
    const combined = label.match(/^([\d,]+)\s+Extra Pages\s+\+\s+([\d,]+)\s+Extra Seats$/i);
    if (combined) {
      const pages = Number(combined[1].replace(/,/g, ''));
      const seats = Number(combined[2].replace(/,/g, ''));
      if (Number.isFinite(pages) && Number.isFinite(seats)) {
        return {
          pages,
          seats,
          text: `Applied pages: ${pages.toLocaleString('en-US')}, Applied seats: ${seats.toLocaleString('en-US')}`,
        };
      }
    }
  }

  const pagesOnly = label.match(/^([\d,]+)\s+Extra Pages$/i);
  if (pagesOnly) {
    const pages = Number(pagesOnly[1].replace(/,/g, ''));
    if (Number.isFinite(pages)) {
      return { pages, text: `Applied pages: ${pages.toLocaleString('en-US')}` };
    }
  }

  const seatsOnly = label.match(/^([\d,]+)\s+Extra Seats$/i);
  if (seatsOnly) {
    const seats = Number(seatsOnly[1].replace(/,/g, ''));
    if (Number.isFinite(seats)) {
      return { seats, text: `Applied seats: ${seats.toLocaleString('en-US')}` };
    }
  }

  return { text: `Applied: ${label}` };
}

function cardHeadline(req) {
  return req.requestLabel || '—';
}

function quotaCalloutText(req) {
  if (req.status === 'pending') return req.memberNote || null;
  if (req.status === 'approved' && isQuotaRequest(req)) {
    const applied = parseAppliedFromLabel(req.requestLabel, reqQuotaKey(req));
    return applied?.text ?? req.requestLabel ?? null;
  }
  return req.memberNote || null;
}

export default function AdminPlanRequests() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('pending');
  const [sort, setSort] = useState('newest');
  const [typeFilter, setTypeFilter] = useState('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [actingId, setActingId] = useState(null);
  const [noteById, setNoteById] = useState({});
  const [quantityById, setQuantityById] = useState({});
  const [menuOpenId, setMenuOpenId] = useState(null);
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
    if (typeFilter === 'quota') arr = arr.filter((r) => isQuotaRequest(r));
    arr.sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime();
      const tb = new Date(b.createdAt || 0).getTime();
      return sort === 'oldest' ? ta - tb : tb - ta;
    });
    return arr;
  }, [allRequests, filter, sort, typeFilter]);

  const invalidateCaches = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'plan-requests'] });
    queryClient.invalidateQueries({ queryKey: queryKeys.usage.license() });
    queryClient.invalidateQueries({ queryKey: ['admin', 'organizations'] });
  };

  const resolveQuantity = (req) => {
    if (Object.prototype.hasOwnProperty.call(quantityById, req.id)) {
      return quantityById[req.id];
    }
    const d = defaultQuotaQuantity(req);
    return d === '' ? '' : String(d);
  };

  const resolveCombinedQuantity = (req, field) => {
    const key = `${req.id}-${field}`;
    if (Object.prototype.hasOwnProperty.call(quantityById, key)) {
      return quantityById[key];
    }
    const defaults = defaultQuotaQuantity(req);
    if (defaults && typeof defaults === 'object') {
      return String(defaults[field] ?? '');
    }
    return '';
  };

  const handleApprove = async (req) => {
    setActingId(req.id);
    setActionError('');
    const quotaMeta = isQuotaRequest(req) ? quotaQuantityMeta(reqQuotaKey(req)) : null;
    let approvedQuantity;
    let approvedPages;
    let approvedSeats;
    if (quotaMeta?.kind === 'combined') {
      const pages = parseInt(String(resolveCombinedQuantity(req, 'pages')).trim(), 10);
      const seats = parseInt(String(resolveCombinedQuantity(req, 'seats')).trim(), 10);
      if (!Number.isFinite(pages) || pages < 1) {
        setActionError('Enter a valid pages quantity before approving.');
        setActingId(null);
        return;
      }
      if (!Number.isFinite(seats) || seats < 1) {
        setActionError('Enter a valid seats quantity before approving.');
        setActingId(null);
        return;
      }
      approvedPages = pages;
      approvedSeats = seats;
    } else if (quotaMeta?.kind === 'single') {
      const q = parseInt(String(resolveQuantity(req)).trim(), 10);
      if (!Number.isFinite(q) || q < 1) {
        setActionError(`Enter a valid ${quotaMeta.unit} quantity before approving.`);
        setActingId(null);
        return;
      }
      approvedQuantity = q;
    }
    try {
      await planRequestService.approve(req.id, {
        adminNote: noteById[req.id] || '',
        approvedQuantity,
        approvedPages,
        approvedSeats,
      });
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
      invalidateCaches();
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

  useEffect(() => {
    if (!menuOpenId && !filtersOpen) return undefined;
    const close = () => {
      setMenuOpenId(null);
      setFiltersOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpenId, filtersOpen]);

  return (
    <div className="apr-root">
      <header className="apr-head">
        <h1 className="apr-title">Plan requests</h1>
        <p className="apr-sub">
          Review upgrade and quota requests from organization members. Approving applies the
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
                  { key: 'quota', label: 'Quotas only' },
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
            <Package size={20} />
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
            const menuOpen = menuOpenId === req.id;
            const quotaMeta = isQuotaRequest(req) ? quotaQuantityMeta(reqQuotaKey(req)) : null;
            const requestedQty = parseRequestedQuantity(req.memberNote);
            const requestedCombined = parseCombinedRequestedQuantities(req.memberNote);
            const calloutText = quotaCalloutText(req);

            return (
              <article key={req.id} className="apr-card">
                <div className="apr-card-top">
                  <span
                    className={`apr-type-badge${req.requestType === 'upgrade' ? ' apr-type-badge--upgrade' : ' apr-type-badge--addon'}`}
                  >
                    {req.requestType === 'upgrade' ? (
                      <>
                        <ArrowUp size={13} aria-hidden />
                        Upgrade
                      </>
                    ) : (
                      <>
                        <Package size={13} aria-hidden />
                        Org Request
                      </>
                    )}
                  </span>
                  <div className="apr-card-meta">
                    <span className="apr-card-id">ID: REQ-{req.id}</span>
                    {isPending && (
                      <div className="apr-menu-wrap" onMouseDown={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="apr-menu-btn"
                          aria-label="More actions"
                          aria-expanded={menuOpen}
                          onClick={() => setMenuOpenId(menuOpen ? null : req.id)}
                        >
                          <MoreVertical size={18} />
                        </button>
                        {menuOpen && (
                          <div className="apr-menu-dropdown" role="menu">
                            <button
                              type="button"
                              role="menuitem"
                              className="apr-menu-item apr-menu-item--approve"
                              onClick={() => {
                                setMenuOpenId(null);
                                void handleApprove(req);
                              }}
                            >
                              Approve &amp; apply
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="apr-menu-item apr-menu-item--reject"
                              onClick={() => {
                                setMenuOpenId(null);
                                void handleReject(req);
                              }}
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="apr-org-row">
                  <Building2 size={16} className="apr-org-icon" aria-hidden />
                  <span className="apr-org-name">
                    {req.organizationName || `Org #${req.organizationId}`}
                  </span>
                </div>

                <h2 className="apr-card-headline">{cardHeadline(req)}</h2>

                <div className="apr-meta-grid">
                  <div className="apr-meta-item">
                    <Calendar size={15} className="apr-meta-icon" aria-hidden />
                    <time dateTime={req.createdAt}>{fmtDateShort(req.createdAt)}</time>
                  </div>
                  <div className="apr-meta-item apr-meta-item--user">
                    <RequesterRoleIcon role={req.requesterRole} />
                    <span className="apr-user-name">{req.requesterName || '—'}</span>
                  </div>
                  <div className="apr-meta-item">
                    {req.requestType === 'upgrade' ? (
                      <Star size={15} className="apr-meta-icon" aria-hidden />
                    ) : (
                      <Package size={15} className="apr-meta-icon" aria-hidden />
                    )}
                    <span>{targetTag(req)}</span>
                  </div>
                  <div className="apr-meta-item apr-meta-item--status">
                    <span className={`apr-badge apr-badge--${req.status}`}>
                      {statusLabel(req.status)}
                    </span>
                  </div>
                </div>

                {(calloutText || (req.adminNote && !isPending)) && !(isPending && quotaMeta) && (
                  <div className={`apr-callout apr-callout--${req.status}`}>
                    {calloutText && <p className="apr-callout-text">{calloutText}</p>}
                    {req.adminNote && !isPending && (
                      <p className="apr-callout-text apr-callout-text--admin">{req.adminNote}</p>
                    )}
                  </div>
                )}

                {req.reviewedAt && (
                  <div className="apr-expiry">
                    <Clock size={14} aria-hidden />
                    <span>
                      Reviewed on: <time dateTime={req.reviewedAt}>{fmtDate(req.reviewedAt)}</time>
                    </span>
                  </div>
                )}

                {!isPending && (
                  <div className="apr-details-panel">
                    <div className="apr-details-row">
                      <Calendar size={14} aria-hidden />
                      <span>Requested {fmtDate(req.createdAt)}</span>
                    </div>
                    {req.requesterEmail && (
                      <div className="apr-details-row">
                        <RequesterRoleIcon role={req.requesterRole} small />
                        <span>{req.requesterEmail}</span>
                      </div>
                    )}
                  </div>
                )}

                {isPending && (
                  <div className="apr-review-panel">
                    {quotaMeta?.kind === 'combined' && (
                      <div className="apr-quantity-grid">
                        <div className="apr-quantity-block">
                          <label className="apr-note-label" htmlFor={`qty-${req.id}-pages`}>
                            {quotaMeta.pages.label}
                            {requestedCombined?.pages != null && (
                              <span className="apr-quantity-hint-inline">
                                {' '}
                                ({requestedCombined.pages.toLocaleString('en-US')} requested)
                              </span>
                            )}
                          </label>
                          <input
                            id={`qty-${req.id}-pages`}
                            type="text"
                            className="apr-quantity-input"
                            inputMode="numeric"
                            autoComplete="off"
                            aria-label={quotaMeta.pages.label}
                            title={quotaMeta.pages.hint}
                            value={resolveCombinedQuantity(req, 'pages')}
                            onChange={(e) =>
                              setQuantityById((prev) => ({
                                ...prev,
                                [`${req.id}-pages`]: e.target.value.replace(/[^\d]/g, ''),
                              }))
                            }
                          />
                        </div>
                        <div className="apr-quantity-block">
                          <label className="apr-note-label" htmlFor={`qty-${req.id}-seats`}>
                            {quotaMeta.seats.label}
                            {requestedCombined?.seats != null && (
                              <span className="apr-quantity-hint-inline">
                                {' '}
                                ({requestedCombined.seats.toLocaleString('en-US')} requested)
                              </span>
                            )}
                          </label>
                          <input
                            id={`qty-${req.id}-seats`}
                            type="text"
                            className="apr-quantity-input"
                            inputMode="numeric"
                            autoComplete="off"
                            aria-label={quotaMeta.seats.label}
                            title={quotaMeta.seats.hint}
                            value={resolveCombinedQuantity(req, 'seats')}
                            onChange={(e) =>
                              setQuantityById((prev) => ({
                                ...prev,
                                [`${req.id}-seats`]: e.target.value.replace(/[^\d]/g, ''),
                              }))
                            }
                          />
                        </div>
                      </div>
                    )}
                    {quotaMeta?.kind === 'single' && (
                      <div className="apr-quantity-block">
                        <label className="apr-note-label" htmlFor={`qty-${req.id}`}>
                          {quotaMeta.label}
                          {requestedQty != null && (
                            <span className="apr-quantity-hint-inline">
                              {' '}
                              ({requestedQty.toLocaleString('en-US')} {quotaMeta.unit} requested)
                            </span>
                          )}
                        </label>
                        <input
                          id={`qty-${req.id}`}
                          type="text"
                          className="apr-quantity-input"
                          inputMode="numeric"
                          autoComplete="off"
                          aria-label={quotaMeta.label}
                          title={quotaMeta.hint}
                          value={resolveQuantity(req)}
                          onChange={(e) =>
                            setQuantityById((prev) => ({
                              ...prev,
                              [req.id]: e.target.value.replace(/[^\d]/g, ''),
                            }))
                          }
                        />
                      </div>
                    )}
                    <div className="apr-note-block">
                      <label className="apr-note-label" htmlFor={`note-${req.id}`}>
                        Admin note (optional)
                      </label>
                      <textarea
                        id={`note-${req.id}`}
                        className="apr-note-input apr-note-input--compact"
                        rows={1}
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
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
