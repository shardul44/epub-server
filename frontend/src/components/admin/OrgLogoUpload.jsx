import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Upload, X, ImageIcon } from 'lucide-react';
import OrgLogoAvatar, { orgLogoSrc } from './OrgLogoAvatar';

const ACCEPT = '.png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml';
const MAX_BYTES = 2 * 1024 * 1024;

function fmtSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function validateLogoFile(file) {
  if (!file) return 'No file selected';
  const name = (file.name || '').toLowerCase();
  if (!/\.(png|jpe?g|svg)$/.test(name)) {
    return 'Logo must be PNG, JPG, or SVG';
  }
  if (file.size > MAX_BYTES) {
    return 'Logo must be 2 MB or smaller';
  }
  return '';
}

export default function OrgLogoUpload({
  inputId = 'org-logo-upload',
  orgName = '',
  file = null,
  existingLogoUrl = null,
  removeExisting = false,
  onFileChange,
  onRemoveExisting,
  error = '',
  onError,
}) {
  const fileInputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [localError, setLocalError] = useState('');
  const [blobPreview, setBlobPreview] = useState(null);

  useEffect(() => {
    if (!file) {
      setBlobPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setBlobPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const showError = error || localError;

  const applyFile = useCallback(
    (nextFile) => {
      setLocalError('');
      onError?.('');
      if (!nextFile) {
        onFileChange?.(null);
        return;
      }
      const msg = validateLogoFile(nextFile);
      if (msg) {
        setLocalError(msg);
        onError?.(msg);
        return;
      }
      onFileChange?.(nextFile);
    },
    [onFileChange, onError],
  );

  const handleFileChange = (e) => {
    applyFile(e.target.files?.[0] || null);
  };

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragOver(false);
      applyFile(e.dataTransfer.files?.[0] || null);
    },
    [applyFile],
  );

  const clearSelection = () => {
    setLocalError('');
    onError?.('');
    onFileChange?.(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const previewLogoUrl = removeExisting ? null : existingLogoUrl;
  const displaySrc = blobPreview || (previewLogoUrl ? orgLogoSrc(previewLogoUrl) : null);
  const hasPreview = Boolean(displaySrc);
  const showRemoveExisting = Boolean(previewLogoUrl && !file && !removeExisting && onRemoveExisting);

  return (
    <div className="aorg-logo-upload">
      <label className="aorg-label" htmlFor={inputId}>
        Organization logo
      </label>
      <span className="aorg-hint aorg-logo-upload-hint">PNG, JPG, or SVG — max 2 MB. Optional.</span>

      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept={ACCEPT}
        className="aorg-logo-file-input"
        onChange={handleFileChange}
        tabIndex={-1}
      />

      {!hasPreview ? (
        <div
          className={`aorg-logo-dropzone${dragOver ? ' aorg-logo-dropzone--over' : ''}`}
          onDrop={handleDrop}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
          aria-label="Upload organization logo"
        >
          <div className="aorg-logo-dropzone-icon">
            <Upload size={22} aria-hidden />
          </div>
          <p className="aorg-logo-dropzone-title">Drop logo here or browse</p>
          <button
            type="button"
            className="aorg-logo-browse-btn"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
          >
            <ImageIcon size={15} aria-hidden />
            Choose file
          </button>
        </div>
      ) : (
        <div className="aorg-logo-preview">
          {blobPreview ? (
            <img src={displaySrc} alt="" className="aorg-logo-preview-img" />
          ) : (
            <OrgLogoAvatar name={orgName} logoUrl={previewLogoUrl} size={48} />
          )}
          <div className="aorg-logo-preview-info">
            {file ? (
              <>
                <span className="aorg-logo-preview-name">{file.name}</span>
                <span className="aorg-logo-preview-size">{fmtSize(file.size)}</span>
              </>
            ) : (
              <span className="aorg-logo-preview-name">Current logo</span>
            )}
          </div>
          <div className="aorg-logo-preview-actions">
            {showRemoveExisting && (
              <button type="button" className="aorg-logo-remove-btn" onClick={onRemoveExisting}>
                Remove
              </button>
            )}
            {file && (
              <button
                type="button"
                className="aorg-logo-clear-btn"
                onClick={clearSelection}
                aria-label="Clear logo selection"
              >
                <X size={16} aria-hidden />
              </button>
            )}
          </div>
        </div>
      )}

      {showError && (
        <p className="aorg-logo-upload-error" role="alert">
          {showError}
        </p>
      )}
    </div>
  );
}
