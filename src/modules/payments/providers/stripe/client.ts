/** Live key from the Vercel Stripe integration wins in production; sandbox key otherwise. */
type StripeEnv = {
  VERCEL_ENV?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_SECRET_KEY_LIVE?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_WEBHOOK_SECRET_LIVE?: string;
};

export function readStripeSecretKey(env: StripeEnv = process.env as StripeEnv): string {
  const live = env.STRIPE_SECRET_KEY_LIVE?.trim() || "";
  const test = env.STRIPE_SECRET_KEY?.trim() || "";
  return env.VERCEL_ENV === "production" ? live || test : test || live;
}

export function readStripeWebhookSecret(env: StripeEnv = process.env as StripeEnv): string {
  const live = env.STRIPE_WEBHOOK_SECRET_LIVE?.trim() || "";
  const test = env.STRIPE_WEBHOOK_SECRET?.trim() || "";
  return env.VERCEL_ENV === "production" ? live || test : test || live;
}

export function stripeSecretKey(): string {
  const value = readStripeSecretKey();
  if (!value) throw new Error("STRIPE_SECRET_KEY no está configurada.");
  return value;
}

export function stripeConfigured(): boolean {
  return Boolean(readStripeSecretKey());
}

export function stripeWebhookSecret(): string {
  return readStripeWebhookSecret();
}

export async function stripeForm<T>(
  path: string,
  init: { method: "GET" | "POST"; accessToken: string; body?: URLSearchParams },
): Promise<T> {
  const response = await fetch(`https://api.stripe.com${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${init.accessToken}`,
      ...(init.body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: init.body?.toString(),
  });
  if (!response.ok) {
    const body = await response.text();
    let detail = body.slice(0, 400);
    try {
      const parsed = JSON.parse(body) as { error?: { message?: string } };
      if (parsed.error?.message) detail = parsed.error.message;
    } catch {
      // keep the raw body
    }
    throw new Error(`Stripe: ${detail}`);
  }
  return (await response.json()) as T;
}
