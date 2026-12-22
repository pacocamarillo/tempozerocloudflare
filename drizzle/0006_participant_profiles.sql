CREATE TABLE IF NOT EXISTS "participant_profile" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "email" text NOT NULL,
  "first_name" text NOT NULL,
  "last_name" text NOT NULL,
  "name_key" text NOT NULL,
  "birth_date" timestamp with time zone,
  "phone" text,
  "gender" text,
  "last_category" text,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

DO $$ BEGIN
  ALTER TABLE "participant_profile" ADD CONSTRAINT "participant_profile_email_name" UNIQUE ("email", "name_key");
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "participant_profile_email_idx"
  ON "participant_profile" ("email");
