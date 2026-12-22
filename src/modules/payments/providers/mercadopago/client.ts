function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}

export function mercadopagoEnv() {
  return {
    clientId: process.env.MP_CLIENT_ID?.trim() || "",
    clientSecret: process.env.MP_CLIENT_SECRET?.trim() || "",
    accessToken: process.env.MP_ACCESS_TOKEN?.trim() || "",
    webhookSecret: process.env.MP_WEBHOOK_SECRET?.trim() || "",
    oauthStateSecret: process.env.MP_OAUTH_STATE_SECRET?.trim() || process.env.AUTH_SECRET?.trim() || "",
  };
}

export function mercadopagoConfigured(): boolean {
  const env = mercadopagoEnv();
  return Boolean(env.clientId && env.clientSecret);
}

export async function mpFetch<T>(
  path: string,
  init: RequestInit & { accessToken: string },
): Promise<T> {
  const { accessToken, ...rest } = init;
  const response = await fetch(`https://api.mercadopago.com${path}`, {
    ...rest,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(rest.headers ?? {}),
    },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Mercado Pago ${path} failed (${response.status}): ${body.slice(0, 400)}`);
  }
  return (await response.json()) as T;
}

export function platformAccessToken(): string {
  return required("MP_ACCESS_TOKEN");
}
