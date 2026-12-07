-- Additive compatibility for the original local schema. Safe for both the
-- upstream bootstrap schema and existing volumes; no data or tables are dropped.
ALTER TABLE wl_users ADD COLUMN IF NOT EXISTS huawei varchar(255);
ALTER TABLE wl_users ALTER COLUMN avatar TYPE text;
CREATE INDEX IF NOT EXISTS wl_comment_url_status_idx ON wl_comment (url, status);
CREATE INDEX IF NOT EXISTS wl_comment_url_rid_idx ON wl_comment (url, rid);
