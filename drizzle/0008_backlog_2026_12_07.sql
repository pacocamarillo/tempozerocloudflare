ALTER TABLE "participant_profile" ADD COLUMN IF NOT EXISTS "meta" jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE "event" ADD COLUMN IF NOT EXISTS "payment_html" text;
ALTER TABLE "form_field" ADD COLUMN IF NOT EXISTS "section" text NOT NULL DEFAULT 'form';
