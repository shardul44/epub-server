-- Per-user profile avatar (platform admin and other users)
ALTER TABLE users
  ADD COLUMN avatar_url VARCHAR(500) NULL COMMENT 'Relative URL path e.g. /uploads/user-avatars/{file}' AFTER phone_number;
