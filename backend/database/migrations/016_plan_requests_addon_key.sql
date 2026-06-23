-- Add addon_key to plan_requests when the table was created before add-on support.
-- Run: mysql -u user -p epub_db < migrations/016_plan_requests_addon_key.sql

USE epub_db;

ALTER TABLE plan_requests
  ADD COLUMN IF NOT EXISTS addon_key VARCHAR(64) NULL COMMENT 'e.g. pages-500, seats-5' AFTER plan_id;
