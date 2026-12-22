ALTER TABLE "organization" ADD COLUMN IF NOT EXISTS "status" text NOT NULL DEFAULT 'active';
