import { useMemo, useRef, useState, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  RefreshCw, Users, ShieldCheck, CheckCircle, Mail, Search, Pencil,
  Trash2, MoreVertical, X, UserPlus, Key, Eye, EyeOff, Sparkles, LogIn,
  FilePlus, Download, Upload, Settings, AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useOrgTeamQuery } from '../../hooks/queries/useOrgTeamQuery';
import { useOrgActivitiesQuery } from '../../hooks/queries/useOrgActivitiesQuery';
import { useUsageQuery } from '../../hooks/queries/useUsageQuery';
import { orgTeamService } from '../../services/orgTeamService';
import useAppDispatch from '../../hooks/useAppDispatch';
import useAppSelector from '../../hooks/useAppSelector';
import {
  selectOTSearch,
  selectOTRoleFilter,
  selectOTEditingMemberId,
  selectOTError,
  setSearch,
  setRoleFilter,
  closeModal,
  openEditModal,
  setError as setOTError,
  clearError as clearOTError,
} from '../../features/orgTeam/orgTeamSlice';
import ConfirmModal from '../../components/Loadingmodal';
import OrgLogoAvatar from '../../components/admin/OrgLogoAvatar';
import { phoneForApi, phoneForInput, validateOptionalPhone } from '../../utils/phoneValidation';
import './OrgTeam.css';

