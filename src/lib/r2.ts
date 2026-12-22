import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { getCloudflareEnv, getCloudflareEnvSync } from "@/lib/cloudflare";
import { isPublicObjectKey } from "@/lib/stored-image";

const ALLOWED_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

const ALLOWED_ATTACHMENT_TYPES = {
  ...ALLOWED_TYPES,
  "application/pdf": "pdf",
} as const;

export type AllowedPhotoContentType = keyof typeof ALLOWED_TYPES;
export type AllowedAttachmentContentType = keyof typeof ALLOWED_ATTACHMENT_TYPES;

const MAX_BYTES = 5 * 1024 * 1024;
const KEY_PREFIX = "registrations/";
const ATTACHMENT_PREFIX = "registration-files/";
const UPLOAD_TTL_SECONDS = 60 * 5;

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} no está configurada.`);
  return value;
}

function s3Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET,
  );
}

function getR2Client(): S3Client {
  const accountId = requiredEnv("R2_ACCOUNT_ID");
  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: requiredEnv("R2_ACCESS_KEY_ID"),
      secretAccessKey: requiredEnv("R2_SECRET_ACCESS_KEY"),
    },
  });
}

async function getBoundBucket(): Promise<R2Bucket | null> {
  const env = (await getCloudflareEnv()) ?? getCloudflareEnvSync();
  return env?.R2_BUCKET ?? null;
}

export async function r2Configured(): Promise<boolean> {
  return Boolean((await getBoundBucket()) || s3Configured());
}

export function isAllowedPhotoContentType(value: string): value is AllowedPhotoContentType {
  return value in ALLOWED_TYPES;
}

export function validateRegistrationPhotoKey(key: string): boolean {
  return /^registrations\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/i.test(
    key.trim(),
  );
}

export function buildRegistrationPhotoKey(contentType: AllowedPhotoContentType): string {
  return `${KEY_PREFIX}${randomUUID()}.${ALLOWED_TYPES[contentType]}`;
}

function signingSecret(): string {
  return process.env.AUTH_SECRET?.trim() || process.env.TOKEN_ENCRYPTION_KEY?.trim() || "dev-r2-signing";
}

function signPayload(payload: string): string {
  return createHmac("sha256", signingSecret()).update(payload).digest("base64url");
}

function signaturesMatch(actual: string, expected: string): boolean {
  const left = Buffer.from(actual);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function createObjectUploadUrl(input: {
  key: string;
  contentType: string;
  expiresInSeconds?: number;
}): string {
  const exp = Math.floor(Date.now() / 1000) + (input.expiresInSeconds ?? UPLOAD_TTL_SECONDS);
  const sig = signPayload(`put|${input.key}|${input.contentType}|${exp}`);
  const params = new URLSearchParams({
    key: input.key,
    contentType: input.contentType,
    exp: String(exp),
    sig,
  });
  return `/api/uploads/object?${params.toString()}`;
}

export function verifyObjectUpload(input: {
  key: string;
  contentType: string;
  exp: string;
  sig: string;
}): boolean {
  const exp = Number(input.exp);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = signPayload(`put|${input.key}|${input.contentType}|${exp}`);
  return signaturesMatch(input.sig, expected);
}

export function createPrivateObjectUrl(key: string, expiresInSeconds: number): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const sig = signPayload(`get|${key}|${exp}`);
  const params = new URLSearchParams({ key, exp: String(exp), sig });
  return `/api/files?${params.toString()}`;
}

export function verifyPrivateObjectRead(input: { key: string; exp: string; sig: string }): boolean {
  const exp = Number(input.exp);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = signPayload(`get|${input.key}|${exp}`);
  return signaturesMatch(input.sig, expected);
}

export function isStoredObjectKey(key: string): boolean {
  return (
    validateRegistrationPhotoKey(key) ||
    validateRegistrationAttachmentKey(key) ||
    isPublicObjectKey(key)
  );
}

export async function putObject(input: {
  key: string;
  body: ArrayBuffer | Uint8Array | Buffer;
  contentType: string;
}): Promise<void> {
  const bucket = await getBoundBucket();
  if (bucket) {
    await bucket.put(input.key, input.body, {
      httpMetadata: { contentType: input.contentType },
    });
    return;
  }
  if (!s3Configured()) throw new Error("Cloudflare R2 no está configurado.");
  const client = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: requiredEnv("R2_BUCKET"),
      Key: input.key,
      Body: input.body instanceof Buffer ? input.body : Buffer.from(input.body as ArrayBuffer),
      ContentType: input.contentType,
    }),
  );
}

export async function getObjectBytes(
  key: string,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  const bucket = await getBoundBucket();
  if (bucket) {
    const object = await bucket.get(key);
    if (!object) return null;
    const bytes = Buffer.from(await object.arrayBuffer());
    return {
      bytes,
      contentType: object.httpMetadata?.contentType || "application/octet-stream",
    };
  }
  if (!s3Configured()) return null;
  const client = getR2Client();
  const result = await client.send(
    new GetObjectCommand({
      Bucket: requiredEnv("R2_BUCKET"),
      Key: key,
    }),
  );
  if (!result.Body) return null;
  return {
    bytes: Buffer.from(await result.Body.transformToByteArray()),
    contentType: result.ContentType || "application/octet-stream",
  };
}

export async function createRegistrationPhotoUploadUrl(input: {
  contentType: string;
  contentLength: number;
}): Promise<{ uploadUrl: string; key: string; maxBytes: number }> {
  if (!(await r2Configured())) {
    throw new Error("Cloudflare R2 no está configurado.");
  }
  if (!isAllowedPhotoContentType(input.contentType)) {
    throw new Error("Formato no permitido. Usa JPG, PNG o WebP.");
  }
  if (!Number.isFinite(input.contentLength) || input.contentLength <= 0) {
    throw new Error("El tamaño del archivo no es válido.");
  }
  if (input.contentLength > MAX_BYTES) {
    throw new Error("La foto no puede superar 5 MB.");
  }

  const key = buildRegistrationPhotoKey(input.contentType);
  if (await getBoundBucket()) {
    return {
      uploadUrl: createObjectUploadUrl({ key, contentType: input.contentType }),
      key,
      maxBytes: MAX_BYTES,
    };
  }

  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: requiredEnv("R2_BUCKET"),
    Key: key,
    ContentType: input.contentType,
  });
  const uploadUrl = await getSignedUrl(client, command, { expiresIn: UPLOAD_TTL_SECONDS });
  return { uploadUrl, key, maxBytes: MAX_BYTES };
}

export async function getRegistrationPhotoSignedUrl(
  key: string,
  expiresInSeconds = 60 * 60 * 24 * 7,
): Promise<string | null> {
  if (!(await r2Configured()) || !validateRegistrationPhotoKey(key)) return null;
  if (await getBoundBucket()) {
    return createPrivateObjectUrl(key, expiresInSeconds);
  }
  const client = getR2Client();
  const command = new GetObjectCommand({
    Bucket: requiredEnv("R2_BUCKET"),
    Key: key,
  });
  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
}

export async function getRegistrationAttachmentSignedUrl(
  key: string,
  expiresInSeconds = 60 * 60 * 24 * 7,
): Promise<string | null> {
  if (!(await r2Configured()) || !validateRegistrationAttachmentKey(key)) return null;
  if (await getBoundBucket()) {
    return createPrivateObjectUrl(key, expiresInSeconds);
  }
  const client = getR2Client();
  const command = new GetObjectCommand({
    Bucket: requiredEnv("R2_BUCKET"),
    Key: key,
  });
  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
}

/** URL pública permanente si hay R2_PUBLIC_BASE_URL; si no, URL firmada temporal. */
export async function resolveRegistrationFileUrl(key: string | null | undefined): Promise<string> {
  const value = String(key ?? "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  const publicBase = process.env.R2_PUBLIC_BASE_URL?.replace(/\/$/, "");
  if (publicBase && (validateRegistrationPhotoKey(value) || validateRegistrationAttachmentKey(value))) {
    return `${publicBase}/${value}`;
  }
  if (validateRegistrationPhotoKey(value)) {
    return (await getRegistrationPhotoSignedUrl(value)) ?? value;
  }
  if (validateRegistrationAttachmentKey(value)) {
    return (await getRegistrationAttachmentSignedUrl(value)) ?? value;
  }
  return value;
}

export async function getRegistrationPhotoBytes(
  key: string,
): Promise<{ bytes: Buffer; contentType: string; filename: string } | null> {
  if (!(await r2Configured()) || !validateRegistrationPhotoKey(key)) return null;
  const object = await getObjectBytes(key);
  if (!object) return null;
  const ext = key.split(".").pop()?.toLowerCase() ?? "jpg";
  const contentType =
    object.contentType !== "application/octet-stream"
      ? object.contentType
      : ext === "png"
        ? "image/png"
        : ext === "webp"
          ? "image/webp"
          : "image/jpeg";
  return { bytes: object.bytes, contentType, filename: `foto-participante.${ext}` };
}

export function isAllowedAttachmentContentType(
  value: string,
): value is AllowedAttachmentContentType {
  return value in ALLOWED_ATTACHMENT_TYPES;
}

export function validateRegistrationAttachmentKey(key: string): boolean {
  return /^registration-files\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp|pdf)$/i.test(
    key.trim(),
  );
}

export function buildRegistrationAttachmentKey(contentType: AllowedAttachmentContentType): string {
  return `${ATTACHMENT_PREFIX}${randomUUID()}.${ALLOWED_ATTACHMENT_TYPES[contentType]}`;
}

export async function createRegistrationAttachmentUploadUrl(input: {
  contentType: string;
  contentLength: number;
}): Promise<{ uploadUrl: string; key: string; maxBytes: number }> {
  if (!(await r2Configured())) {
    throw new Error("Cloudflare R2 no está configurado.");
  }
  if (!isAllowedAttachmentContentType(input.contentType)) {
    throw new Error("Formato no permitido. Usa PDF, JPG, PNG o WebP.");
  }
  if (!Number.isFinite(input.contentLength) || input.contentLength <= 0) {
    throw new Error("El tamaño del archivo no es válido.");
  }
  if (input.contentLength > MAX_BYTES) {
    throw new Error("El archivo no puede superar 5 MB.");
  }

  const key = buildRegistrationAttachmentKey(input.contentType);
  if (await getBoundBucket()) {
    return {
      uploadUrl: createObjectUploadUrl({ key, contentType: input.contentType }),
      key,
      maxBytes: MAX_BYTES,
    };
  }

  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: requiredEnv("R2_BUCKET"),
    Key: key,
    ContentType: input.contentType,
  });
  const uploadUrl = await getSignedUrl(client, command, { expiresIn: UPLOAD_TTL_SECONDS });
  return { uploadUrl, key, maxBytes: MAX_BYTES };
}

export async function storePublicImage(input: {
  key: string;
  bytes: Uint8Array;
  contentType: string;
}): Promise<string | null> {
  if (!(await r2Configured()) || !isPublicObjectKey(input.key)) return null;
  await putObject({
    key: input.key,
    body: input.bytes,
    contentType: input.contentType,
  });
  return input.key;
}

export { MAX_BYTES as REGISTRATION_PHOTO_MAX_BYTES, MAX_BYTES as REGISTRATION_ATTACHMENT_MAX_BYTES };
