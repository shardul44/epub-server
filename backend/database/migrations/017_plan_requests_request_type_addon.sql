-- Align plan_requests.request_type ENUM with application code (addon + legacy quota).
-- Run: mysql -u user -p epub_db < migrations/017_plan_requests_request_type_addon.sql

USE epub_db;

ALTER TABLE plan_requests
  MODIFY COLUMN request_type ENUM('upgrade', 'addon', 'quota') NOT NULL;

UPDATE plan_requests
SET request_type = 'addon'
WHERE addon_key = 'quota-request'
  AND (request_type = '' OR request_type IS NULL);

UPDATE plan_requests
SET request_type = 'addon'
WHERE (request_type = '' OR request_type IS NULL)
  AND addon_key IS NOT NULL
  AND addon_key != ''
  AND addon_key != 'quota-request';

UPDATE plan_requests
SET addon_key = 'quota-request'
WHERE request_type = 'quota'
  AND (addon_key IS NULL OR addon_key = '');
