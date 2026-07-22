import React from 'react';
import { apiAssetUrl } from '../../services/api';

export function orgInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function orgLogoSrc(logoUrl) {
  if (!logoUrl) return null;
  if (/^https?:\/\//i.test(logoUrl)) return logoUrl;
  const path = logoUrl.startsWith('/') ? logoUrl : `/${logoUrl}`;
  return apiAssetUrl(path);
}

export default function OrgLogoAvatar({ name, logoUrl, size = 40, className = '' }) {
  const src = orgLogoSrc(logoUrl);
  const initials = orgInitials(name);
  const dim = `${size}px`;

  if (src) {
    return (
      <img
        src={src}
        alt=""
        className={`aorg-logo-img ${className}`.trim()}
        style={{ width: dim, height: dim }}
        loading="lazy"
      />
    );
  }

  return (
    <span
      className={`aorg-logo-fallback ${className}`.trim()}
      style={{ width: dim, height: dim, fontSize: size <= 32 ? '0.65rem' : '0.75rem' }}
      aria-hidden
    >
      {initials}
    </span>
  );
}
