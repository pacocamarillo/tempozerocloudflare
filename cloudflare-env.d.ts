/// <reference types="@cloudflare/workers-types" />

interface CloudflareEnv {
  ASSETS: Fetcher;
  R2_BUCKET: R2Bucket;
  NEXT_INC_CACHE_R2_BUCKET?: R2Bucket;
  HYPERDRIVE?: Hyperdrive;
  WORKER_SELF_REFERENCE?: Fetcher;
}
