-- Organization branding: optional logo stored under uploads/org-logos/
ALTER TABLE organizations
  ADD COLUMN logo_url VARCHAR(500) NULL COMMENT 'Relative URL path e.g. /uploads/org-logos/{file}' AFTER slug;
