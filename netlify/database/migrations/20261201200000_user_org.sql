ALTER TABLE users ADD COLUMN IF NOT EXISTS job_rank text;

ALTER TABLE users ADD COLUMN IF NOT EXISTS district text;

ALTER TABLE users ADD COLUMN IF NOT EXISTS org_customized boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_users_district ON users (district);
