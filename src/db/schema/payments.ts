import { boolean, integer, jsonb, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { organizations } from "./access";
import { events, registrations } from "./events";

/** Connected payment account for an organization (Tempozero or external organizer). */
export const paymentAccounts = pgTable(
  "payment_account",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    externalAccountId: text("external_account_id"),
    accessTokenEnc: text("access_token_enc"),
    refreshTokenEnc: text("refresh_token_enc"),
    publicKey: text("public_key"),
    chargesEnabled: boolean("charges_enabled").notNull().default(false),
    connectedAt: timestamp("connected_at", { withTimezone: true }),
    disconnectedAt: timestamp("disconnected_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("payment_account_org_provider").on(table.organizationId, table.provider)],
);

/** Which payment methods an event exposes to participants. */
export const eventPaymentMethods = pgTable(
  "event_payment_method",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    method: text("method").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("event_payment_method_event_method").on(table.eventId, table.method)],
);

/** One checkout attempt for a registration (server-computed total). */
export const purchases = pgTable("purchase", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id),
  eventId: uuid("event_id")
    .notNull()
    .references(() => events.id),
  registrationId: uuid("registration_id")
    .notNull()
    .references(() => registrations.id),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull().default("MXN"),
  status: text("status").notNull().default("open"),
  breakdown: jsonb("breakdown").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Provider payment attempt for a purchase. */
export const payments = pgTable(
  "payment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    purchaseId: uuid("purchase_id")
      .notNull()
      .references(() => purchases.id, { onDelete: "cascade" }),
    method: text("method").notNull(),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("MXN"),
    status: text("status").notNull().default("pending"),
    providerPaymentId: text("provider_payment_id"),
    providerPayload: jsonb("provider_payload").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("payment_provider_payment_id").on(table.providerPaymentId)],
);

/** Short-lived OAuth state for Connect (CSRF + one-time code). */
export const paymentOauthStates = pgTable("payment_oauth_state", {
  id: uuid("id").primaryKey().defaultRandom(),
  state: text("state").notNull().unique(),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