/* ─── Toast notification system ──────────────────────────── */
let _toastId = 0;
function useToast() {
  const [toasts, setToasts] = useState([]);

  const push = useCallback((message, type = 'success') => {
    const id = ++_toastId;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return { toasts, push, dismiss };
}

function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div className="ot-toast-container">
      {toasts.map((t) => (
        <div key={t.id} className={`ot-toast ot-toast--${t.type}`}>
          {t.type === 'success' && <CheckCircle size={16} />}
          {t.type === 'error'   && <AlertCircle size={16} />}
          {t.type === 'info'    && <Mail size={16} />}
          <span>{t.message}</span>
          <button className="ot-toast-close" onClick={() => onDismiss(t.id)}>
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}

/* ─── helpers ─────────────────────────────────────────────── */
function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

function fmtRelative(iso) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return fmtDate(iso);
}

const AVATAR_COLORS = ['#6366f1','#10b981','#f59e0b','#ef4444','#8b5cf6','#0ea5e9','#ec4899'];
function avatarColor(str) {
  if (!str) return AVATAR_COLORS[0];
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) & 0xffffffff;
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

function generatePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%';
  let pwd = '';
  for (let i = 0; i < 12; i++) pwd += chars.charAt(Math.floor(Math.random() * chars.length));
  return pwd;
}

function activityMeta(a) {
  const actor = a.actorName || a.actorEmail || 'Unknown';
  const action = a.action || '';
  const summary = a.summary || '';
  if (action.startsWith('user.create') || action.includes('join'))
    return { Icon: UserPlus,     bg: '#eff6ff', color: '#3b82f6', title: `${actor} joined`,      detail: summary || 'Invited as member' };
  if (action.startsWith('user.login') || action.includes('login'))
    return { Icon: LogIn,       bg: '#f0fdf4', color: '#10b981', title: `${actor} signed in`,   detail: summary || '' };
  if (action.startsWith('user.role') || action.includes('role'))
    return { Icon: ShieldCheck, bg: '#fff7ed', color: '#f97316', title: 'Role changed',          detail: summary || actor };
  if (action.includes('invite'))
    return { Icon: Mail,        bg: '#f5f3ff', color: '#8b5cf6', title: 'Invite re-sent',        detail: a.actorEmail || actor };
  if (action.startsWith('pdf.upload') || action.includes('upload'))
    return { Icon: Upload,      bg: '#eff6ff', color: '#3b82f6', title: `${actor} uploaded`,    detail: summary || 'PDF document' };
  if (action.startsWith('pdf.delete') || action.includes('delete'))
    return { Icon: Trash2,       bg: '#fef2f2', color: '#ef4444', title: `${actor} deleted`,     detail: summary || 'A file was removed' };
  if (action.startsWith('epub.export') || action.includes('export'))
    return { Icon: Download,    bg: '#f0fdf4', color: '#10b981', title: `${actor} exported`,    detail: summary || 'EPUB export' };
  if (action.startsWith('conversion') || action.includes('convert'))
    return { Icon: FilePlus, bg: '#fefce8', color: '#ca8a04', title: `${actor} converted`,   detail: summary || 'Conversion job' };
  if (action.startsWith('user.delete') || action.includes('removed'))
    return { Icon: Users,   bg: '#fef2f2', color: '#ef4444', title: 'User removed',          detail: summary || actor };
  return   { Icon: Settings,         bg: '#f3f4f6', color: '#6b7280', title: summary || action || 'Activity', detail: actor };
}

/* ─── StatCard ────────────────────────────────────────────── */
const StatCard = ({ icon, label, value, accent, subtitle }) => (
  <div className="ot-stat-card" style={{ '--accent': accent }}>
    <div className="ot-stat-icon">{icon}</div>
    <div className="ot-stat-body">
      <span className="ot-stat-label">{label}</span>
      <span className="ot-stat-value">{value}</span>
      {subtitle && <span className="ot-stat-subtitle">{subtitle}</span>}
    </div>
  </div>
);

/* ─── Role badge ──────────────────────────────────────────── */
const ROLE_META = {
  org_admin: { label: 'Org Admin', bg: '#fff7ed', color: '#ea580c', border: '#fed7aa', Icon: ShieldCheck },
  member:    { label: 'Member',    bg: '#f0fdf4', color: '#16a34a', border: '#bbf7d0', Icon: Users },
};

const RoleBadge = ({ role }) => {
  const meta = ROLE_META[role] || { label: role, bg: '#f3f4f6', color: '#6b7280', border: '#e5e7eb', Icon: Users };
  const { label, bg, color, border, Icon } = meta;
  return (
    <span className="ot-role-badge" style={{ background: bg, color, border: `1px solid ${border}` }}>
      <Icon size={11} /> {label}
    </span>
  );
};

/* ─── Row actions dropdown ────────────────────────────────── */
const DROPDOWN_WIDTH  = 220;
const DROPDOWN_HEIGHT = 280; // approx max height

const RowMenu = ({ member, currentUserId, onEdit, onDelete, onChangeRole, busyId }) => {
  const [open, setOpen] = useState(false);
  const [pos,  setPos]  = useState({ top: 0, left: 0 });
  const btnRef  = useRef(null);
  const menuRef = useRef(null);
  const isBusy  = busyId === member.id;

  // Close on outside click or scroll
  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (
        menuRef.current && !menuRef.current.contains(e.target) &&
        btnRef.current  && !btnRef.current.contains(e.target)
      ) setOpen(false);
    };
    const closeScroll = () => setOpen(false);
    document.addEventListener('mousedown', close);
    window.addEventListener('scroll', closeScroll, true);
    return () => {
      document.removeEventListener('mousedown', close);
      window.removeEventListener('scroll', closeScroll, true);
    };
  }, [open]);

  const handleToggle = (e) => {
    e.stopPropagation();
    if (isBusy) return;
    if (open) { setOpen(false); return; }

    const rect       = btnRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const top        = spaceBelow < DROPDOWN_HEIGHT + 8
      ? rect.top - DROPDOWN_HEIGHT - 4
      : rect.bottom + 6;
    const left = Math.min(
      rect.right - DROPDOWN_WIDTH,
      window.innerWidth - DROPDOWN_WIDTH - 8
    );
    setPos({ top, left });
    setOpen(true);
  };

  const isSelf = member.id === currentUserId;
  const roleOptions = [
    { value: 'org_admin', label: 'Set as Org Admin' },
    { value: 'member',    label: 'Set as Member' },
  ].filter((r) => r.value !== member.role);

  function close() { setOpen(false); }

  return (
    <div className="ot-row-menu" ref={btnRef}>
      <button
        className={`ot-icon-btn${isBusy ? ' ot-icon-btn--busy' : ''}`}
        onClick={handleToggle}
        aria-haspopup="true"
        aria-expanded={open}
        title={isBusy ? 'Processing…' : 'More options'}
        disabled={isBusy}
      >
        {isBusy
          ? <RefreshCw size={15} className="ot-spin" />
          : <MoreVertical size={16} />}
      </button>

      {open && !isBusy && createPortal(
        <div
          ref={menuRef}
          className="ot-dropdown"
          style={{ position: 'fixed', top: pos.top, left: pos.left, width: DROPDOWN_WIDTH }}
          onClick={(e) => e.stopPropagation()}
        >
          <button className="ot-dropdown-item" onClick={() => { close(); onEdit(member); }}>
            <Pencil size={15} /> Edit user
          </button>
          {!isSelf && roleOptions.length > 0 && (
            <>
              <div className="ot-dropdown-divider" />
              {roleOptions.map((r) => (
                <button key={r.value} className="ot-dropdown-item"
                  onClick={() => { close(); onChangeRole(member, r.value); }}>
                  <ShieldCheck size={15} /> {r.label}
                </button>
              ))}
            </>
          )}
          {!isSelf && (
            <>
              <div className="ot-dropdown-divider" />
              <button className="ot-dropdown-item ot-dropdown-item--danger"
                onClick={() => { close(); onDelete(member); }}>
                <Trash2 size={15} /> Remove
              </button>
            </>
          )}
        </div>,
        document.body
      )}
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   MODALS
═══════════════════════════════════════════════════════════ */

/* ─── shared modal backdrop ──────────────────────────────── */
function ModalBackdrop({ onClose, children }) {
  return (
    <div className="qa-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog" aria-modal="true">
      <div className="qa-modal-box">
        {children}
      </div>
    </div>
  );
}

function ModalHeader({ icon, title, onClose }) {
  return (
    <div className="qa-modal-header">
      <div className="qa-modal-header-left">
        <span className="qa-modal-header-icon">{icon}</span>
        <h2 className="qa-modal-title">{title}</h2>
      </div>
      <button className="qa-modal-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
    </div>
  );
}

/* ─── Edit User Modal ─────────────────────────────────────── */
function EditUserModal({ member, onClose, onSaved }) {
  const [name, setName]         = useState(member.name || '');
  const [phone, setPhone]       = useState(() => phoneForInput(member.phoneNumber));
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd]   = useState(false);
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState('');

  async function handleSave(e) {
    e.preventDefault();
    if (!name.trim()) { setError('Name is required'); return; }
    const phoneErr = validateOptionalPhone(phone);
    if (phoneErr) { setError(phoneErr); return; }
    if (password && (password.length < 6 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password))) {
      setError('Password must be at least 6 characters and include both letters and numbers.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const body = {
        name: name.trim(),
        phoneNumber: phone.trim() ? phoneForApi(phone) : null,
      };
      if (password) body.password = password;
      await orgTeamService.updateUser(member.id, body);
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalBackdrop onClose={onClose}>
      <ModalHeader icon={<Pencil size={18} />} title="Edit User" onClose={onClose} />
      <form onSubmit={handleSave} className="qa-modal-body">
        {error && <div className="qa-modal-error"><AlertCircle size={15} />{error}</div>}
        <div className="qa-form-group">
          <label className="qa-label">Name <span className="qa-required">*</span></label>
          <input className="qa-input" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="qa-form-group">
          <label className="qa-label">Email</label>
          <input className="qa-input" type="email" value={member.email || ''} readOnly disabled aria-readonly="true" />
          <p className="qa-field-hint">Login email cannot be changed here.</p>
        </div>
        <div className="qa-form-group">
          <label className="qa-label">Phone <span className="qa-optional">(optional)</span></label>
          <input
            className="qa-input"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="10 digits, e.g. 9876543210"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
          />
        </div>
        <div className="qa-form-group">
          <label className="qa-label">New Password <span className="qa-optional">(leave blank to keep current)</span></label>
          <div className="qa-input-row">
            <input className="qa-input" type={showPwd ? 'text' : 'password'} placeholder="••••••••"
              value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className="qa-icon-btn" onClick={() => setShowPwd((v) => !v)}>
              {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
            <button type="button" className="qa-icon-btn" onClick={() => setPassword(generatePassword())} title="Generate">
              <Key size={16} />
            </button>
          </div>
        </div>
        <div className="qa-modal-footer">
          <button type="button" className="qa-btn qa-btn--ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="qa-btn qa-btn--primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
}

/* ═══════════════════════════════════════════════════════════
   MAIN PAGE
═══════════════════════════════════════════════════════════ */
export default function OrgTeam() {
  const { user, refreshUser } = useAuth();
  const { toasts, push: toast, dismiss: dismissToast } = useToast();

  const dispatch = useAppDispatch();

  // ── Redux UI state ────────────────────────────────────────────
  const search      = useAppSelector(selectOTSearch);
  const roleFilter  = useAppSelector(selectOTRoleFilter);
  const editingMemberId = useAppSelector(selectOTEditingMemberId);
  const reduxError  = useAppSelector(selectOTError);

  // ── React Query (server state) ────────────────────────────────
  const { members, isLoading: loading, error: fetchError, refresh } = useOrgTeamQuery();
  const { license: licenseData } = useUsageQuery();
  const { activities: allActivities } = useOrgActivitiesQuery({ enabled: true });
  const activities = (allActivities || []).slice(0, 5); // sidebar shows last 5

  const displayError = reduxError || fetchError || '';

  const load = useCallback(async () => {
    dispatch(clearOTError());
    await refresh();
  }, [dispatch, refresh]);

  const [busyId, setBusyId]     = useState(null);
  const [creating, setCreating] = useState(false);

  // Invite form
  const [name, setName]           = useState('');
  const [email, setEmail]         = useState('');
  const [password, setPassword]   = useState('');
  const [phoneNumber, setPhone]   = useState('');
  const [role, setRole]           = useState('member');
  const [showPassword, setShowPwd] = useState(false);

  // Remove confirmation modal (local — not a "feature" modal)
  const [removeModal, setRemoveModal] = useState({ open: false, member: null, loading: false });

  const canEdit = useMemo(() => user?.role === 'org_admin', [user]);

  const totalMembers  = members.length;
  const admins        = members.filter((m) => m.role === 'org_admin').length;
  const activeMembers = members.filter((m) => m.status === 'active' || !m.status).length;
  const memberCount   = members.filter((m) => m.role === 'member').length;

  // Form-level validation error (shown inline near the button)
  const [formError, setFormError] = useState('');
  const [createSuccess, setCreateSuccess] = useState('');

  async function create(e) {
    e.preventDefault();
    setFormError('');
    setCreateSuccess('');

    // Client-side validation matching backend rules
    if (!name.trim() || name.trim().length < 2) {
      setFormError('Name must be at least 2 characters.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setFormError('Password is required.');
      return;
    }
    if (password.length < 6 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setFormError('Password must be at least 6 characters and include both letters and numbers.');
      return;
    }
    const phoneErr = validateOptionalPhone(phoneNumber);
    if (phoneErr) {
      setFormError(phoneErr);
      return;
    }

    setCreating(true);
    try {
      await orgTeamService.createUser({
        name: name.trim(),
        email: email.trim(),
        password,
        phoneNumber: phoneForApi(phoneNumber),
        role,
      });
      setName(''); setEmail(''); setPassword(''); setPhone(''); setRole('member'); setShowPwd(false);
      setCreateSuccess(`User "${name.trim()}" created successfully.`);
      setTimeout(() => setCreateSuccess(''), 4000);
      await refresh();
      await refreshUser();
    } catch (e) {
      setFormError(e.response?.data?.error || e.message || 'Failed to create user');
    } finally {
      setCreating(false);
    }
  }

  function remove(member) {
    setRemoveModal({ open: true, member, loading: false });
  }

  async function confirmRemove() {
    const { member } = removeModal;
    setRemoveModal((prev) => ({ ...prev, loading: true }));
    setBusyId(member.id);
    dispatch(clearOTError());
    try {
      await orgTeamService.deleteUser(member.id);
      setRemoveModal({ open: false, member: null, loading: false });
      toast(`${member.name || member.email} has been removed.`, 'success');
      await refresh();
    } catch (e) {
      const msg = e.response?.data?.error || e.message || 'Failed to remove user';
      setRemoveModal({ open: false, member: null, loading: false });
      dispatch(setOTError(msg));
      toast(msg, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function changeRole(member, newRole) {
    setBusyId(member.id);
    dispatch(clearOTError());
    try {
      await orgTeamService.changeRole(member.id, newRole);
      const roleLabel = newRole.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      toast(`${member.name || member.email} is now ${roleLabel}.`, 'success');
      await refresh();
    } catch (e) {
      const msg = e.response?.data?.error || e.message || 'Failed to update role';
      dispatch(setOTError(msg));
      toast(msg, 'error');
    } finally {
      setBusyId(null);
    }
  }

  const filtered = members.filter((m) => {
    const matchSearch = !search ||
      (m.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (m.email || '').toLowerCase().includes(search.toLowerCase());
    const matchRole = roleFilter === 'all' || m.role === roleFilter;
    return matchSearch && matchRole;
  });

  return (
    <div className="ot-page">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <div className="ot-header">
        <div className="ot-header-left">
          <h1 className="ot-title">Team Members</h1>
        </div>
       
      </div>

      {/* ── Error banner ── */}
      {displayError && (
        <div className="ot-error">
          <span>{displayError}</span>
          <button className="ot-error-close" onClick={() => dispatch(clearOTError())}><X size={14} /></button>
        </div>
      )}

      {/* ── Stat cards ── */}
      <div className="ot-stats">
        <StatCard icon={<Users size={20} />}       label="TOTAL MEMBERS"  value={loading ? '—' : totalMembers}  accent="#6366f1" />
        <StatCard icon={<ShieldCheck size={20} />} label="ADMINS"         value={loading ? '—' : admins}        accent="#f59e0b" />
        <StatCard icon={<CheckCircle size={20} />} label="ACTIVE"         value={loading ? '—' : activeMembers} accent="#10b981" />
        <StatCard icon={<Mail size={20} />}        label="PENDING INVITES" value={loading ? '—' : '0'}          accent="#8b5cf6"
          subtitle={licenseData?.seats ? `Seats: ${licenseData.seats.used} / ${licenseData.seats.limit ?? '25'}` : 'Seats: — / —'} />
      </div>

      {/* ── Two-column layout ── */}
      <div className="ot-body">

        {/* ── Left column ── */}
        <div className="ot-main">

          {/* Invite form */}
          {canEdit && (
            <div className="ot-card" id="ot-create-section">
              <div className="ot-card-header">
                <div className="ot-card-header-left">
                  <UserPlus size={18} />
                  <div>
                    <div className="ot-card-title">Invite user</div>
                    <div className="ot-card-subtitle">Create credentials and grant access</div>
                  </div>
                </div>
              </div>

              <form onSubmit={create}>
                <div className="ot-form-row">
                  <div className="ot-form-group">
                    <label className="ot-label">Name <span className="ot-required">*</span></label>
                    <input className="ot-input" placeholder="Jane Doe" value={name} onChange={(e) => setName(e.target.value)} required />
                  </div>
                  <div className="ot-form-group">
                    <label className="ot-label">Email <span className="ot-required">*</span></label>
                    <input className="ot-input" type="email" placeholder="jane@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </div>
                </div>
                <div className="ot-form-row">
                  <div className="ot-form-group">
                    <label className="ot-label">Password <span className="ot-required">*</span></label>
                    <div className="ot-input-with-icon">
                      <input className="ot-input" type={showPassword ? 'text' : 'password'} placeholder="••••••••"
                        value={password} onChange={(e) => setPassword(e.target.value)} required />
                      <button type="button" className="ot-input-icon-btn" onClick={() => setShowPwd(!showPassword)}>
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                      <button type="button" className="ot-input-icon-btn" onClick={() => setPassword(generatePassword())} title="Generate">
                        <Key size={16} />
                      </button>
                    </div>
                    {/* Password strength bar */}
                    {password && (() => {
                      const hasLen    = password.length >= 6;
                      const hasLetter = /[A-Za-z]/.test(password);
                      const hasNumber = /[0-9]/.test(password);
                      const score     = [hasLen, hasLetter, hasNumber].filter(Boolean).length;
                      const labels    = ['', 'Weak', 'Fair', 'Strong'];
                      const colors    = ['', '#ef4444', '#f59e0b', '#10b981'];
                      return (
                        <div className="ot-pwd-strength">
                          <div className="ot-pwd-bars">
                            {[1,2,3].map(i => (
                              <div key={i} className="ot-pwd-bar"
                                style={{ background: i <= score ? colors[score] : '#e5e7eb' }} />
                            ))}
                          </div>
                          <span className="ot-pwd-label" style={{ color: colors[score] }}>
                            {labels[score]}
                            {score < 3 && ' — needs letters + numbers, min 6 chars'}
                          </span>
                        </div>
                      );
                    })()}
                    <div className="ot-field-hint" onClick={() => setPassword(generatePassword())}>
                      <Sparkles size={11} /> Generate strong password
                    </div>                  </div>
                  <div className="ot-form-group">
                    <label className="ot-label">Phone <span className="ot-optional">(optional)</span></label>
                    <input
                      className="ot-input"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      placeholder="10 digits, e.g. 9876543210"
                      value={phoneNumber}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    />
                  </div>
                </div>
                <div className="ot-form-group">
                  <label className="ot-label">Role</label>
                  <div className="ot-role-selector">
                    {[
                      { value: 'org_admin', label: 'Org Admin', desc: 'Full access to settings, billing & members', Icon: ShieldCheck },
                      { value: 'member',    label: 'Member',    desc: 'Standard workspace access (plan features)',  Icon: Users },
                    ].map(({ value, label, desc, Icon }) => (
                      <label key={value} className={`ot-role-option${role === value ? ' ot-role-option--selected' : ''}`}>
                        <input type="radio" name="role" value={value} checked={role === value} onChange={(e) => setRole(e.target.value)} />
                        <div className="ot-role-option-icon"><Icon size={18} /></div>
                        <div className="ot-role-option-body">
                          <div className="ot-role-option-title">{label}</div>
                          <div className="ot-role-option-desc">{desc}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="ot-form-footer">
                  {/* Inline error — right above the buttons so it's impossible to miss */}
                  {formError && (
                    <div className="ot-form-error">
                      <AlertCircle size={14} />
                      {formError}
                    </div>
                  )}
                  {createSuccess && (
                    <div className="ot-form-success">
                      <CheckCircle size={14} />
                      {createSuccess}
                    </div>
                  )}
                  <div className="ot-form-footer-btns">
                    <button className="ot-btn-ghost" type="button"
                      onClick={() => { setName(''); setEmail(''); setPassword(''); setPhone(''); setRole('member'); setFormError(''); setCreateSuccess(''); }}>
                      Reset
                    </button>
                    <button className="ot-btn-primary" type="submit"
                      disabled={creating || !name.trim() || !email.trim() || !password.trim()}>
                      {creating
                        ? <><RefreshCw size={14} className="ot-spin" /> Creating…</>
                        : <><UserPlus size={14} /> Create user</>}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Members table */}
          <div className="ot-card ot-card--table">
            <div className="ot-table-header">
              <div>
                <div className="ot-card-title">Members</div>
                <div className="ot-card-subtitle">{filtered.length} of {totalMembers} users</div>
              </div>
              <div className="ot-table-header-actions">
                <div className="ot-search-wrap">
                  <Search className="ot-search-icon" size={14} />
                  <input className="ot-search" placeholder="Search by name or email" value={search} onChange={(e) => dispatch(setSearch(e.target.value))} />
                </div>
                <select className="ot-role-filter" value={roleFilter} onChange={(e) => dispatch(setRoleFilter(e.target.value))}>
                  <option value="all">All roles</option>
                  <option value="org_admin">Org Admin</option>
                  <option value="member">Member</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="ot-skeleton-rows">
                {[1,2,3,4].map((i) => (
                  <div key={i} className="ot-skeleton-row">
                    <div className="ot-shimmer" style={{ width:40, height:40, borderRadius:'50%', flexShrink:0 }} />
                    <div className="ot-shimmer" style={{ width:'20%', height:14, borderRadius:6 }} />
                    <div className="ot-shimmer" style={{ width:'18%', height:12, borderRadius:6 }} />
                    <div className="ot-shimmer" style={{ width:'12%', height:12, borderRadius:6 }} />
                    <div className="ot-shimmer" style={{ width:'12%', height:22, borderRadius:20 }} />
                    <div className="ot-shimmer" style={{ width:'10%', height:20, borderRadius:20 }} />
                    <div className="ot-shimmer" style={{ width:'10%', height:12, borderRadius:6 }} />
                    <div className="ot-shimmer" style={{ width:32, height:32, borderRadius:8 }} />
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="ot-empty">
                <Users size={40} />
                <p>{search ? 'No members match your search.' : 'No members yet. Invite your first team member above.'}</p>
              </div>
            ) : (
              <table className="ot-table">
                <thead>
                  <tr><th>USER</th><th>EMAIL</th><th>PHONE</th><th>ROLE</th><th>STATUS</th><th>LAST ACTIVE</th><th></th></tr>
                </thead>
                <tbody>
                  {filtered.map((m) => {
                    const isBusy = busyId === m.id;
                    const isSelf = m.id === user?.id;
                    const initial = (m.name || '?').charAt(0).toUpperCase();
                    const avatarBg = avatarColor(m.name || m.email);
                    return (
                      <tr key={m.id} className={isBusy ? 'ot-row--busy' : ''}>
                        <td className="ot-td-user">
                          <div className="ot-user-cell">
                            <div className="ot-user-avatar" style={{ background: user?.organizationLogoUrl ? 'transparent' : avatarBg }}>
                              {user?.organizationLogoUrl
                                ? <OrgLogoAvatar name={user.organizationName || ''} logoUrl={user.organizationLogoUrl} size={36} className="ot-org-logo" />
                                : initial}
                            </div>
                            <div className="ot-user-info">
                              <div className="ot-user-name">
                                {m.name}
                                {isSelf && <span className="ot-you-badge">You</span>}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="ot-td-email">{m.email}</td>
                        <td className="ot-td-phone">{m.phoneNumber || '—'}</td>
                        <td><RoleBadge role={m.role} /></td>
                        <td>
                          <span className={`ot-status-badge ${m.status === 'invited' ? 'ot-status-invited' : 'ot-status-active'}`}>
                            {m.status === 'invited' ? '● Invited' : '● Active'}
                          </span>
                        </td>
                        <td className="ot-td-date">{fmtRelative(m.lastActive || m.createdAt || m.created_at)}</td>
                        <td>
                          <div className="ot-row-actions">
                            {canEdit && (
                              <RowMenu member={m} currentUserId={user?.id}
                                onEdit={(mem) => dispatch(openEditModal(mem.id))}
                                onDelete={remove}
                                onChangeRole={changeRole}
                                busyId={busyId} />
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* ── Right sidebar ── */}
        <aside className="ot-sidebar">

          {/* Role distribution */}
          <div className="ot-sidebar-card">
            <div className="ot-sidebar-header">
              <div className="ot-sidebar-title">Role distribution</div>
              <span className="ot-sidebar-count">{totalMembers} total</span>
            </div>
            {totalMembers > 0 ? (
              <>
                <div className="ot-role-chart-bar">
                  <div className="ot-role-chart-segment ot-role-chart-admin"   style={{ width: `${(admins/totalMembers)*100}%` }} title={`Org Admin: ${admins}`} />
                  <div className="ot-role-chart-segment ot-role-chart-member" style={{ width: `${(memberCount/totalMembers)*100}%` }} title={`Member: ${memberCount}`} />
                </div>
                <div className="ot-role-chart-legend">
                  <div className="ot-role-chart-row">
                    <div className="ot-role-chart-item"><span className="ot-role-chart-dot ot-role-chart-dot-admin" /><span className="ot-role-chart-label">Org Admin</span><span className="ot-role-chart-value">{admins}</span></div>
                    <div className="ot-role-chart-item"><span className="ot-role-chart-dot ot-role-chart-dot-member" /><span className="ot-role-chart-label">Member</span><span className="ot-role-chart-value">{memberCount}</span></div>
                  </div>
                </div>
              </>
            ) : (
              <div className="ot-sidebar-empty">No members yet</div>
            )}
            {licenseData?.seats && licenseData.seats.limit != null && (
              <div className="ot-seat-usage">
                <div className="ot-seat-usage-header">
                  <span>Workspace seats</span>
                  <span className="ot-seat-pct">{Math.round((licenseData.seats.used/licenseData.seats.limit)*100)}%</span>
                </div>
                <div className="ot-seat-bar">
                  <div className="ot-seat-bar-fill" style={{ width: `${Math.min(100,(licenseData.seats.used/licenseData.seats.limit)*100)}%` }} />
                </div>
                <div className="ot-seat-label">{licenseData.seats.used} / {licenseData.seats.limit} seats used</div>
              </div>
            )}
          </div>

          {/* Recent activity */}
          <div className="ot-sidebar-card ot-activity-card">
            <div className="ot-sidebar-header">
              <div className="ot-activity-title-row">
                <Sparkles size={17} className="ot-activity-spark" />
                <span className="ot-sidebar-title">Recent activity</span>
              </div>
            </div>
            {loading ? (
              <div className="ot-activity-skeleton">
                {[1,2,3].map((i) => (
                  <div key={i} className="ot-activity-skeleton-row">
                    <div className="ot-shimmer" style={{ width:44, height:44, borderRadius:14, flexShrink:0 }} />
                    <div style={{ flex:1, display:'flex', flexDirection:'column', gap:7 }}>
                      <div className="ot-shimmer" style={{ width:'65%', height:13, borderRadius:6 }} />
                      <div className="ot-shimmer" style={{ width:'45%', height:11, borderRadius:6 }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : activities.length === 0 ? (
              <div className="ot-sidebar-empty">No recent activity</div>
            ) : (
              <div className="ot-activity-list">
                {activities.map((a, idx) => {
                  const { Icon, bg, color, title, detail } = activityMeta(a);
                  const isLast = idx === activities.length - 1;
                  return (
                    <div key={a.id} className={`ot-activity-item${isLast ? ' ot-activity-item--last' : ''}`}>
                      <div className="ot-activity-icon-col">
                        <div className="ot-activity-icon-bubble" style={{ background: bg }}><Icon size={18} style={{ color }} /></div>
                        {!isLast && <div className="ot-activity-connector" />}
                      </div>
                      <div className="ot-activity-body">
                        <div className="ot-activity-row">
                          <span className="ot-activity-title">{title}</span>
                          <span className="ot-activity-time">{fmtRelative(a.createdAt)}</span>
                        </div>
                        {detail && <div className="ot-activity-detail">{detail}</div>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </aside>
      </div>

      {/* ── Modals ── */}
      {editingMemberId && (
        <EditUserModal
          member={members.find(m => m.id === editingMemberId) || {}}
          onClose={() => dispatch(closeModal())}
          onSaved={() => {
            const mem = members.find(m => m.id === editingMemberId);
            toast(`${mem?.name || mem?.email || 'User'} updated successfully.`, 'success');
            load();
            dispatch(closeModal());
          }}
        />
      )}

      {/* ── Remove member confirmation modal ── */}
      <ConfirmModal
        isOpen={removeModal.open}
        onClose={() => setRemoveModal({ open: false, member: null, loading: false })}
        onConfirm={confirmRemove}
        title="Confirm Removal"
        subtitle="This action cannot be undone."
        message={
          removeModal.member
            ? `Remove "${removeModal.member.name || removeModal.member.email}" from the organization? This cannot be undone.`
            : ''
        }
        confirmLabel="Remove"
        cancelLabel="Cancel"
        variant="danger"
        loading={removeModal.loading}
      />
    </div>
  );
}
