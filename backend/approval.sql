ALTER TABLE users ADD COLUMN IF NOT EXISTS "activeLogin" uuid;
ALTER TABLE product
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending_manager'
    CHECK (status IN ('pending_manager','pending_finance','approved','rejected_manager','rejected_finance')),
  ADD COLUMN IF NOT EXISTS reason text,
  ADD COLUMN IF NOT EXISTS "managerAt" timestamptz,
  ADD COLUMN IF NOT EXISTS "financeAt" timestamptz,
  ADD COLUMN IF NOT EXISTS "proofType" text,
  ADD COLUMN IF NOT EXISTS proof bytea;
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email));
ALTER TABLE product
  ADD COLUMN IF NOT EXISTS "managerId" integer REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS "financeId" integer REFERENCES users(id);
