ALTER TABLE "event" ADD COLUMN IF NOT EXISTS "branding" jsonb NOT NULL DEFAULT '{}'::jsonb;
