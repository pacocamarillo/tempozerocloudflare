# Tempozero en Cloudflare Workers + R2

Aplicación Next.js preparada para desplegarse en **Cloudflare Workers** (plan Free) con archivos en **Cloudflare R2**.

La base de datos sigue siendo PostgreSQL. Workers no incluye Postgres: usa Neon, Supabase u otro Postgres accesible por URL. Hyperdrive es opcional y recomendable.

## Requisitos

- Node.js 22+
- Cuenta de Cloudflare con Workers Free y R2
- Una base PostgreSQL
- Wrangler autenticado: `npx wrangler login`

## Recursos en Cloudflare

Crea los buckets de R2 (el plan Free incluye 10 GB-mes):

```bash
npx wrangler r2 bucket create tempozero
npx wrangler r2 bucket create tempozero-opennext-cache
```

Los nombres deben coincidir con `wrangler.jsonc`. El Worker usa el binding `R2_BUCKET`; no hace falta crear claves S3 para producción.

Hyperdrive delante de Postgres ya está declarado en `wrangler.jsonc` con el binding `HYPERDRIVE`. Si creas otra configuración:

```bash
npx wrangler hyperdrive create tempozero-db --connection-string="postgresql://USER:PASSWORD@HOST/DB?sslmode=require"
```

Copia el id que devuelve el comando y pégalo en el bloque `hyperdrive` de `wrangler.jsonc`.

## Variables y secretos

Copia `.env.example` a `.env.local` para desarrollo. En el Worker, carga los secretos:

```bash
npx wrangler secret put DATABASE_URL
npx wrangler secret put AUTH_SECRET
npx wrangler secret put APP_URL
npx wrangler secret put AUTH_URL
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put EMAIL_FROM
```

Añade también las claves de Mercado Pago, Stripe y Sanity si las usas. `APP_URL` y `AUTH_URL` deben ser la URL pública del Worker, por ejemplo `https://tempozerocloudflare.<subdominio>.workers.dev`.

Para `npm run preview`, copia `.dev.vars.example` a `.dev.vars` y ten las mismas variables en `.env.local` o `.dev.vars`.

## Base de datos

Las migraciones no corren en el deploy. Ejecútalas contra Postgres antes de publicar:

```bash
npm run db:migrate
npm run db:seed-admins
```

## Desarrollo

```bash
npm install
docker compose up -d
npm run db:migrate
npm run dev
```

Cloudflare Workers Builds instala con `npm ci` y npm 10. Si cambias dependencias, regenera el lockfile con `npx npm@10.9.2 install` antes de publicar.

`npm run dev` sigue usando Next.js. Con `initOpenNextCloudflareForDev`, el binding local de R2 queda disponible.

Para probar el runtime de Workers:

```bash
npm run preview
```

## Deploy

```bash
npm run deploy
```

`npm run build` genera el Worker de OpenNext en `.open-next/`. El build de Next.js queda en `npm run build:next`.

También puedes conectar el repositorio en Cloudflare Workers Builds. El nombre del Worker en el dashboard debe coincidir con `name` y con `WORKER_SELF_REFERENCE` en `wrangler.jsonc` (`tempozerocloudflare`). El comando de build por defecto, `npm run build`, ya produce `.open-next/`. El comando de deploy puede seguir siendo `npx wrangler deploy`. Si prefieres los comandos oficiales del adaptador:

- Build: `npx opennextjs-cloudflare build`
- Deploy: `npx opennextjs-cloudflare deploy`

Declara las variables `NEXT_PUBLIC_*` y `DATABASE_URL` como variables de build.

## Límites del plan Free

Workers Free permite 100 000 peticiones al día y **10 ms de CPU por petición**. El tiempo de espera de red (Postgres, R2, APIs) no cuenta como CPU. El hash de contraseñas se calcula en Postgres con `pgcrypto` (`crypt` / `gen_salt('bf', 10)`). El renderizado de Next.js y algunas acciones de servidor pueden superar esos 10 ms y devolver el error 1102. Si eso ocurre de forma constante, el plan Workers Paid sube el límite de CPU.

R2 Free incluye 10 GB-mes, 1 millón de operaciones de escritura y 10 millones de lecturas.

## Scripts

| Script | Uso |
| --- | --- |
| `npm run dev` | Next.js en local |
| `npm run build` | Build OpenNext para Workers |
| `npm run build:next` | Build de Next.js |
| `npm run preview` | Build OpenNext y preview en workerd |
| `npm run deploy` | Build y deploy a Workers |
| `npm run db:migrate` | Migraciones Drizzle |
| `npm test` | Pruebas unitarias |
