CREATE TABLE IF NOT EXISTS "payment_account" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL REFERENCES "organization"("id") ON DELETE CASCADE,
  "provider" text NOT NULL,
  "external_account_id" text,
  "access_token_enc" text,
  "refresh_token_enc" text,
  "public_key" text,
  "charges_enabled" boolean NOT NULL DEFAULT false,
  "connected_at" timestamptz,
  "disconnected_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "payment_account_org_provider" UNIQUE ("organization_id", "provider")
);

CREATE TABLE IF NOT EXISTS "event_payment_method" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "event_id" uuid NOT NULL REFERENCES "event"("id") ON DELETE CASCADE,
  "method" text NOT NULL,
  "enabled" boolean NOT NULL DEFAULT true,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "event_payment_method_event_method" UNIQUE ("event_id", "method")
);

CREATE TABLE IF NOT EXISTS "purchase" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL REFERENCES "organization"("id"),
  "event_id" uuid NOT NULL REFERENCES "event"("id"),
  "registration_id" uuid NOT NULL REFERENCES "registration"("id"),
  "amount_cents" integer NOT NULL,
  "currency" text NOT NULL DEFAULT 'MXN',
  "status" text NOT NULL DEFAULT 'open',
  "breakdown" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "payment" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "purchase_id" uuid NOT NULL REFERENCES "purchase"("id") ON DELETE CASCADE,
  "method" text NOT NULL,
  "amount_cents" integer NOT NULL,
  "currency" text NOT NULL DEFAULT 'MXN',
  "status" text NOT NULL DEFAULT 'pending',
  "provider_payment_id" text,
  "provider_payload" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "payment_provider_payment_id" UNIQUE ("provider_payment_id")
);

CREATE TABLE IF NOT EXISTS "payment_oauth_state" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "state" text NOT NULL UNIQUE,
  "organization_id" uuid NOT NULL REFERENCES "organization"("id") ON DELETE CASCADE,
  "provider" text NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "used_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "purchase_registration_idx" ON "purchase" ("registration_id");
CREATE INDEX IF NOT EXISTS "payment_purchase_idx" ON "payment" ("purchase_id");
