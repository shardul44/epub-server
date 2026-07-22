import { useRef, useState } from 'react';
import { Upload, Trash2, UserCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { uploadMyAvatarRequest, removeMyAvatarRequest } from '../../features/auth/authAPI';
import OrgLogoAvatar from '../../components/admin/OrgLogoAvatar';
import useAppDispatch from '../../hooks/useAppDispatch';
import { showToast } from '../../slices/uiSlice';

const ACCEPT = '.png,.jpg,.jpeg,.svg,.webp,image/png,image/jpeg,image/svg+xml,image/webp';
const MAX_BYTES = 2 * 1024 * 1024;

function validateAvatarFile(file) {
  if (!file) return 'No file selected';
  const name = (file.name || '').toLowerCase();
  if (!/\.(png|jpe?g|svg|webp)$/.test(name)) {
    return 'Logo must be PNG, JPG, SVG, or WebP';
  }
  if (file.size > MAX_BYTES) {
    return 'Logo must be 2 MB or smaller';
  }
  return '';
}

/**
 * Platform admin profile logo — upload / replace / remove own avatar.
 * Shown under Settings → Profile.
 */
export default function AdminProfileSettings() {
  const { user, setUser } = useAuth();
  const dispatch = useAppDispatch();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const upload = async (file) => {
    setError('');
    const msg = validateAvatarFile(file);
    if (msg) {
      setError(msg);
      return;
    }
    setBusy(true);
    try {
      const updated = await uploadMyAvatarRequest(file);
      setUser(updated);
      dispatch(showToast({ type: 'success', message: 'Profile logo updated.' }));
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Upload failed');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const remove = async () => {
    setError('');
    setBusy(true);
    try {
      const updated = await removeMyAvatarRequest();
      setUser(updated);
      dispatch(showToast({ type: 'success', message: 'Profile logo removed.' }));
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Remove failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pst-profile">
      <div className="pst-profile-card">
        <div className="pst-profile-card-head">
          <UserCircle size={20} aria-hidden />
          <div>
            <h2 className="pst-profile-title">My profile logo</h2>
            <p className="pst-profile-sub">
              This logo appears in the sidebar and on User Management for your account.
              PNG, JPG, SVG, or WebP — max 2 MB.
            </p>
          </div>
        </div>

        <div className="pst-profile-body">
          <div className="pst-profile-avatar-wrap" aria-hidden>
            <OrgLogoAvatar
              name={user?.name || user?.email || 'Admin'}
              logoUrl={user?.avatarUrl}
              size={72}
              className="pst-profile-avatar"
            />
          </div>

          <div className="pst-profile-meta">
            <div className="pst-profile-name">{user?.name || 'Admin'}</div>
            {user?.email && <div className="pst-profile-email">{user.email}</div>}
          </div>

          <div className="pst-profile-actions">
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT}
              className="pst-profile-file-input"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void upload(f);
              }}
              disabled={busy}
            />
            <button
              type="button"
              className="pst-profile-btn pst-profile-btn--primary"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              <Upload size={16} aria-hidden />
              {user?.avatarUrl ? 'Replace logo' : 'Upload logo'}
            </button>
            {user?.avatarUrl && (
              <button
                type="button"
                className="pst-profile-btn pst-profile-btn--danger"
                disabled={busy}
                onClick={() => void remove()}
              >
                <Trash2 size={16} aria-hidden />
                Remove
              </button>
            )}
          </div>
        </div>

        {error && (
          <p className="pst-profile-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
